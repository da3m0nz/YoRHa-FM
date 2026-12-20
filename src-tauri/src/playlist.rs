//! Live TV playlists (M3U) and the channel check, done here instead of in the
//! page: the public playlists run to several MB and thousands of channels, so
//! downloading, caching and reading them in Rust keeps the window responsive.
//!
//! A playlist line looks like
//!   #EXTINF:-1 tvg-id="BBCNews.uk@SD" tvg-logo="…" group-title="News;General",BBC News (720p) [Geo-blocked]
//!   #EXTVLCOPT:http-user-agent=…        (optional)
//!   https://…/index.m3u8
//! The reading matches `parseM3U` in src/iptv.ts (kept for the web build), so
//! channel ids stay the same.

use serde::{Deserialize, Serialize};
use std::collections::{HashMap, HashSet, VecDeque};
use std::path::PathBuf;
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::{Arc, Mutex};
use std::time::Duration;
use tauri::ipc::Channel as IpcChannel;
use tauri::{AppHandle, Manager};
use tauri_plugin_http::reqwest;

#[derive(Serialize, Debug, Clone, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct Channel {
    pub id: String,
    pub name: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub logo: Option<String>,
    pub url: String,
    pub groups: Vec<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub country: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub quality: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub geo_blocked: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub not_always_on: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub user_agent: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub referrer: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub tvg_id: Option<String>,
}

/// A playlist's channels, and its program guides (shared by every channel, so sent once).
#[derive(Serialize, Debug, Default)]
pub struct Parsed {
    pub channels: Vec<Channel>,
    pub epg: Vec<String>,
}

/// Short, stable hash for channel ids: FNV-1a over UTF-16 units, in base 36, as in iptv.ts.
pub fn hash(s: &str) -> String {
    let mut h: u32 = 0x811c9dc5;
    for u in s.encode_utf16() {
        h ^= u as u32;
        h = h.wrapping_mul(0x01000193);
    }
    let digits = b"0123456789abcdefghijklmnopqrstuvwxyz";
    if h == 0 {
        return "0".into();
    }
    let mut out = Vec::new();
    while h > 0 {
        out.push(digits[(h % 36) as usize]);
        h /= 36;
    }
    out.reverse();
    String::from_utf8(out).unwrap_or_default()
}

/// Free-TV marks: Ⓢ not HD, Ⓖ geo-blocked, Ⓨ YouTube (and other circled letters).
fn circled(c: char) -> bool {
    ('Ⓐ'..='ⓩ').contains(&c)
}

/// JavaScript's trim also removes the byte-order mark.
fn js_trim(s: &str) -> &str {
    s.trim_matches(|c: char| c.is_whitespace() || c == '\u{feff}')
}

fn starts_with_ci(s: &str, p: &str) -> bool {
    s.len() >= p.len() && s.as_bytes()[..p.len()].eq_ignore_ascii_case(p.as_bytes())
}

fn contains_ci(s: &str, p: &str) -> bool {
    s.to_ascii_lowercase().contains(&p.to_ascii_lowercase())
}

/// `#EXTINF:-1 key="value" key="value",Name`: attributes may hold commas, so read them one by one.
fn parse_extinf(line: &str) -> (HashMap<String, String>, String) {
    let b = line.as_bytes();
    let mut i = line.find(':').map_or(0, |p| p + 1);
    while i < b.len() && b[i] != b' ' && b[i] != b',' {
        i += 1;
    }
    let mut attrs = HashMap::new();
    loop {
        while i < b.len() && b[i] == b' ' {
            i += 1;
        }
        // key="value"
        let k0 = i;
        let mut j = i;
        while j < b.len() && (b[j].is_ascii_alphanumeric() || b[j] == b'_' || b[j] == b'-') {
            j += 1;
        }
        if j == k0 || b.get(j) != Some(&b'=') || b.get(j + 1) != Some(&b'"') {
            break;
        }
        let v0 = j + 2;
        let Some(len) = line[v0..].find('"') else { break };
        attrs.insert(line[k0..j].to_ascii_lowercase(), line[v0..v0 + len].to_string());
        i = v0 + len + 1;
    }
    let title = line[i.min(line.len())..].find(',').map(|c| js_trim(&line[i + c + 1..]).to_string()).unwrap_or_default();
    (attrs, title)
}

/// The first "(720p)" or "(1080i)" in a name.
fn find_quality(name: &str) -> Option<(usize, usize)> {
    let b = name.as_bytes();
    let mut i = 0;
    while let Some(p) = name[i..].find('(') {
        let s = i + p;
        let mut j = s + 1;
        while j < b.len() && b[j].is_ascii_digit() {
            j += 1;
        }
        let digits = j - s - 1;
        if (3..=4).contains(&digits) && matches!(b.get(j), Some(b'p' | b'i' | b'P' | b'I')) && b.get(j + 1) == Some(&b')') {
            return Some((s, j + 2));
        }
        i = s + 1;
    }
    None
}

/// The display name without marks, [notes] and (quality).
fn clean_name(name: &str) -> String {
    let mut s: String = name.chars().filter(|c| !circled(*c)).collect();
    // [notes]
    let mut out = String::with_capacity(s.len());
    let mut rest = s.as_str();
    while let Some(p) = rest.find('[') {
        match rest[p..].find(']') {
            Some(q) => {
                out.push_str(&rest[..p]);
                rest = &rest[p + q + 1..];
            }
            None => break,
        }
    }
    out.push_str(rest);
    s = out;
    // (720p)
    while let Some((a, b)) = find_quality(&s) {
        s.replace_range(a..b, "");
    }
    // Runs of whitespace become one space.
    let mut collapsed = String::with_capacity(s.len());
    let mut run = 0;
    for c in s.chars() {
        if c.is_whitespace() {
            run += 1;
            if run == 1 {
                collapsed.push(c);
            } else if run == 2 {
                collapsed.pop();
                collapsed.push(' ');
            }
        } else {
            run = 0;
            collapsed.push(c);
        }
    }
    js_trim(&collapsed).to_string()
}

/// The country from a tvg-id like "BBCNews.uk@SD" or "Channel.fr".
fn country_from_id(id: &str) -> Option<String> {
    let b = id.as_bytes();
    for i in 0..b.len() {
        if b[i] == b'.' && i + 3 <= b.len() && b[i + 1].is_ascii_alphabetic() && b[i + 2].is_ascii_alphabetic() && (i + 3 == b.len() || b[i + 3] == b'@') {
            return Some(id[i + 1..i + 3].to_string());
        }
    }
    None
}

/// Program guides from the header: x-tvg-url="a.xml.gz, b.xml.gz" (or url-tvg).
fn header_guides(line: &str) -> Vec<String> {
    let lower = line.to_ascii_lowercase();
    let at = ["x-tvg-url=\"", "url-tvg=\""].iter().filter_map(|k| lower.find(k).map(|p| p + k.len())).min();
    let Some(start) = at else { return Vec::new() };
    let Some(len) = line[start..].find('"') else { return Vec::new() };
    line[start..start + len]
        .split(|c: char| c == ',' || c.is_whitespace())
        .filter(|u| starts_with_ci(u, "http://") || starts_with_ci(u, "https://"))
        .map(String::from)
        .collect()
}

/// Read an M3U playlist into channels.
pub fn parse_m3u(text: &str) -> Parsed {
    let mut out = Parsed::default();
    let mut seen = HashSet::new();
    let mut info: Option<(HashMap<String, String>, String)> = None;
    let (mut ua, mut referrer, mut group): (Option<String>, Option<String>, Option<String>) = (None, None, None);
    for raw in text.split('\n') {
        let line = js_trim(raw);
        if line.is_empty() {
            continue;
        }
        if line.starts_with("#EXTM3U") {
            let urls = header_guides(line);
            if !urls.is_empty() {
                out.epg = urls;
            }
        } else if line.starts_with("#EXTINF") {
            info = Some(parse_extinf(line));
            ua = None;
            referrer = None;
            group = None;
        } else if let Some(opt) = line.strip_prefix("#EXTVLCOPT:") {
            let (k, v) = opt.split_once('=').unwrap_or((opt, ""));
            match k {
                "http-user-agent" => ua = Some(v.to_string()),
                "http-referrer" | "http-referer" => referrer = Some(v.to_string()),
                _ => {}
            }
        } else if let Some(g) = line.strip_prefix("#EXTGRP:") {
            group = Some(js_trim(g).to_string());
        } else if !line.starts_with('#') {
            let Some((a, title)) = info.take() else { continue };
            let url = line;
            // Only streams a video element can play: HLS and plain files. YouTube channel pages have no video id.
            let lower = url.to_ascii_lowercase();
            let dash = lower.find(".mpd").is_some_and(|p| matches!(lower.as_bytes().get(p + 4), None | Some(b'?')));
            if !(lower.starts_with("http://") || lower.starts_with("https://")) || lower.contains("youtube.com") || lower.contains("youtu.be") || dash || !seen.insert(url.to_string()) {
                continue;
            }
            let full = if title.is_empty() { a.get("tvg-name").cloned().unwrap_or_default() } else { title };
            let marks: String = full.chars().filter(|c| circled(*c)).collect();
            let quality = find_quality(&full).map(|(s, e)| full[s + 1..e - 1].to_string()).or_else(|| marks.contains('Ⓢ').then(|| "SD".to_string()));
            let geo = marks.contains('Ⓖ') || contains_ci(&full, "[geo-blocked]");
            let not_always = contains_ci(&full, "[not 24/7]");
            let name = clean_name(&full);
            let tvg_id = a.get("tvg-id").filter(|s| !s.is_empty()).cloned();
            let country = a
                .get("tvg-country")
                .map(|c| c.split([';', ',']).next().unwrap_or("").to_string())
                .filter(|c| !c.is_empty())
                .or_else(|| tvg_id.as_deref().and_then(country_from_id))
                .map(|c| c.to_uppercase())
                .filter(|c| c.len() == 2 && c.bytes().all(|b| b.is_ascii_uppercase()));
            let groups = a
                .get("group-title")
                .cloned()
                .or_else(|| group.clone())
                .unwrap_or_default()
                .split(';')
                .map(|g| js_trim(g).to_string())
                .filter(|g| !g.is_empty() && !g.eq_ignore_ascii_case("undefined"))
                .collect();
            out.channels.push(Channel {
                id: format!("tv-{}", hash(url)),
                name: if name.is_empty() { url.to_string() } else { name },
                logo: a.get("tvg-logo").filter(|l| l.starts_with("http")).cloned(),
                url: url.to_string(),
                groups,
                country,
                quality,
                geo_blocked: geo.then_some(true),
                not_always_on: not_always.then_some(true),
                user_agent: ua.clone(),
                referrer: referrer.clone(),
                tvg_id,
            });
        }
    }
    out
}

const MAX_AGE: u64 = 12 * 3600;
const MAX_BYTES: usize = 64 * 1024 * 1024;

fn cache_file(app: &AppHandle, url: &str) -> Option<PathBuf> {
    let dir = app.path().app_cache_dir().ok()?.join("tv");
    std::fs::create_dir_all(&dir).ok()?;
    Some(dir.join(format!("{}.m3u", hash(url))))
}

async fn download(url: &str) -> Result<String, String> {
    let client = reqwest::Client::builder()
        .user_agent(concat!("YoRHaFM/", env!("CARGO_PKG_VERSION")))
        .timeout(Duration::from_secs(60))
        .build()
        .map_err(|e| e.to_string())?;
    let resp = client.get(url).send().await.map_err(|e| e.to_string())?;
    if !resp.status().is_success() {
        return Err(format!("HTTP {}", resp.status().as_u16()));
    }
    let bytes = resp.bytes().await.map_err(|e| e.to_string())?;
    if bytes.len() > MAX_BYTES {
        return Err("playlist is too large".into());
    }
    let text = String::from_utf8_lossy(&bytes).into_owned();
    if !text.contains("#EXTINF") {
        return Err("not a playlist".into());
    }
    Ok(text)
}

/// A playlist's channels: kept for 12 hours, and the last good copy is used when the network is down.
#[tauri::command]
pub async fn tv_playlist(app: AppHandle, url: String, force: bool) -> Result<Parsed, String> {
    let file = cache_file(&app, &url);
    let age = file.as_ref().and_then(|f| std::fs::metadata(f).ok()).and_then(|m| m.modified().ok()).and_then(|t| t.elapsed().ok()).map(|d| d.as_secs());
    let read_cache = || file.as_ref().and_then(|f| std::fs::read_to_string(f).ok());
    let text = match (age, force) {
        (Some(a), false) if a < MAX_AGE => match read_cache() {
            Some(t) => t,
            None => download(&url).await?,
        },
        _ => match download(&url).await {
            Ok(t) => {
                if let Some(f) = &file {
                    let _ = std::fs::write(f, &t);
                }
                t
            }
            Err(e) => read_cache().ok_or(e)?,
        },
    };
    tauri::async_runtime::spawn_blocking(move || parse_m3u(&text)).await.map_err(|e| e.to_string())
}

/// Forget a removed playlist's saved copy.
#[tauri::command]
pub fn tv_forget(app: AppHandle, url: String) {
    if let Some(f) = cache_file(&app, &url) {
        let _ = std::fs::remove_file(f);
    }
}

/// Read a playlist file the user opened.
#[tauri::command]
pub async fn tv_parse(text: String) -> Parsed {
    tauri::async_runtime::spawn_blocking(move || parse_m3u(&text)).await.unwrap_or_default()
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CheckItem {
    url: String,
    user_agent: Option<String>,
    referrer: Option<String>,
}

#[derive(Serialize, Clone)]
pub struct CheckResult {
    url: String,
    ok: bool,
}

/// Each check run gets a number; starting a new one or cancelling stops the old one.
static CHECK_RUN: AtomicU64 = AtomicU64::new(0);
const CHECK_TIMEOUT: Duration = Duration::from_secs(8);
const CHECK_WORKERS: usize = 12;

/// Is the stream there: the server answers and, for HLS, sends a playlist.
async fn check_one(client: &reqwest::Client, item: &CheckItem) -> bool {
    let mut req = client.get(&item.url).timeout(CHECK_TIMEOUT);
    if let Some(ua) = &item.user_agent {
        req = req.header("User-Agent", ua);
    }
    if let Some(r) = &item.referrer {
        req = req.header("Referer", r);
    }
    let Ok(mut resp) = req.send().await else { return false };
    if !resp.status().is_success() {
        return false;
    }
    let lower = item.url.to_ascii_lowercase();
    let path = lower.split('?').next().unwrap_or(&lower);
    let hls = path.ends_with(".m3u8") || path.ends_with(".m3u") || resp.headers().get("content-type").and_then(|v| v.to_str().ok()).is_some_and(|t| t.to_ascii_lowercase().contains("mpegurl"));
    if !hls {
        return true;
    }
    // A playlist starts with #EXTM3U; the first 64 KB are plenty.
    let mut head = Vec::new();
    while head.len() < 64 * 1024 {
        match tokio::time::timeout(CHECK_TIMEOUT, resp.chunk()).await {
            Ok(Ok(Some(c))) => head.extend_from_slice(&c),
            _ => break,
        }
        if head.windows(4).any(|w| w == b"#EXT") {
            return true;
        }
    }
    head.windows(4).any(|w| w == b"#EXT")
}

/// Check channels a dozen at a time; each result is sent as it comes in.
#[tauri::command]
pub async fn tv_check(channels: Vec<CheckItem>, on_result: IpcChannel<CheckResult>) -> Result<(), String> {
    let run = CHECK_RUN.fetch_add(1, Ordering::SeqCst) + 1;
    let client = reqwest::Client::builder()
        .user_agent("Mozilla/5.0 (YoRHa FM)")
        .connect_timeout(CHECK_TIMEOUT)
        .build()
        .map_err(|e| e.to_string())?;
    let queue = Arc::new(Mutex::new(channels.into_iter().collect::<VecDeque<_>>()));
    let workers: Vec<_> = (0..CHECK_WORKERS)
        .map(|_| {
            let (queue, client, on_result) = (queue.clone(), client.clone(), on_result.clone());
            tauri::async_runtime::spawn(async move {
                loop {
                    if CHECK_RUN.load(Ordering::SeqCst) != run {
                        break;
                    }
                    let Some(item) = queue.lock().ok().and_then(|mut q| q.pop_front()) else { break };
                    let ok = check_one(&client, &item).await;
                    if CHECK_RUN.load(Ordering::SeqCst) != run {
                        break;
                    }
                    let _ = on_result.send(CheckResult { url: item.url, ok });
                }
            })
        })
        .collect();
    for w in workers {
        let _ = w.await;
    }
    Ok(())
}

#[tauri::command]
pub fn tv_check_cancel() {
    CHECK_RUN.fetch_add(1, Ordering::SeqCst);
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn hash_matches_javascript() {
        // Values from iptv.ts's hash().
        assert_eq!(hash(""), "ztntfp");
        assert_eq!(hash("https://example.com/live.m3u8"), "11a4kft");
        assert_eq!(hash("https://ex.com/تلویزیون/😀.m3u8"), "mr6qx0");
    }

    /// Writes the channels of $M3U as JSON to $OUT, to compare with iptv.ts (run with --ignored).
    #[test]
    #[ignore]
    fn dump() {
        let text = std::fs::read_to_string(std::env::var("M3U").unwrap()).unwrap();
        let p = parse_m3u(&text);
        std::fs::write(std::env::var("OUT").unwrap(), serde_json::to_string(&p).unwrap()).unwrap();
    }

    #[test]
    fn reads_a_playlist() {
        let text = "\u{feff}#EXTM3U x-tvg-url=\"https://a.example/guide.xml.gz, https://b.example/g.xml\"\r\n\
#EXTINF:-1 tvg-id=\"BBCNews.uk@SD\" tvg-logo=\"https://logo.example/bbc.png\" group-title=\"News;General\",BBC News (720p) [Geo-blocked]\r\n\
#EXTVLCOPT:http-user-agent=Mozilla/5.0 (X; a=b)\r\n\
https://stream.example/bbc/index.m3u8\r\n\
#EXTINF:-1 group-title=\"undefined\",Ⓢ Ⓖ  Some   TV\n\
https://stream.example/some.m3u8\n\
#EXTINF:-1,YouTube Thing\n\
https://www.youtube.com/c/thing/live\n\
#EXTINF:-1,Dash\n\
https://stream.example/x.mpd\n\
#EXTINF:-1,Duplicate\n\
https://stream.example/some.m3u8\n";
        let p = parse_m3u(text);
        assert_eq!(p.epg, vec!["https://a.example/guide.xml.gz", "https://b.example/g.xml"]);
        assert_eq!(p.channels.len(), 2);
        let a = &p.channels[0];
        assert_eq!(a.name, "BBC News");
        assert_eq!(a.quality.as_deref(), Some("720p"));
        assert_eq!(a.geo_blocked, Some(true));
        assert_eq!(a.country.as_deref(), Some("UK"));
        assert_eq!(a.groups, vec!["News", "General"]);
        assert_eq!(a.user_agent.as_deref(), Some("Mozilla/5.0 (X; a=b)"));
        assert_eq!(a.tvg_id.as_deref(), Some("BBCNews.uk@SD"));
        let b = &p.channels[1];
        assert_eq!(b.name, "Some TV");
        assert_eq!(b.quality.as_deref(), Some("SD"));
        assert_eq!(b.geo_blocked, Some(true));
        assert!(b.groups.is_empty());
        assert_eq!(b.user_agent, None);
    }
}
