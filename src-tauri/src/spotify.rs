//! Spotify: save liked tracks to your Spotify "Liked Songs".
//!
//! Sign-in uses Spotify's PKCE flow (no app secret): the browser opens
//! Spotify's consent page, Spotify redirects back to a one-time listener on
//! http://127.0.0.1:43117/callback, and the app exchanges the code for tokens.
//! The Client ID comes from the build (SPOTIFY_CLIENT_ID); builds without it
//! show Spotify as unavailable. Tokens are kept in the app's data folder.

use base64::Engine;
use serde::{Deserialize, Serialize};
use serde_json::Value;
use sha2::{Digest, Sha256};
use std::path::PathBuf;
use std::sync::Mutex;
use std::time::{Duration, SystemTime, UNIX_EPOCH};
use tauri::{AppHandle, Manager};
use tauri_plugin_http::reqwest;
use tokio::io::{AsyncReadExt, AsyncWriteExt};

const CLIENT_ID: Option<&str> = option_env!("SPOTIFY_CLIENT_ID");
const PORT: u16 = 43117;
const REDIRECT: &str = "http://127.0.0.1:43117/callback";
const SCOPES: &str = "user-library-read user-library-modify user-read-private";

#[derive(Serialize, Deserialize, Clone)]
struct Tokens {
    access: String,
    refresh: String,
    /// Unix seconds.
    expires: u64,
    user: String,
}

static TOKENS: Mutex<Option<Tokens>> = Mutex::new(None);

fn file(app: &AppHandle) -> Option<PathBuf> {
    app.path().app_data_dir().ok().map(|d| d.join("spotify.json"))
}
fn store(app: &AppHandle, t: Option<&Tokens>) {
    if let Some(f) = file(app) {
        match t {
            Some(t) => {
                if let Some(dir) = f.parent() {
                    let _ = std::fs::create_dir_all(dir);
                }
                let _ = std::fs::write(&f, serde_json::to_vec(t).unwrap_or_default());
            }
            None => {
                let _ = std::fs::remove_file(&f);
            }
        }
    }
    *TOKENS.lock().unwrap() = t.cloned();
}
fn load(app: &AppHandle) -> Option<Tokens> {
    if let Some(t) = TOKENS.lock().unwrap().clone() {
        return Some(t);
    }
    let t: Tokens = serde_json::from_slice(&std::fs::read(file(app)?).ok()?).ok()?;
    *TOKENS.lock().unwrap() = Some(t.clone());
    Some(t)
}
fn now() -> u64 {
    SystemTime::now().duration_since(UNIX_EPOCH).map(|d| d.as_secs()).unwrap_or(0)
}
fn b64(bytes: &[u8]) -> String {
    base64::engine::general_purpose::URL_SAFE_NO_PAD.encode(bytes)
}
fn client() -> Result<reqwest::Client, String> {
    reqwest::Client::builder().timeout(Duration::from_secs(20)).build().map_err(|e| e.to_string())
}

#[derive(Serialize)]
pub struct SpotifyInfo {
    available: bool,
    user: Option<String>,
}

#[tauri::command]
pub fn spotify_info(app: AppHandle) -> SpotifyInfo {
    SpotifyInfo { available: CLIENT_ID.is_some(), user: load(&app).map(|t| t.user) }
}

async fn token_request(form: &[(&str, &str)]) -> Result<Value, String> {
    let resp = client()?.post("https://accounts.spotify.com/api/token").form(form).send().await.map_err(|e| e.to_string())?;
    let ok = resp.status().is_success();
    let body: Value = serde_json::from_str(&resp.text().await.map_err(|e| e.to_string())?).map_err(|e| e.to_string())?;
    if !ok {
        return Err(body["error_description"].as_str().or(body["error"].as_str()).unwrap_or("Spotify refused").to_string());
    }
    Ok(body)
}

/// Sign in: opens Spotify in the browser and waits (up to 3 minutes) for the answer.
#[tauri::command]
pub async fn spotify_login(app: AppHandle) -> Result<String, String> {
    let client_id = CLIENT_ID.ok_or("Spotify isn't available in this build")?;
    let mut raw = [0u8; 48];
    getrandom::getrandom(&mut raw).map_err(|e| e.to_string())?;
    let verifier = b64(&raw);
    let challenge = b64(&Sha256::digest(verifier.as_bytes()));
    let mut st = [0u8; 16];
    getrandom::getrandom(&mut st).map_err(|e| e.to_string())?;
    let state = b64(&st);

    let listener = tokio::net::TcpListener::bind(("127.0.0.1", PORT)).await.map_err(|_| "Port 43117 is busy; close what's using it and try again")?;
    let mut url = url::Url::parse("https://accounts.spotify.com/authorize").unwrap();
    url.query_pairs_mut()
        .append_pair("client_id", client_id)
        .append_pair("response_type", "code")
        .append_pair("redirect_uri", REDIRECT)
        .append_pair("code_challenge_method", "S256")
        .append_pair("code_challenge", &challenge)
        .append_pair("scope", SCOPES)
        .append_pair("state", &state);
    tauri_plugin_opener::open_url(url.as_str(), None::<&str>).map_err(|e| e.to_string())?;

    // The browser comes back here with ?code=…&state=….
    let code = tokio::time::timeout(Duration::from_secs(180), async {
        loop {
            let (mut sock, _) = listener.accept().await.ok()?;
            let mut buf = vec![0u8; 4096];
            let n = sock.read(&mut buf).await.ok()?;
            let req = String::from_utf8_lossy(&buf[..n]).to_string();
            let path = req.split_whitespace().nth(1).unwrap_or("/").to_string();
            if !path.starts_with("/callback") {
                let _ = sock.write_all(b"HTTP/1.1 404 Not Found\r\nContent-Length: 0\r\n\r\n").await;
                continue;
            }
            let parsed = url::Url::parse(&format!("http://127.0.0.1{path}")).ok()?;
            let get = |k: &str| parsed.query_pairs().find(|(key, _)| key == k).map(|(_, v)| v.into_owned());
            let ok = get("state").as_deref() == Some(state.as_str()) && get("code").is_some();
            let page = if ok { "YoRHa FM is connected to Spotify. You can close this tab." } else { "Spotify didn't connect. You can close this tab and try again." };
            let html = format!("<!doctype html><meta charset=utf-8><title>YoRHa FM</title><body style=\"font:16px system-ui;display:grid;place-items:center;height:90vh\"><p>{page}</p>");
            let _ = sock.write_all(format!("HTTP/1.1 200 OK\r\nContent-Type: text/html; charset=utf-8\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{html}", html.len()).as_bytes()).await;
            return if ok { get("code") } else { None };
        }
    })
    .await
    .map_err(|_| "Timed out waiting for Spotify")?
    .ok_or("Spotify sign-in was cancelled")?;

    let body = token_request(&[("grant_type", "authorization_code"), ("code", &code), ("redirect_uri", REDIRECT), ("client_id", client_id), ("code_verifier", &verifier)]).await?;
    let access = body["access_token"].as_str().ok_or("No token from Spotify")?.to_string();
    let me: Value = client()?.get("https://api.spotify.com/v1/me").bearer_auth(&access).send().await.map_err(|e| e.to_string())?.text().await.map_err(|e| e.to_string()).and_then(|t| serde_json::from_str(&t).map_err(|e| e.to_string()))?;
    let tokens = Tokens {
        refresh: body["refresh_token"].as_str().unwrap_or_default().to_string(),
        expires: now() + body["expires_in"].as_u64().unwrap_or(3600).saturating_sub(60),
        user: me["display_name"].as_str().or(me["id"].as_str()).unwrap_or("Spotify").to_string(),
        access,
    };
    store(&app, Some(&tokens));
    Ok(tokens.user)
}

#[tauri::command]
pub fn spotify_logout(app: AppHandle) {
    store(&app, None);
}

/// A current access token (refreshed when it's about to expire).
async fn access(app: &AppHandle) -> Result<String, String> {
    let t = load(app).ok_or("Not connected to Spotify")?;
    if t.expires > now() {
        return Ok(t.access);
    }
    let client_id = CLIENT_ID.ok_or("Spotify isn't available in this build")?;
    let body = token_request(&[("grant_type", "refresh_token"), ("refresh_token", &t.refresh), ("client_id", client_id)]).await?;
    let fresh = Tokens {
        access: body["access_token"].as_str().ok_or("No token from Spotify")?.to_string(),
        refresh: body["refresh_token"].as_str().map(str::to_string).unwrap_or(t.refresh),
        expires: now() + body["expires_in"].as_u64().unwrap_or(3600).saturating_sub(60),
        user: t.user,
    };
    store(app, Some(&fresh));
    Ok(fresh.access)
}

/// Find the track on Spotify and add it to (or remove it from) Liked Songs. Returns the matched "Artist – Title".
#[tauri::command]
pub async fn spotify_save(app: AppHandle, artist: String, title: String, save: bool) -> Result<Option<String>, String> {
    let token = access(&app).await?;
    let c = client()?;
    let q = format!("track:{} artist:{}", title.replace('"', ""), artist.replace('"', ""));
    let found: Value = c
        .get("https://api.spotify.com/v1/search")
        .query(&[("q", q.as_str()), ("type", "track"), ("limit", "1")])
        .bearer_auth(&token)
        .send()
        .await
        .map_err(|e| e.to_string())?
        .text()
        .await
        .map_err(|e| e.to_string())
        .and_then(|t| serde_json::from_str(&t).map_err(|e| e.to_string()))?;
    let Some(track) = found["tracks"]["items"].get(0) else { return Ok(None) };
    let id = track["id"].as_str().ok_or("No track id")?;
    let req = if save { c.put("https://api.spotify.com/v1/me/tracks") } else { c.delete("https://api.spotify.com/v1/me/tracks") };
    let resp = req.query(&[("ids", id)]).bearer_auth(&token).header("Content-Length", "0").send().await.map_err(|e| e.to_string())?;
    if !resp.status().is_success() {
        return Err(format!("Spotify: {}", resp.status()));
    }
    let who = track["artists"].get(0).and_then(|a| a["name"].as_str()).unwrap_or_default();
    Ok(Some(format!("{who} – {}", track["name"].as_str().unwrap_or_default())))
}
