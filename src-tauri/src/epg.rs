//! TV program guide (EPG): what's on a channel now and next.
//!
//! Playlists point at XMLTV guide files (`x-tvg-url`), often large and
//! gzip-compressed. A guide is downloaded at most every 12 hours, kept in the
//! app's cache folder, and read once into a small index of the programmes from
//! two hours ago to a day ahead, matched to channels by their tvg-id.

use flate2::read::GzDecoder;
use quick_xml::events::Event;
use quick_xml::Reader;
use serde::Serialize;
use std::collections::HashMap;
use std::io::{BufRead, BufReader, Read};
use std::path::PathBuf;
use std::sync::Mutex;
use std::time::{Duration, SystemTime, UNIX_EPOCH};
use tauri::{AppHandle, Manager};
use tauri_plugin_http::reqwest;

#[derive(Clone, Serialize)]
pub struct Programme {
    /// Unix seconds.
    pub start: i64,
    pub stop: i64,
    pub title: String,
    pub desc: String,
}

type Index = HashMap<String, Vec<Programme>>;
/// Parsed guides by URL (a few at a time), with when they were read.
static GUIDES: Mutex<Vec<(String, u64, Index)>> = Mutex::new(Vec::new());
const KEEP_GUIDES: usize = 4;
const MAX_AGE: u64 = 12 * 3600;
/// Larger guides are skipped (some "all sources" files run to hundreds of MB).
const MAX_BYTES: u64 = 120 * 1024 * 1024;

/// "BBCNews.uk@SD" and "BBC.News.uk" both become "bbcnewsuk".
pub fn normalize(id: &str) -> String {
    let id = id.split('@').next().unwrap_or(id);
    id.chars().filter(|c| c.is_alphanumeric()).flat_map(|c| c.to_lowercase()).collect()
}

/// XMLTV time: "20261201063000 +0100" → Unix seconds.
fn parse_time(s: &str) -> Option<i64> {
    let s = s.trim();
    if s.len() < 14 {
        return None;
    }
    let n = |a: usize, b: usize| s.get(a..b)?.parse::<i64>().ok();
    let (y, mo, d, h, mi, se) = (n(0, 4)?, n(4, 6)?, n(6, 8)?, n(8, 10)?, n(10, 12)?, n(12, 14)?);
    // Days from the civil date (Howard Hinnant's algorithm).
    let (yy, mm) = if mo <= 2 { (y - 1, mo + 9) } else { (y, mo - 3) };
    let era = yy.div_euclid(400);
    let yoe = yy - era * 400;
    let doy = (153 * mm + 2) / 5 + d - 1;
    let doe = yoe * 365 + yoe / 4 - yoe / 100 + doy;
    let days = era * 146097 + doe - 719468;
    let mut t = days * 86400 + h * 3600 + mi * 60 + se;
    if let Some(tz) = s[14..].split_whitespace().next() {
        if tz.len() == 5 {
            let sign = if tz.starts_with('-') { -1 } else { 1 };
            let hh = tz[1..3].parse::<i64>().unwrap_or(0);
            let mm = tz[3..5].parse::<i64>().unwrap_or(0);
            t -= sign * (hh * 3600 + mm * 60);
        }
    }
    Some(t)
}

fn now() -> i64 {
    SystemTime::now().duration_since(UNIX_EPOCH).map(|d| d.as_secs() as i64).unwrap_or(0)
}

/// Read an XMLTV document into the index (programmes from 2 h ago to 24 h ahead).
pub fn index_xmltv<R: BufRead>(reader: R) -> Index {
    let mut xml = Reader::from_reader(reader);
    xml.config_mut().trim_text(false);
    let (from, to) = (now() - 2 * 3600, now() + 24 * 3600);
    let mut index: Index = HashMap::new();
    let mut buf = Vec::new();
    let mut cur: Option<(String, Programme)> = None;
    let mut field: Option<&'static str> = None;
    loop {
        match xml.read_event_into(&mut buf) {
            Ok(Event::Start(e)) => match e.name().as_ref() {
                "programme" => {
                    let (mut ch, mut start, mut stop) = (String::new(), None, None);
                    for a in e.attributes().flatten() {
                        let v = quick_xml::escape::unescape(&a.value).map(|v| v.into_owned()).unwrap_or_else(|_| a.value.to_string());
                        match a.key.as_ref() {
                            "channel" => ch = v,
                            "start" => start = parse_time(&v),
                            "stop" => stop = parse_time(&v),
                            _ => {}
                        }
                    }
                    cur = match (start, stop) {
                        (Some(s), Some(t)) if t > from && s < to => Some((normalize(&ch), Programme { start: s, stop: t, title: String::new(), desc: String::new() })),
                        _ => None,
                    };
                }
                "title" if cur.is_some() => field = Some("title"),
                "desc" if cur.is_some() => field = Some("desc"),
                _ => {}
            },
            Ok(Event::Text(t)) => {
                if let (Some(f), Some((_, p))) = (field, cur.as_mut()) {
                    let target = if f == "title" { &mut p.title } else { &mut p.desc };
                    target.push_str(&t.into_inner());
                }
            }
            // Entities (&amp; and friends) arrive on their own, between pieces of text.
            Ok(Event::GeneralRef(r)) => {
                if let (Some(f), Some((_, p))) = (field, cur.as_mut()) {
                    let name = r.into_inner();
                    let ch = match name.as_ref() {
                        "amp" => Some('&'),
                        "lt" => Some('<'),
                        "gt" => Some('>'),
                        "quot" => Some('"'),
                        "apos" => Some('\''),
                        n => n
                            .strip_prefix("#x")
                            .and_then(|h| u32::from_str_radix(h, 16).ok())
                            .or_else(|| n.strip_prefix('#').and_then(|d| d.parse().ok()))
                            .and_then(char::from_u32),
                    };
                    if let Some(c) = ch {
                        let target = if f == "title" { &mut p.title } else { &mut p.desc };
                        target.push(c);
                    }
                }
            }
            Ok(Event::End(e)) => match e.name().as_ref() {
                "programme" => {
                    if let Some((ch, mut p)) = cur.take() {
                        p.title = p.title.trim().to_string();
                        p.desc = p.desc.trim().to_string();
                        if !p.title.is_empty() {
                            index.entry(ch).or_default().push(p);
                        }
                    }
                }
                "title" | "desc" => field = None,
                _ => {}
            },
            Ok(Event::Eof) | Err(_) => break,
            _ => {}
        }
        buf.clear();
    }
    for list in index.values_mut() {
        list.sort_by_key(|p| p.start);
    }
    index
}

fn cache_file(app: &AppHandle, url: &str) -> Option<PathBuf> {
    let dir = app.path().app_cache_dir().ok()?.join("epg");
    std::fs::create_dir_all(&dir).ok()?;
    let mut h: u64 = 0xcbf29ce484222325;
    for b in url.bytes() {
        h = (h ^ b as u64).wrapping_mul(0x100000001b3);
    }
    Some(dir.join(format!("{h:016x}.xml")))
}

async fn fetch_guide(app: &AppHandle, url: &str) -> Option<PathBuf> {
    let file = cache_file(app, url)?;
    let fresh = std::fs::metadata(&file)
        .and_then(|m| m.modified())
        .ok()
        .and_then(|t| t.elapsed().ok())
        .is_some_and(|age| age.as_secs() < MAX_AGE);
    if fresh {
        return Some(file);
    }
    let client = reqwest::Client::builder()
        .user_agent(concat!("YoRHaFM/", env!("CARGO_PKG_VERSION")))
        .timeout(Duration::from_secs(90))
        .build()
        .ok()?;
    let resp = client.get(url).send().await.ok()?;
    if !resp.status().is_success() || resp.content_length().is_some_and(|n| n > MAX_BYTES) {
        return file.exists().then_some(file);
    }
    let bytes = resp.bytes().await.ok()?;
    // Store it uncompressed (gzip or not), so reading it again is quick.
    let mut out = Vec::new();
    if bytes.starts_with(&[0x1f, 0x8b]) {
        GzDecoder::new(&bytes[..]).take(MAX_BYTES * 8).read_to_end(&mut out).ok()?;
    } else {
        out = bytes.to_vec();
    }
    std::fs::write(&file, out).ok()?;
    Some(file)
}

fn cached_index(url: &str) -> Option<Index> {
    let guides = GUIDES.lock().ok()?;
    let t = SystemTime::now().duration_since(UNIX_EPOCH).ok()?.as_secs();
    guides.iter().find(|(u, at, _)| u == url && t - at < MAX_AGE).map(|(_, _, i)| i.clone())
}

/// Which guides to try for a channel: the playlist's guides, preferring ones for the channel's country.
fn pick(urls: &[String], country: Option<&str>) -> Vec<String> {
    let mut list: Vec<String> = urls.to_vec();
    if let Some(cc) = country.map(|c| c.to_uppercase()) {
        let by_country: Vec<String> = urls.iter().filter(|u| u.rsplit('/').next().is_some_and(|f| f.to_uppercase().contains(&format!("_{cc}")))).cloned().collect();
        if !by_country.is_empty() {
            list = by_country;
        }
    }
    // Skip catch-all guides when there are country ones; try at most a few files.
    list.retain(|u| !u.to_uppercase().contains("ALL_SOURCES"));
    list.truncate(3);
    list
}

/// Programmes for a channel from now on (and the one that's on), from its playlist's guides.
#[tauri::command]
pub async fn epg_programmes(app: AppHandle, urls: Vec<String>, channel: String, country: Option<String>) -> Vec<Programme> {
    let key = normalize(&channel);
    if key.is_empty() {
        return Vec::new();
    }
    let t = now();
    for url in pick(&urls, country.as_deref()) {
        let index = match cached_index(&url) {
            Some(i) => i,
            None => {
                let Some(file) = fetch_guide(&app, &url).await else { continue };
                let Ok(f) = std::fs::File::open(&file) else { continue };
                let index = tauri::async_runtime::spawn_blocking(move || index_xmltv(BufReader::new(f))).await.unwrap_or_default();
                if let Ok(mut guides) = GUIDES.lock() {
                    let at = SystemTime::now().duration_since(UNIX_EPOCH).map(|d| d.as_secs()).unwrap_or(0);
                    guides.retain(|(u, _, _)| u != &url);
                    guides.push((url.clone(), at, index.clone()));
                    if guides.len() > KEEP_GUIDES {
                        guides.remove(0);
                    }
                }
                index
            }
        };
        if let Some(list) = index.get(&key) {
            let upcoming: Vec<Programme> = list.iter().filter(|p| p.stop > t).take(24).cloned().collect();
            if !upcoming.is_empty() {
                return upcoming;
            }
        }
    }
    Vec::new()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn times_and_ids() {
        assert_eq!(parse_time("20260101000000 +0000"), Some(1767225600));
        assert_eq!(parse_time("20260101010000 +0100"), Some(1767225600));
        assert_eq!(normalize("BBCNews.uk@SD"), "bbcnewsuk");
        assert_eq!(normalize("BBC.News.uk"), "bbcnewsuk");
    }

    #[test]
    fn reads_a_guide() {
        let t = now();
        let fmt = |s: i64| {
            // Format as XMLTV UTC time.
            let days = s.div_euclid(86400);
            let rem = s.rem_euclid(86400);
            let z = days + 719468;
            let era = z.div_euclid(146097);
            let doe = z - era * 146097;
            let yoe = (doe - doe / 1460 + doe / 36524 - doe / 146096) / 365;
            let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
            let mp = (5 * doy + 2) / 153;
            let d = doy - (153 * mp + 2) / 5 + 1;
            let m = if mp < 10 { mp + 3 } else { mp - 9 };
            let y = yoe + era * 400 + if m <= 2 { 1 } else { 0 };
            format!("{y:04}{m:02}{d:02}{:02}{:02}{:02} +0000", rem / 3600, rem % 3600 / 60, rem % 60)
        };
        let xml = format!(
            r#"<tv><programme channel="Test.Channel.gb" start="{}" stop="{}"><title lang="en">Evening News &amp; Weather</title><desc>Headlines.</desc></programme><programme channel="Test.Channel.gb" start="{}" stop="{}"><title>Late Movie</title></programme></tv>"#,
            fmt(t - 600),
            fmt(t + 1200),
            fmt(t + 1200),
            fmt(t + 7200)
        );
        let idx = index_xmltv(xml.as_bytes());
        let list = idx.get("testchannelgb").expect("channel");
        assert_eq!(list.len(), 2);
        assert_eq!(list[0].title, "Evening News & Weather");
        assert_eq!(list[0].desc, "Headlines.");
    }
}
