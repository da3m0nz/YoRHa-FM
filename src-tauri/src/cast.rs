//! Chromecast (Google Cast): find devices on the network and play a stream on one.
//!
//! Devices announce themselves over mDNS (`_googlecast._tcp`). Playing uses the
//! Cast v2 protocol: a TLS connection to the device, length-prefixed protobuf
//! messages carrying JSON, the Default Media Receiver app, and a LOAD with the
//! stream URL. The device then fetches the stream itself.

use serde::Serialize;
use serde_json::{json, Value};
use std::sync::{Arc, Mutex};
use std::time::Duration;
use tokio::io::{AsyncReadExt, AsyncWriteExt};
use tokio::net::TcpStream;
use tokio::sync::mpsc;

const DEFAULT_RECEIVER: &str = "CC1AD845";
const NS_CONNECTION: &str = "urn:x-cast:com.google.cast.tp.connection";
const NS_HEARTBEAT: &str = "urn:x-cast:com.google.cast.tp.heartbeat";
const NS_RECEIVER: &str = "urn:x-cast:com.google.cast.receiver";
const NS_MEDIA: &str = "urn:x-cast:com.google.cast.media";

#[derive(Clone, Serialize)]
pub struct CastDevice {
    pub name: String,
    pub host: String,
    pub port: u16,
}

// --- The CastMessage protobuf, by hand (six simple fields). ---

fn varint(mut v: u64, out: &mut Vec<u8>) {
    loop {
        let b = (v & 0x7f) as u8;
        v >>= 7;
        if v == 0 {
            out.push(b);
            return;
        }
        out.push(b | 0x80);
    }
}
fn field_str(tag: u8, s: &str, out: &mut Vec<u8>) {
    out.push(tag);
    varint(s.len() as u64, out);
    out.extend_from_slice(s.as_bytes());
}

/// Encode a CastMessage (string payload) with its 4-byte length prefix.
pub fn encode(source: &str, dest: &str, namespace: &str, payload: &str) -> Vec<u8> {
    let mut m = Vec::with_capacity(payload.len() + 128);
    m.extend_from_slice(&[0x08, 0x00]); // protocol_version = CASTV2_1_0
    field_str(0x12, source, &mut m);
    field_str(0x1a, dest, &mut m);
    field_str(0x22, namespace, &mut m);
    m.extend_from_slice(&[0x28, 0x00]); // payload_type = STRING
    field_str(0x32, payload, &mut m);
    let mut out = (m.len() as u32).to_be_bytes().to_vec();
    out.extend_from_slice(&m);
    out
}

/// Decode a CastMessage body into (namespace, payload).
pub fn decode(buf: &[u8]) -> Option<(String, String)> {
    let mut i = 0;
    let (mut ns, mut payload) = (String::new(), String::new());
    let read_varint = |i: &mut usize| -> Option<u64> {
        let mut v = 0u64;
        let mut shift = 0;
        loop {
            let b = *buf.get(*i)?;
            *i += 1;
            v |= ((b & 0x7f) as u64) << shift;
            if b & 0x80 == 0 {
                return Some(v);
            }
            shift += 7;
            if shift > 63 {
                return None;
            }
        }
    };
    while i < buf.len() {
        let key = read_varint(&mut i)?;
        let (field, wire) = (key >> 3, key & 7);
        match wire {
            0 => {
                read_varint(&mut i)?;
            }
            2 => {
                let len = read_varint(&mut i)? as usize;
                let bytes = buf.get(i..i + len)?;
                i += len;
                match field {
                    4 => ns = String::from_utf8_lossy(bytes).into_owned(),
                    6 => payload = String::from_utf8_lossy(bytes).into_owned(),
                    _ => {}
                }
            }
            _ => return None,
        }
    }
    Some((ns, payload))
}

// --- TLS: Cast devices use self-signed certificates, so the certificate isn't checked (local network only). ---

mod tls {
    use rustls::client::danger::{HandshakeSignatureValid, ServerCertVerified, ServerCertVerifier};
    use rustls::pki_types::{CertificateDer, ServerName, UnixTime};
    use rustls::{DigitallySignedStruct, SignatureScheme};
    use std::sync::Arc;

    #[derive(Debug)]
    struct AnyCert(Arc<rustls::crypto::CryptoProvider>);
    impl ServerCertVerifier for AnyCert {
        fn verify_server_cert(&self, _: &CertificateDer<'_>, _: &[CertificateDer<'_>], _: &ServerName<'_>, _: &[u8], _: UnixTime) -> Result<ServerCertVerified, rustls::Error> {
            Ok(ServerCertVerified::assertion())
        }
        fn verify_tls12_signature(&self, m: &[u8], c: &CertificateDer<'_>, d: &DigitallySignedStruct) -> Result<HandshakeSignatureValid, rustls::Error> {
            rustls::crypto::verify_tls12_signature(m, c, d, &self.0.signature_verification_algorithms)
        }
        fn verify_tls13_signature(&self, m: &[u8], c: &CertificateDer<'_>, d: &DigitallySignedStruct) -> Result<HandshakeSignatureValid, rustls::Error> {
            rustls::crypto::verify_tls13_signature(m, c, d, &self.0.signature_verification_algorithms)
        }
        fn supported_verify_schemes(&self) -> Vec<SignatureScheme> {
            self.0.signature_verification_algorithms.supported_schemes()
        }
    }

    pub fn config() -> Arc<rustls::ClientConfig> {
        let provider = Arc::new(rustls::crypto::ring::default_provider());
        let cfg = rustls::ClientConfig::builder_with_provider(provider.clone())
            .with_safe_default_protocol_versions()
            .expect("tls versions")
            .dangerous()
            .with_custom_certificate_verifier(Arc::new(AnyCert(provider)))
            .with_no_client_auth();
        Arc::new(cfg)
    }
}

/// Find Cast devices on the local network (listens for a few seconds).
#[tauri::command]
pub async fn cast_discover() -> Vec<CastDevice> {
    tauri::async_runtime::spawn_blocking(|| {
        let Ok(daemon) = mdns_sd::ServiceDaemon::new() else { return Vec::new() };
        let Ok(rx) = daemon.browse("_googlecast._tcp.local.") else { return Vec::new() };
        let mut found: Vec<CastDevice> = Vec::new();
        let until = std::time::Instant::now() + Duration::from_millis(3500);
        while let Some(left) = until.checked_duration_since(std::time::Instant::now()) {
            match rx.recv_timeout(left) {
                Ok(mdns_sd::ServiceEvent::ServiceResolved(info)) => {
                    let name = info.get_property_val_str("fn").map(str::to_string).unwrap_or_else(|| info.get_hostname().trim_end_matches('.').to_string());
                    let Some(addr) = info.get_addresses_v4().into_iter().next() else { continue };
                    let host = addr.to_string();
                    if !found.iter().any(|d| d.host == host) {
                        found.push(CastDevice { name, host, port: info.get_port() });
                    }
                }
                Ok(_) => {}
                Err(_) => break,
            }
        }
        let _ = daemon.shutdown();
        found.sort_by(|a, b| a.name.cmp(&b.name));
        found
    })
    .await
    .unwrap_or_default()
}

/// The session that's casting: a way to tell it to stop.
static SESSION: Mutex<Option<mpsc::UnboundedSender<()>>> = Mutex::new(None);

async fn read_message<R: AsyncReadExt + Unpin>(r: &mut R) -> Option<(String, Value)> {
    let mut len = [0u8; 4];
    r.read_exact(&mut len).await.ok()?;
    let len = u32::from_be_bytes(len) as usize;
    if len > 1 << 20 {
        return None;
    }
    let mut buf = vec![0u8; len];
    r.read_exact(&mut buf).await.ok()?;
    let (ns, payload) = decode(&buf)?;
    Some((ns, serde_json::from_str(&payload).unwrap_or(Value::Null)))
}

/// Play a stream on a Cast device. Returns once the device has accepted it.
#[tauri::command]
#[allow(clippy::too_many_arguments)]
pub async fn cast_play(host: String, port: u16, url: String, content_type: String, title: String, subtitle: String, image: Option<String>, live: bool) -> Result<(), String> {
    cast_stop().await;
    let tcp = tokio::time::timeout(Duration::from_secs(6), TcpStream::connect((host.as_str(), port)))
        .await
        .map_err(|_| "The device didn't answer")?
        .map_err(|e| e.to_string())?;
    let server = rustls::pki_types::ServerName::try_from(host.clone()).map_err(|e| e.to_string())?;
    let stream = tokio_rustls::TlsConnector::from(tls::config()).connect(server, tcp).await.map_err(|e| e.to_string())?;
    let (mut rd, wr) = tokio::io::split(stream);
    let wr = Arc::new(tokio::sync::Mutex::new(wr));
    let send = move |src: &'static str, dst: String, ns: &'static str, payload: Value| {
        let wr = wr.clone();
        async move {
            let bytes = encode(src, &dst, ns, &payload.to_string());
            wr.lock().await.write_all(&bytes).await.map_err(|e| e.to_string())
        }
    };

    send("sender-0", "receiver-0".into(), NS_CONNECTION, json!({"type": "CONNECT"})).await?;
    send("sender-0", "receiver-0".into(), NS_RECEIVER, json!({"type": "LAUNCH", "appId": DEFAULT_RECEIVER, "requestId": 1})).await?;

    // Wait for the media app to start and tell us where to send media commands.
    let transport = tokio::time::timeout(Duration::from_secs(15), async {
        loop {
            let (ns, msg) = read_message(&mut rd).await?;
            if ns == NS_HEARTBEAT && msg["type"] == "PING" {
                let _ = send("sender-0", "receiver-0".into(), NS_HEARTBEAT, json!({"type": "PONG"})).await;
            }
            if msg["type"] == "RECEIVER_STATUS" {
                if let Some(app) = msg["status"]["applications"].as_array().and_then(|a| a.iter().find(|x| x["appId"] == DEFAULT_RECEIVER)) {
                    if let Some(t) = app["transportId"].as_str() {
                        return Some(t.to_string());
                    }
                }
            }
            if msg["type"] == "LAUNCH_ERROR" {
                return None;
            }
        }
    })
    .await
    .ok()
    .flatten()
    .ok_or("The device couldn't start playback")?;

    send("sender-0", transport.clone(), NS_CONNECTION, json!({"type": "CONNECT"})).await?;
    let images: Vec<Value> = image.into_iter().map(|u| json!({ "url": u })).collect();
    send(
        "sender-0",
        transport.clone(),
        NS_MEDIA,
        json!({
            "type": "LOAD",
            "requestId": 2,
            "autoplay": true,
            "media": {
                "contentId": url,
                "contentUrl": url,
                "contentType": content_type,
                "streamType": if live { "LIVE" } else { "BUFFERED" },
                "metadata": { "metadataType": 0, "title": title, "subtitle": subtitle, "images": images },
            }
        }),
    )
    .await?;

    // Keep the connection alive (heartbeat) until told to stop, then close the media app.
    let (tx, mut rx) = mpsc::unbounded_channel::<()>();
    if let Ok(mut s) = SESSION.lock() {
        *s = Some(tx);
    }
    tauri::async_runtime::spawn(async move {
        let mut ping = tokio::time::interval(Duration::from_secs(5));
        loop {
            tokio::select! {
                _ = ping.tick() => {
                    if send("sender-0", "receiver-0".into(), NS_HEARTBEAT, json!({"type": "PING"})).await.is_err() { break; }
                }
                msg = read_message(&mut rd) => {
                    match msg {
                        Some((ns, m)) if ns == NS_HEARTBEAT && m["type"] == "PING" => {
                            let _ = send("sender-0", "receiver-0".into(), NS_HEARTBEAT, json!({"type": "PONG"})).await;
                        }
                        Some(_) => {}
                        None => break,
                    }
                }
                _ = rx.recv() => {
                    let _ = send("sender-0", "receiver-0".into(), NS_RECEIVER, json!({"type": "STOP", "requestId": 3})).await;
                    break;
                }
            }
        }
    });
    Ok(())
}

/// Stop casting (closes the media app on the device).
#[tauri::command]
pub async fn cast_stop() {
    let tx = SESSION.lock().ok().and_then(|mut s| s.take());
    if let Some(tx) = tx {
        let _ = tx.send(());
        tokio::time::sleep(Duration::from_millis(200)).await;
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn messages_round_trip() {
        let bytes = encode("sender-0", "receiver-0", NS_RECEIVER, r#"{"type":"LAUNCH"}"#);
        let len = u32::from_be_bytes(bytes[..4].try_into().unwrap()) as usize;
        assert_eq!(len, bytes.len() - 4);
        let (ns, payload) = decode(&bytes[4..]).unwrap();
        assert_eq!(ns, NS_RECEIVER);
        assert_eq!(payload, r#"{"type":"LAUNCH"}"#);
    }
}
