//! Discord Rich Presence: "Listening to YoRHa FM" with the current track.
//!
//! Talks to the local Discord app over IPC from a background thread, so a
//! missing or restarting Discord never blocks the UI. Reconnects on its own.

use std::sync::mpsc::{channel, RecvTimeoutError, Sender};
use std::sync::Mutex;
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

pub struct DiscordState(Mutex<Sender<Option<Presence>>>);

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

pub fn start() -> DiscordState {
    let (tx, rx) = channel::<Option<Presence>>();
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
                    if c.connect().is_ok() {
                        client = Some(c);
                    }
                }
                let Some(c) = client.as_mut() else { continue };
                let result = match &wanted {
                    Some(p) => apply(c, p),
                    None => c.clear_activity(),
                };
                match result {
                    Ok(()) => dirty = false,
                    Err(_) => {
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
    DiscordState(Mutex::new(tx))
}

/// Set (or with `None`, clear) the Discord status.
#[tauri::command]
pub fn discord_update(state: tauri::State<DiscordState>, presence: Option<Presence>) {
    let _ = state.0.lock().unwrap().send(presence);
}
