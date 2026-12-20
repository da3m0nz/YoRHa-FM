//! Saved sound: radio recordings and downloaded podcast episodes.
//!
//! Everything goes in the user's Music folder, under "YoRHa FM":
//!   Music/YoRHa FM/<Station> 2026-12-20 21-05.mp3        (recordings)
//!   Music/YoRHa FM/Podcasts/<Show>/<Episode>.mp3          (downloads)
//! A recording saves the station's own bytes as they arrive (no re-encoding),
//! so it sounds exactly like the stream and costs almost nothing to make.

use serde::Serialize;
use std::collections::HashMap;
use std::fs::{self, File};
use std::io::{BufWriter, Write};
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::sync::{Arc, Mutex, OnceLock};
use std::time::{Duration, Instant};
use tauri::ipc::Channel;
use tauri::{AppHandle, Emitter, Manager};
use tauri_plugin_http::reqwest;
use tauri_plugin_opener::OpenerExt;

static ROOT: OnceLock<PathBuf> = OnceLock::new();

/// Music/YoRHa FM (set once the app starts).
pub fn init(app: &AppHandle) {
    let music = app
        .path()
        .audio_dir()
        .or_else(|_| app.path().home_dir().map(|h| h.join("Music")))
        .unwrap_or_else(|_| std::env::temp_dir());
    let _ = ROOT.set(music.join("YoRHa FM"));
}

fn root() -> Result<PathBuf, String> {
    ROOT.get().cloned().ok_or_else(|| "The Music folder isn't available.".into())
}

/// Is this a file we saved (and so one we may play, show or delete)?
pub fn is_ours(path: &Path) -> bool {
    let (Some(root), Ok(p)) = (ROOT.get(), path.canonicalize()) else { return false };
    root.canonicalize().is_ok_and(|r| p.starts_with(r))
}

/// A name that is safe as a file name on every system.
fn safe_name(name: &str, max: usize) -> String {
    let cleaned: String = name
        .chars()
        .map(|c| if c.is_control() || r#"/\:*?"<>|"#.contains(c) { ' ' } else { c })
        .collect();
    let mut out = cleaned.split_whitespace().collect::<Vec<_>>().join(" ");
    if out.chars().count() > max {
        out = out.chars().take(max).collect::<String>().trim_end().to_string();
    }
    let out = out.trim_matches(|c| c == '.' || c == ' ').to_string();
    if out.is_empty() { "YoRHa FM".into() } else { out }
}

/// `dir/name.ext`, or `dir/name (2).ext` and so on when it's taken.
fn free_path(dir: &Path, name: &str, ext: &str) -> PathBuf {
    let first = dir.join(format!("{name}.{ext}"));
    if !first.exists() {
        return first;
    }
    (2..).map(|i| dir.join(format!("{name} ({i}).{ext}"))).find(|p| !p.exists()).unwrap()
}

/// The file type from the server's content type, or the URL.
fn extension(content_type: &str, url: &str) -> Option<&'static str> {
    let ct = content_type.to_ascii_lowercase();
    let path = url.split(['?', '#']).next().unwrap_or("").to_ascii_lowercase();
    if ct.contains("mpegurl") || path.ends_with(".m3u8") || path.ends_with(".m3u") || path.ends_with(".pls") {
        return None;
    }
    Some(if ct.contains("aac") || path.ends_with(".aac") {
        "aac"
    } else if ct.contains("ogg") || ct.contains("opus") || path.ends_with(".ogg") || path.ends_with(".opus") {
        "ogg"
    } else if ct.contains("flac") || path.ends_with(".flac") {
        "flac"
    } else if ct.contains("mp4") || ct.contains("m4a") || path.ends_with(".m4a") || path.ends_with(".mp4") {
        "m4a"
    } else {
        "mp3"
    })
}

fn client(timeout: Option<Duration>) -> Result<reqwest::Client, String> {
    let mut b = reqwest::Client::builder()
        .user_agent(concat!("YoRHaFM/", env!("CARGO_PKG_VERSION")))
        .connect_timeout(Duration::from_secs(15));
    if let Some(t) = timeout {
        b = b.timeout(t);
    }
    b.build().map_err(|e| e.to_string())
}

// ---------- Recording ----------

struct Recording {
    path: PathBuf,
    station: String,
    started: Instant,
    bytes: Arc<AtomicU64>,
    stop: Arc<AtomicBool>,
    done: Option<tokio::sync::oneshot::Receiver<()>>,
}

static RECORDING: Mutex<Option<Recording>> = Mutex::new(None);

#[derive(Serialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct RecordInfo {
    path: String,
    station: String,
    bytes: u64,
    seconds: u64,
}

impl Recording {
    fn info(&self) -> RecordInfo {
        RecordInfo {
            path: self.path.to_string_lossy().into_owned(),
            station: self.station.clone(),
            bytes: self.bytes.load(Ordering::Relaxed),
            seconds: self.started.elapsed().as_secs(),
        }
    }
}

/// Start recording a station from now on. Returns the file it goes to.
/// `stamp` is the local date and time for the file name ("2026-12-20 21-05").
#[tauri::command]
pub async fn record_start(app: AppHandle, url: String, station: String, stamp: String) -> Result<String, String> {
    if RECORDING.lock().unwrap().is_some() {
        return Err("Already recording.".into());
    }
    if !url.starts_with("http://") && !url.starts_with("https://") {
        return Err("This station can't be recorded.".into());
    }
    let client = client(None)?;
    let first = client.get(&url).send().await.map_err(|e| e.to_string())?;
    if !first.status().is_success() {
        return Err(format!("The station answered {}.", first.status().as_u16()));
    }
    let ct = first.headers().get(reqwest::header::CONTENT_TYPE).and_then(|v| v.to_str().ok()).unwrap_or("");
    let Some(ext) = extension(ct, first.url().as_str()) else {
        return Err("This station sends its sound in pieces (HLS), so it can't be recorded.".into());
    };
    let dir = root()?;
    fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    let path = free_path(&dir, &format!("{} {}", safe_name(&station, 80), safe_name(&stamp, 40)), ext);
    let file = File::create(&path).map_err(|e| e.to_string())?;

    let bytes = Arc::new(AtomicU64::new(0));
    let stop = Arc::new(AtomicBool::new(false));
    let (tx, rx) = tokio::sync::oneshot::channel();
    {
        let mut slot = RECORDING.lock().unwrap();
        if slot.is_some() {
            let _ = fs::remove_file(&path);
            return Err("Already recording.".into());
        }
        *slot = Some(Recording {
            path: path.clone(),
            station: station.clone(),
            started: Instant::now(),
            bytes: bytes.clone(),
            stop: stop.clone(),
            done: Some(rx),
        });
    }
    let (b, s) = (bytes.clone(), stop.clone());
    tauri::async_runtime::spawn(async move {
        let mut out = BufWriter::with_capacity(256 * 1024, file);
        let mut resp = Some(first);
        let mut retries = 0;
        'record: while !s.load(Ordering::Relaxed) {
            let mut r = match resp.take() {
                Some(r) => r,
                None => match client.get(&url).send().await {
                    Ok(r) if r.status().is_success() => r,
                    _ => {
                        retries += 1;
                        if retries > 3 {
                            break;
                        }
                        tokio::time::sleep(Duration::from_secs(2)).await;
                        continue;
                    }
                },
            };
            // Read until stopped, or the stream drops (then reconnect).
            let connected = Instant::now();
            while !s.load(Ordering::Relaxed) {
                match tokio::time::timeout(Duration::from_millis(500), r.chunk()).await {
                    Err(_) => continue, // nothing yet: check for stop again
                    Ok(Ok(Some(chunk))) => {
                        if out.write_all(&chunk).is_err() {
                            break 'record; // disk full or the file went away
                        }
                        b.fetch_add(chunk.len() as u64, Ordering::Relaxed);
                    }
                    Ok(_) => break,
                }
            }
            // A connection that held for a while was a live stream that dropped: try again
            // from scratch. One that ended quickly (a plain file, a broken stream) counts.
            if connected.elapsed() > Duration::from_secs(30) {
                retries = 0;
            } else {
                retries += 1;
                if retries > 3 {
                    break;
                }
            }
        }
        let _ = out.flush();
        drop(out);
        let stopped = s.load(Ordering::Relaxed);
        let _ = tx.send(());
        // Ended on its own (the station went away or the disk is full): tell the app.
        if !stopped {
            if let Some(info) = RECORDING.lock().unwrap().take().map(|r| r.info()) {
                let _ = app.emit("recording-ended", info);
            }
        }
    });
    Ok(path.to_string_lossy().into_owned())
}

/// Stop recording and finish the file.
#[tauri::command]
pub async fn record_stop() -> Result<Option<RecordInfo>, String> {
    let (info, done) = {
        let mut slot = RECORDING.lock().unwrap();
        let Some(rec) = slot.as_mut() else { return Ok(None) };
        rec.stop.store(true, Ordering::Relaxed);
        (rec.info(), rec.done.take())
    };
    if let Some(done) = done {
        let _ = tokio::time::timeout(Duration::from_secs(5), done).await;
    }
    RECORDING.lock().unwrap().take();
    let bytes = fs::metadata(&info.path).map(|m| m.len()).unwrap_or(info.bytes);
    Ok(Some(RecordInfo { bytes, ..info }))
}

/// The recording in progress, if any.
#[tauri::command]
pub fn record_status() -> Option<RecordInfo> {
    RECORDING.lock().unwrap().as_ref().map(|r| r.info())
}

// ---------- Podcast downloads ----------

static DOWNLOADS: Mutex<Option<HashMap<String, Arc<AtomicBool>>>> = Mutex::new(None);

#[derive(Serialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct Progress {
    received: u64,
    total: Option<u64>,
}

/// Download an episode to Music/YoRHa FM/Podcasts/<Show>/. Returns the file.
#[tauri::command]
pub async fn podcast_download(
    id: String,
    url: String,
    show: String,
    title: String,
    on_progress: Channel<Progress>,
) -> Result<String, String> {
    if !url.starts_with("http://") && !url.starts_with("https://") {
        return Err("This episode can't be downloaded.".into());
    }
    let cancel = Arc::new(AtomicBool::new(false));
    DOWNLOADS.lock().unwrap().get_or_insert_with(HashMap::new).insert(id.clone(), cancel.clone());
    let result = download(&url, &show, &title, &cancel, &on_progress).await;
    if let Some(map) = DOWNLOADS.lock().unwrap().as_mut() {
        map.remove(&id);
    }
    result
}

async fn download(url: &str, show: &str, title: &str, cancel: &AtomicBool, progress: &Channel<Progress>) -> Result<String, String> {
    let mut resp = client(None)?.get(url).send().await.map_err(|e| e.to_string())?;
    if !resp.status().is_success() {
        return Err(format!("The server answered {}.", resp.status().as_u16()));
    }
    let ct = resp.headers().get(reqwest::header::CONTENT_TYPE).and_then(|v| v.to_str().ok()).unwrap_or("").to_string();
    let ext = extension(&ct, resp.url().as_str()).unwrap_or("mp3");
    let total = resp.content_length();
    let dir = root()?.join("Podcasts").join(safe_name(show, 80));
    fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    let path = free_path(&dir, &safe_name(title, 120), ext);
    let part = path.with_extension(format!("{ext}.part"));
    let mut out = BufWriter::with_capacity(512 * 1024, File::create(&part).map_err(|e| e.to_string())?);
    let mut received = 0u64;
    let mut last = Instant::now();
    let fail = |e: String| {
        let _ = fs::remove_file(&part);
        e
    };
    loop {
        if cancel.load(Ordering::Relaxed) {
            drop(out);
            return Err(fail("cancelled".into()));
        }
        let chunk = tokio::time::timeout(Duration::from_secs(60), resp.chunk()).await;
        match chunk {
            Ok(Ok(Some(c))) => {
                if let Err(e) = out.write_all(&c) {
                    drop(out);
                    return Err(fail(e.to_string()));
                }
                received += c.len() as u64;
                if last.elapsed() >= Duration::from_millis(250) {
                    last = Instant::now();
                    let _ = progress.send(Progress { received, total });
                }
            }
            Ok(Ok(None)) => break,
            Ok(Err(e)) => {
                drop(out);
                return Err(fail(e.to_string()));
            }
            Err(_) => {
                drop(out);
                return Err(fail("The download stopped responding.".into()));
            }
        }
    }
    out.flush().map_err(|e| e.to_string())?;
    drop(out);
    if total.is_some_and(|t| received < t) {
        return Err(fail("The download was cut short.".into()));
    }
    fs::rename(&part, &path).map_err(|e| fail(e.to_string()))?;
    let _ = progress.send(Progress { received, total: Some(received) });
    Ok(path.to_string_lossy().into_owned())
}

#[tauri::command]
pub fn podcast_download_cancel(id: String) {
    if let Some(flag) = DOWNLOADS.lock().unwrap().as_ref().and_then(|m| m.get(&id)) {
        flag.store(true, Ordering::Relaxed);
    }
}

/// Which of these saved files are still there.
#[tauri::command]
pub fn media_exists(paths: Vec<String>) -> Vec<bool> {
    paths.iter().map(|p| Path::new(p).is_file()).collect()
}

/// Delete a file we saved (and its show folder once it's empty).
#[tauri::command]
pub fn media_delete(path: String) -> Result<(), String> {
    let p = PathBuf::from(&path);
    if !p.exists() {
        return Ok(());
    }
    if !is_ours(&p) {
        return Err("Not a YoRHa FM file.".into());
    }
    fs::remove_file(&p).map_err(|e| e.to_string())?;
    if let Some(dir) = p.parent() {
        let _ = fs::remove_dir(dir); // only succeeds when empty
    }
    Ok(())
}

/// Show a saved file in Finder / Explorer / the file manager, or open the folder.
#[tauri::command]
pub fn media_reveal(app: AppHandle, path: Option<String>) -> Result<(), String> {
    match path.map(PathBuf::from).filter(|p| p.exists() && is_ours(p)) {
        Some(p) => app.opener().reveal_item_in_dir(p).map_err(|e| e.to_string()),
        None => {
            let dir = root()?;
            fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
            app.opener().open_path(dir.to_string_lossy(), None::<&str>).map_err(|e| e.to_string())
        }
    }
}

/// The folder where everything is saved.
#[tauri::command]
pub fn media_folder() -> Result<String, String> {
    Ok(root()?.to_string_lossy().into_owned())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn names() {
        assert_eq!(safe_name("Lofi: Beats / Study?", 80), "Lofi Beats Study");
        assert_eq!(safe_name("  ...  ", 80), "YoRHa FM");
        assert_eq!(safe_name("رادیو جوان", 80), "رادیو جوان");
        assert_eq!(safe_name("abcdef", 3), "abc");
    }

    #[test]
    fn kinds() {
        assert_eq!(extension("audio/mpeg", "http://x/live"), Some("mp3"));
        assert_eq!(extension("audio/aacp", "http://x/live"), Some("aac"));
        assert_eq!(extension("application/ogg", "http://x/a"), Some("ogg"));
        assert_eq!(extension("application/vnd.apple.mpegurl", "http://x/a"), None);
        assert_eq!(extension("", "http://x/a.m3u8?t=1"), None);
        assert_eq!(extension("application/octet-stream", "http://x/ep.m4a?x=1"), Some("m4a"));
    }
}
