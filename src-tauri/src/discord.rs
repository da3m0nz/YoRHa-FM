//! Discord Rich Presence: "Listening to YoRHa FM" with the current track.
//!
//! Talks to the local Discord app over IPC from a background thread, so a
//! missing or restarting Discord never blocks the UI. Reconnects on its own.

use std::sync::mpsc::{channel, RecvTimeoutError, Sender};
use std::sync::{Arc, Mutex};
use std::time::Duration;

use discord_rich_presence::activity::{Activity, ActivityType, Assets, Button, StatusDisplayType, Timestamps};
use discord_rich_presence::{DiscordIpc, DiscordIpcClient};

const CLIENT_ID: &str = "1576148208243974206";
const FALLBACK_IMAGE: &str = "https://raw.githubusercontent.com/da3m0nz/YoRHa-FM/main/src-tauri/icons/128x128@2x.png";
const RETRY: Duration = Duration::from_secs(15);

#[derive(serde::Deserialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct Presence {
    /// Track title (or station name when the track is unknown).
    details: String,
    /// Artist and station.
    state: String,
    /// Cover art URL, if any (https only).
    image: Option<String>,
    image_text: String,
    /// When listening started, unix milliseconds.
    started_at: Option<i64>,
    button_label: Option<String>,
    button_url: Option<String>,
}

pub struct DiscordState {
    tx: Mutex<Sender<Option<Presence>>>,
    /// What happened last, for the Settings window (e.g. "Discord isn't running").
    status: Arc<Mutex<String>>,
}

fn set_status(status: &Arc<Mutex<String>>, text: impl Into<String>) {
    *status.lock().unwrap() = text.into();
}

fn clip(s: &str, max: usize) -> String {
    // Discord rejects fields shorter than 2 or longer than 128 characters.
    let mut out: String = s.chars().take(max).collect();
    while out.chars().count() < 2 {
        out.push(' ');
    }
    out
}

fn apply(client: &mut DiscordIpcClient, p: &Presence) -> Result<(), discord_rich_presence::error::Error> {
    let details = clip(&p.details, 128);
    let state = clip(&p.state, 128);
    let image = p
        .image
        .as_deref()
        .filter(|u| u.starts_with("https://") && u.len() <= 256)
        .unwrap_or(FALLBACK_IMAGE);
    let text = clip(&p.image_text, 128);
    let mut activity = Activity::new()
        .activity_type(ActivityType::Listening)
        .status_display_type(StatusDisplayType::Details)
        .details(details.as_str())
        .state(state.as_str())
        .assets(Assets::new().large_image(image).large_text(text.as_str()));
    if let Some(start) = p.started_at {
        activity = activity.timestamps(Timestamps::new().start(start));
    }
    if let (Some(label), Some(url)) = (&p.button_label, &p.button_url) {
        if url.starts_with("https://") {
            activity = activity.buttons(vec![Button::new(clip(label, 32), url.as_str())]);
        }
    }
    client.set_activity(activity)
}

/// Discord's IPC socket lives in the per-user temp folder ($TMPDIR on macOS).
/// Apps started from Finder don't always inherit TMPDIR, so look it up directly.
#[cfg(target_os = "macos")]
fn ensure_tmpdir() {
    if std::env::var_os("TMPDIR").is_some() {
        return;
    }
    let mut buf = vec![0u8; 1024];
    // SAFETY: confstr writes at most buf.len() bytes, including the terminating NUL.
    let len = unsafe { libc::confstr(libc::_CS_DARWIN_USER_TEMP_DIR, buf.as_mut_ptr() as *mut libc::c_char, buf.len()) };
    if len > 1 && len <= buf.len() {
        let dir = String::from_utf8_lossy(&buf[..len - 1]).into_owned();
        std::env::set_var("TMPDIR", dir);
    }
}

pub fn start() -> DiscordState {
    #[cfg(target_os = "macos")]
    ensure_tmpdir();
    let (tx, rx) = channel::<Option<Presence>>();
    let status = Arc::new(Mutex::new("idle".to_string()));
    let thread_status = status.clone();
    std::thread::Builder::new()
        .name("discord-presence".into())
        .spawn(move || {
            let mut client: Option<DiscordIpcClient> = None;
            let mut wanted: Option<Presence> = None;
            let mut dirty = false;
            loop {
                match rx.recv_timeout(RETRY) {
                    Ok(p) => {
                        wanted = p;
                        dirty = true;
                    }
                    Err(RecvTimeoutError::Timeout) => {}
                    Err(RecvTimeoutError::Disconnected) => break,
                }
                if !dirty {
                    continue;
                }
                if client.is_none() && wanted.is_some() {
                    let mut c = DiscordIpcClient::new(CLIENT_ID);
                    match c.connect() {
                        Ok(()) => client = Some(c),
                        Err(e) => set_status(&thread_status, format!("not connected: {e}")),
                    }
                }
                let Some(c) = client.as_mut() else {
                    if wanted.is_none() {
                        dirty = false;
                        set_status(&thread_status, "idle");
                    }
                    continue;
                };
                let result = match &wanted {
                    Some(p) => apply(c, p),
                    None => c.clear_activity(),
                };
                match result {
                    Ok(()) => {
                        dirty = false;
                        // Discord answers every command; an ERROR event says why it was rejected.
                        match c.recv() {
                            Ok((_, reply)) if reply.get("evt").and_then(|e| e.as_str()) == Some("ERROR") => {
                                let msg = reply
                                    .pointer("/data/message")
                                    .and_then(|m| m.as_str())
                                    .unwrap_or("rejected by Discord");
                                set_status(&thread_status, format!("error: {msg}"));
                            }
                            Ok(_) => set_status(&thread_status, if wanted.is_some() { "showing" } else { "cleared" }),
                            Err(e) => set_status(&thread_status, format!("no reply: {e}")),
                        }
                    }
                    Err(e) => {
                        set_status(&thread_status, format!("disconnected: {e}"));
                        // Discord closed or restarted; reconnect on the next round.
                        let _ = c.close();
                        client = None;
                    }
                }
            }
            if let Some(mut c) = client {
                let _ = c.close();
            }
        })
        .expect("spawn discord thread");
    DiscordState { tx: Mutex::new(tx), status }
}

/// Set (or with `None`, clear) the Discord status.
#[tauri::command]
pub fn discord_update(state: tauri::State<DiscordState>, presence: Option<Presence>) {
    let _ = state.tx.lock().unwrap().send(presence);
}

/// Last connection result, for the Settings window.
#[tauri::command]
pub fn discord_status(state: tauri::State<DiscordState>) -> String {
    state.status.lock().unwrap().clone()
}
