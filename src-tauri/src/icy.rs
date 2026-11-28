//! Minimal reader for SHOUTcast/Icecast in-stream ("ICY") metadata.
//!
//! Many radio streams have no JSON API but embed the current track title in the
//! audio stream itself. We open the stream with `Icy-MetaData: 1`, skip the first
//! `icy-metaint` bytes of audio, read the metadata block, and hang up.

use std::time::Duration;
use tauri_plugin_http::reqwest;

const MAX_METAINT: usize = 256 * 1024;

fn parse_stream_title(block: &[u8]) -> Option<String> {
    let text = String::from_utf8_lossy(block);
    let text = text.trim_end_matches('\0');
    let start = text.find("StreamTitle='")? + "StreamTitle='".len();
    let rest = &text[start..];
    let end = rest.find("';").unwrap_or(rest.len());
    let title = rest[..end].trim().to_string();
    if title.is_empty() {
        None
    } else {
        Some(title)
    }
}

#[tauri::command]
pub async fn icy_title(url: String) -> Result<Option<String>, String> {
    if !(url.starts_with("http://") || url.starts_with("https://")) {
        return Err("unsupported url".into());
    }
    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(12))
        .user_agent(concat!("YoRHaFM/", env!("CARGO_PKG_VERSION")))
        .build()
        .map_err(|e| e.to_string())?;

    let mut resp = client
        .get(&url)
        .header("Icy-MetaData", "1")
        .send()
        .await
        .map_err(|e| e.to_string())?;

    let metaint = match resp
        .headers()
        .get("icy-metaint")
        .and_then(|v| v.to_str().ok())
        .and_then(|v| v.trim().parse::<usize>().ok())
    {
        Some(n) if n > 0 && n <= MAX_METAINT => n,
        _ => return Ok(None),
    };

    let mut buf: Vec<u8> = Vec::with_capacity(metaint + 4096);
    while let Some(chunk) = resp.chunk().await.map_err(|e| e.to_string())? {
        buf.extend_from_slice(&chunk);
        if buf.len() > metaint {
            let len = buf[metaint] as usize * 16;
            if len == 0 {
                return Ok(None);
            }
            let end = metaint + 1 + len;
            if buf.len() >= end {
                return Ok(parse_stream_title(&buf[metaint + 1..end]));
            }
        }
    }
    Ok(None)
}

#[cfg(test)]
mod tests {
    use super::parse_stream_title;

    #[test]
    fn parses_title() {
        let raw = b"StreamTitle='Artist - Song';StreamUrl='';\0\0\0";
        assert_eq!(parse_stream_title(raw).as_deref(), Some("Artist - Song"));
    }

    #[test]
    fn keeps_apostrophes() {
        let raw = b"StreamTitle='Don't Stop - Band';\0";
        assert_eq!(parse_stream_title(raw).as_deref(), Some("Don't Stop - Band"));
    }

    #[test]
    fn empty_is_none() {
        assert_eq!(parse_stream_title(b"StreamTitle='';\0"), None);
    }
}
