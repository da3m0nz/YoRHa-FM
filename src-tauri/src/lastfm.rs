//! Last.fm scrobbling.
//!
//! The API key is public; the shared secret is injected at build time from the
//! LASTFM_API_SECRET environment variable (a GitHub Actions secret), so it never
//! lives in the repository. Builds without it simply report Last.fm as unavailable.
//! The user's session key is stored in the app's data folder.

use std::collections::BTreeMap;
use std::path::PathBuf;
use std::sync::Mutex;

use md5::{Digest, Md5};
use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Manager, Runtime, State};
use tauri_plugin_http::reqwest;

const API_KEY: &str = "ee27f66c51f68dad68c527aebdd5dec9";
const API_SECRET: Option<&str> = option_env!("LASTFM_API_SECRET");
const API_URL: &str = "https://ws.audioscrobbler.com/2.0/";

#[derive(Serialize, Deserialize, Clone)]
struct Session {
    name: String,
    key: String,
}

#[derive(Default)]
pub struct LastfmState {
    pending_token: Mutex<Option<String>>,
    session: Mutex<Option<Session>>,
}

#[derive(Serialize)]
pub struct LastfmInfo {
    available: bool,
    user: Option<String>,
}

#[derive(Deserialize)]
pub struct TrackInfo {
    artist: String,
    track: String,
    album: Option<String>,
    duration: Option<u32>,
}

fn session_file<R: Runtime>(app: &AppHandle<R>) -> Option<PathBuf> {
    app.path().app_data_dir().ok().map(|d| d.join("lastfm.json"))
}

pub fn load<R: Runtime>(app: &AppHandle<R>) -> LastfmState {
    let state = LastfmState::default();
    if let Some(path) = session_file(app) {
        if let Ok(text) = std::fs::read_to_string(path) {
            *state.session.lock().unwrap() = serde_json::from_str(&text).ok();
        }
    }
    state
}

fn save<R: Runtime>(app: &AppHandle<R>, session: Option<&Session>) {
    let Some(path) = session_file(app) else { return };
    match session {
        Some(s) => {
            if let Some(dir) = path.parent() {
                let _ = std::fs::create_dir_all(dir);
            }
            let _ = std::fs::write(path, serde_json::to_string(s).unwrap_or_default());
        }
        None => {
            let _ = std::fs::remove_file(path);
        }
    }
}

fn secret() -> Result<&'static str, String> {
    API_SECRET.filter(|s| !s.is_empty()).ok_or_else(|| "Last.fm isn't set up in this build".to_string())
}

/// Last.fm request signature: md5 of the sorted key/value pairs followed by the secret.
fn sign(params: &BTreeMap<&str, String>, secret: &str) -> String {
    let mut raw = String::new();
    for (k, v) in params {
        raw.push_str(k);
        raw.push_str(v);
    }
    raw.push_str(secret);
    Md5::digest(raw.as_bytes()).iter().map(|b| format!("{b:02x}")).collect()
}

async fn call(method: &str, mut params: BTreeMap<&str, String>, post: bool) -> Result<serde_json::Value, String> {
    let secret = secret()?;
    params.insert("method", method.to_string());
    params.insert("api_key", API_KEY.to_string());
    let sig = sign(&params, secret);
    params.insert("api_sig", sig);
    params.insert("format", "json".to_string());

    let client = reqwest::Client::builder()
        .user_agent(concat!("YoRHaFM/", env!("CARGO_PKG_VERSION")))
        .timeout(std::time::Duration::from_secs(15))
        .build()
        .map_err(|e| e.to_string())?;
    let req = if post { client.post(API_URL).form(&params) } else { client.get(API_URL).query(&params) };
    let text = req.send().await.map_err(|e| e.to_string())?.text().await.map_err(|e| e.to_string())?;
    let body: serde_json::Value = serde_json::from_str(&text).map_err(|e| e.to_string())?;
    if let Some(code) = body.get("error") {
        let msg = body.get("message").and_then(|m| m.as_str()).unwrap_or("Last.fm error");
        return Err(format!("{msg} ({code})"));
    }
    Ok(body)
}

#[tauri::command]
pub fn lastfm_info(state: State<LastfmState>) -> LastfmInfo {
    LastfmInfo {
        available: secret().is_ok(),
        user: state.session.lock().unwrap().as_ref().map(|s| s.name.clone()),
    }
}

/// Step 1: get a request token and return the page where the user approves the app.
#[tauri::command]
pub async fn lastfm_begin_auth(state: State<'_, LastfmState>) -> Result<String, String> {
    let body = call("auth.getToken", BTreeMap::new(), false).await?;
    let token = body.get("token").and_then(|t| t.as_str()).ok_or("No token from Last.fm")?.to_string();
    *state.pending_token.lock().unwrap() = Some(token.clone());
    Ok(format!("https://www.last.fm/api/auth/?api_key={API_KEY}&token={token}"))
}

/// Step 2 (after the user approved in the browser): exchange the token for a session.
#[tauri::command]
pub async fn lastfm_complete_auth<R: Runtime>(app: AppHandle<R>, state: State<'_, LastfmState>) -> Result<String, String> {
    let token = state.pending_token.lock().unwrap().clone().ok_or("Start connecting first")?;
    let mut params = BTreeMap::new();
    params.insert("token", token);
    let body = call("auth.getSession", params, false).await?;
    let s = body.get("session").ok_or("No session from Last.fm")?;
    let session = Session {
        name: s.get("name").and_then(|v| v.as_str()).unwrap_or_default().to_string(),
        key: s.get("key").and_then(|v| v.as_str()).ok_or("No session key")?.to_string(),
    };
    save(&app, Some(&session));
    *state.pending_token.lock().unwrap() = None;
    let name = session.name.clone();
    *state.session.lock().unwrap() = Some(session);
    Ok(name)
}

#[tauri::command]
pub fn lastfm_logout<R: Runtime>(app: AppHandle<R>, state: State<LastfmState>) {
    *state.session.lock().unwrap() = None;
    save(&app, None);
}

fn track_params(t: &TrackInfo, sk: String) -> BTreeMap<&'static str, String> {
    let mut p = BTreeMap::new();
    p.insert("artist", t.artist.clone());
    p.insert("track", t.track.clone());
    if let Some(album) = t.album.as_ref().filter(|a| !a.is_empty()) {
        p.insert("album", album.clone());
    }
    if let Some(d) = t.duration.filter(|d| *d > 0) {
        p.insert("duration", d.to_string());
    }
    p.insert("sk", sk);
    p
}

fn session_key(state: &State<'_, LastfmState>) -> Result<String, String> {
    state.session.lock().unwrap().as_ref().map(|s| s.key.clone()).ok_or_else(|| "Not connected".to_string())
}

#[tauri::command]
pub async fn lastfm_now_playing(state: State<'_, LastfmState>, track: TrackInfo) -> Result<(), String> {
    let sk = session_key(&state)?;
    call("track.updateNowPlaying", track_params(&track, sk), true).await.map(|_| ())
}

#[tauri::command]
pub async fn lastfm_scrobble(state: State<'_, LastfmState>, track: TrackInfo, timestamp: i64) -> Result<(), String> {
    let sk = session_key(&state)?;
    let mut p = track_params(&track, sk);
    p.insert("timestamp", timestamp.to_string());
    call("track.scrobble", p, true).await.map(|_| ())
}

/// Love (or un-love) a track on the user's Last.fm profile.
#[tauri::command]
pub async fn lastfm_love(state: State<'_, LastfmState>, artist: String, track: String, love: bool) -> Result<(), String> {
    let sk = session_key(&state)?;
    let mut p = BTreeMap::new();
    p.insert("artist", artist);
    p.insert("track", track);
    p.insert("sk", sk);
    call(if love { "track.love" } else { "track.unlove" }, p, true).await.map(|_| ())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn signature_is_md5_of_sorted_pairs_plus_secret() {
        // Sorted: "a" + "b", then the secret "c" -> md5("abc"), a well-known digest.
        let mut p = BTreeMap::new();
        p.insert("a", "b".to_string());
        assert_eq!(sign(&p, "c"), "900150983cd24fb0d6963f7d28e17f72");
    }

    #[test]
    fn signature_sorts_keys() {
        let mut p = BTreeMap::new();
        p.insert("method", "x".to_string());
        p.insert("api_key", "k".to_string());
        // "api_keykmethodx" + "" -> md5("api_keykmethodx")
        let mut q = BTreeMap::new();
        q.insert("api_keykmethod", "x".to_string());
        assert_eq!(sign(&p, ""), sign(&q, ""));
    }
}
