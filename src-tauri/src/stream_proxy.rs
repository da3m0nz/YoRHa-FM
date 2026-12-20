//! A tiny local proxy for audio streams.
//!
//! The web view may only process sound (equalizer, even volume, visualizer)
//! from streams that allow it (CORS), and most radio stations don't say so.
//! This serves any stream back from 127.0.0.1 with that permission:
//!   GET http://127.0.0.1:<port>/s?u=<url-encoded stream URL>
//! It only listens on this computer, only forwards http(s) URLs, and passes the
//! audio through as it arrives (live streams never end).

use std::sync::OnceLock;
use std::time::Duration;
use tauri_plugin_http::reqwest;
use tokio::io::{AsyncReadExt, AsyncWriteExt};
use tokio::net::{TcpListener, TcpStream};

static PORT: OnceLock<u16> = OnceLock::new();

/// The proxy's port, once it's running.
#[tauri::command]
pub fn stream_proxy_port() -> Option<u16> {
    PORT.get().copied()
}

pub fn start() {
    tauri::async_runtime::spawn(async {
        let Ok(listener) = TcpListener::bind(("127.0.0.1", 0)).await else { return };
        let Ok(addr) = listener.local_addr() else { return };
        let _ = PORT.set(addr.port());
        let client = match reqwest::Client::builder()
            .user_agent(concat!("YoRHaFM/", env!("CARGO_PKG_VERSION")))
            .connect_timeout(Duration::from_secs(12))
            .build()
        {
            Ok(c) => c,
            Err(_) => return,
        };
        loop {
            let Ok((socket, _)) = listener.accept().await else { continue };
            let client = client.clone();
            tauri::async_runtime::spawn(async move {
                let _ = serve(socket, client).await;
            });
        }
    });
}

fn target(request: &str) -> Option<String> {
    let line = request.lines().next()?;
    let mut parts = line.split_whitespace();
    let method = parts.next()?;
    if method != "GET" && method != "HEAD" {
        return None;
    }
    let path = parts.next()?;
    let query = path.strip_prefix("/s?")?;
    let encoded = query.split('&').find_map(|kv| kv.strip_prefix("u="))?;
    let url = percent_encoding::percent_decode_str(&encoded.replace('+', " ")).decode_utf8().ok()?.into_owned();
    (url.starts_with("http://") || url.starts_with("https://")).then_some(url)
}

/// `GET /f?p=<url-encoded path>`: a file we saved (downloaded episodes).
fn local_target(request: &str) -> Option<std::path::PathBuf> {
    let line = request.lines().next()?;
    let mut parts = line.split_whitespace();
    let method = parts.next()?;
    if method != "GET" && method != "HEAD" {
        return None;
    }
    let query = parts.next()?.strip_prefix("/f?")?;
    let encoded = query.split('&').find_map(|kv| kv.strip_prefix("p="))?;
    let path = percent_encoding::percent_decode_str(encoded).decode_utf8().ok()?.into_owned();
    let path = std::path::PathBuf::from(path);
    crate::saved::is_ours(&path).then_some(path)
}

/// The requested byte range ("Range: bytes=a-b"), so the player can seek.
fn range(request: &str, len: u64) -> Option<(u64, u64)> {
    let value = request.lines().find_map(|l| {
        let (k, v) = l.split_once(':')?;
        k.trim().eq_ignore_ascii_case("range").then(|| v.trim().to_string())
    })?;
    let spec = value.strip_prefix("bytes=")?.split(',').next()?.trim().to_string();
    let (a, b) = spec.split_once('-')?;
    let (start, end) = if a.is_empty() {
        let n: u64 = b.parse().ok()?;
        (len.saturating_sub(n), len.checked_sub(1)?)
    } else {
        let start: u64 = a.parse().ok()?;
        let end = if b.is_empty() { len.checked_sub(1)? } else { b.parse::<u64>().ok()?.min(len.checked_sub(1)?) };
        (start, end)
    };
    (start <= end && end < len).then_some((start, end))
}

fn mime(path: &std::path::Path) -> &'static str {
    match path.extension().and_then(|e| e.to_str()).map(|e| e.to_ascii_lowercase()).as_deref() {
        Some("aac") => "audio/aac",
        Some("ogg") | Some("opus") => "audio/ogg",
        Some("flac") => "audio/flac",
        Some("m4a") | Some("mp4") => "audio/mp4",
        _ => "audio/mpeg",
    }
}

async fn serve_file(mut socket: TcpStream, request: &str, path: &std::path::Path) -> std::io::Result<()> {
    use std::io::{Read, Seek, SeekFrom};
    let Ok(mut file) = std::fs::File::open(path) else {
        socket.write_all(b"HTTP/1.1 404 Not Found\r\nContent-Length: 0\r\nConnection: close\r\n\r\n").await?;
        return Ok(());
    };
    let len = file.metadata()?.len();
    let partial = range(request, len);
    let (start, end) = partial.unwrap_or((0, len.saturating_sub(1)));
    let count = if len == 0 { 0 } else { end - start + 1 };
    let status = if partial.is_some() { "206 Partial Content" } else { "200 OK" };
    let mut header = format!(
        "HTTP/1.1 {status}\r\nContent-Type: {}\r\nContent-Length: {count}\r\nAccept-Ranges: bytes\r\nAccess-Control-Allow-Origin: *\r\nConnection: close\r\n",
        mime(path)
    );
    if partial.is_some() {
        header.push_str(&format!("Content-Range: bytes {start}-{end}/{len}\r\n"));
    }
    header.push_str("\r\n");
    socket.write_all(header.as_bytes()).await?;
    if request.starts_with("HEAD") {
        return Ok(());
    }
    file.seek(SeekFrom::Start(start))?;
    let mut left = count;
    let mut buf = vec![0u8; 256 * 1024];
    while left > 0 {
        let want = left.min(buf.len() as u64) as usize;
        let n = file.read(&mut buf[..want])?;
        if n == 0 {
            break;
        }
        socket.write_all(&buf[..n]).await?;
        left -= n as u64;
    }
    Ok(())
}

async fn serve(mut socket: TcpStream, client: reqwest::Client) -> std::io::Result<()> {
    // Read the request head (small; nothing else is accepted).
    let mut head = Vec::with_capacity(1024);
    let mut buf = [0u8; 1024];
    while !head.windows(4).any(|w| w == b"\r\n\r\n") {
        let n = socket.read(&mut buf).await?;
        if n == 0 || head.len() > 16 * 1024 {
            return Ok(());
        }
        head.extend_from_slice(&buf[..n]);
    }
    let request = String::from_utf8_lossy(&head);
    if request.starts_with("OPTIONS") {
        socket
            .write_all(b"HTTP/1.1 204 No Content\r\nAccess-Control-Allow-Origin: *\r\nAccess-Control-Allow-Headers: *\r\nContent-Length: 0\r\nConnection: close\r\n\r\n")
            .await?;
        return Ok(());
    }
    if let Some(path) = local_target(&request) {
        return serve_file(socket, &request, &path).await;
    }
    let Some(url) = target(&request) else {
        socket.write_all(b"HTTP/1.1 400 Bad Request\r\nContent-Length: 0\r\nConnection: close\r\n\r\n").await?;
        return Ok(());
    };
    let mut resp = match client.get(&url).send().await {
        Ok(r) if r.status().is_success() => r,
        Ok(r) => {
            let line = format!("HTTP/1.1 {} Upstream\r\nAccess-Control-Allow-Origin: *\r\nContent-Length: 0\r\nConnection: close\r\n\r\n", r.status().as_u16());
            socket.write_all(line.as_bytes()).await?;
            return Ok(());
        }
        Err(_) => {
            socket.write_all(b"HTTP/1.1 502 Bad Gateway\r\nAccess-Control-Allow-Origin: *\r\nContent-Length: 0\r\nConnection: close\r\n\r\n").await?;
            return Ok(());
        }
    };
    let content_type = resp
        .headers()
        .get(reqwest::header::CONTENT_TYPE)
        .and_then(|v| v.to_str().ok())
        .unwrap_or("audio/mpeg")
        .to_string();
    let header = format!(
        "HTTP/1.1 200 OK\r\nContent-Type: {content_type}\r\nAccess-Control-Allow-Origin: *\r\nCache-Control: no-store\r\nConnection: close\r\n\r\n"
    );
    socket.write_all(header.as_bytes()).await?;
    if request.starts_with("HEAD") {
        return Ok(());
    }
    // Pass the audio through until either side hangs up.
    while let Ok(Some(chunk)) = resp.chunk().await {
        if socket.write_all(&chunk).await.is_err() {
            break;
        }
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::{range, start, stream_proxy_port, target};

    #[test]
    fn reads_ranges() {
        let r = |h: &str| range(&format!("GET /f HTTP/1.1\r\n{h}\r\n\r\n"), 1000);
        assert_eq!(r("Range: bytes=0-"), Some((0, 999)));
        assert_eq!(r("range: bytes=100-199"), Some((100, 199)));
        assert_eq!(r("Range: bytes=-100"), Some((900, 999)));
        assert_eq!(r("Range: bytes=990-5000"), Some((990, 999)));
        assert_eq!(r("Range: bytes=2000-"), None);
        assert_eq!(r("Accept: */*"), None);
    }
    use std::io::{Read, Write};

    #[test]
    fn passes_a_stream_through() {
        // Needs the local test server on :8099 (skipped when it isn't running).
        if std::net::TcpStream::connect("127.0.0.1:8099").is_err() {
            return;
        }
        start();
        let port = (0..50).find_map(|_| {
            std::thread::sleep(std::time::Duration::from_millis(50));
            stream_proxy_port()
        });
        let port = port.expect("proxy started");
        let mut s = std::net::TcpStream::connect(("127.0.0.1", port)).unwrap();
        s.write_all(b"GET /s?u=http%3A%2F%2F127.0.0.1%3A8099%2Fvideo0.m4s HTTP/1.1\r\nHost: x\r\n\r\n").unwrap();
        let mut out = Vec::new();
        s.read_to_end(&mut out).unwrap();
        let head = String::from_utf8_lossy(&out[..out.len().min(300)]).to_string();
        assert!(head.starts_with("HTTP/1.1 200"), "{head}");
        assert!(head.contains("Access-Control-Allow-Origin: *"));
        assert!(out.len() > 10_000, "body {}", out.len());
    }

    #[test]
    fn reads_the_stream_url() {
        let req = "GET /s?u=https%3A%2F%2Fice1.somafm.com%2Fgroovesalad-128-mp3 HTTP/1.1\r\nHost: x\r\n\r\n";
        assert_eq!(target(req).as_deref(), Some("https://ice1.somafm.com/groovesalad-128-mp3"));
        assert_eq!(target("GET /s?u=file%3A%2F%2F%2Fetc%2Fpasswd HTTP/1.1\r\n\r\n"), None);
        assert_eq!(target("POST /s?u=https%3A%2F%2Fa HTTP/1.1\r\n\r\n"), None);
    }
}
