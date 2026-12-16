//! Podcast feeds (RSS), downloaded and read here instead of in the page:
//! long-running shows have feeds of many MB with thousands of episodes.
//! Matches `loadFeed` in src/podcasts.ts (kept for the web build).

use flate2::read::GzDecoder;
use quick_xml::events::{BytesStart, Event};
use quick_xml::Reader;
use serde::Serialize;
use std::io::Read;
use std::time::Duration;
use tauri_plugin_http::reqwest;

#[derive(Serialize, Debug, Default)]
#[serde(rename_all = "camelCase")]
pub struct Podcast {
    pub feed_url: String,
    pub title: String,
    pub author: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub art: Option<String>,
}

#[derive(Serialize, Debug, Default, Clone)]
pub struct Episode {
    pub guid: String,
    pub title: String,
    pub url: String,
    /// Unix ms.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub date: Option<i64>,
    /// Seconds.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub duration: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub art: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub description: Option<String>,
}

#[derive(Serialize, Debug, Default)]
pub struct Feed {
    pub podcast: Podcast,
    pub episodes: Vec<Episode>,
}

const MAX_EPISODES: usize = 300;
const MAX_BYTES: usize = 80 * 1024 * 1024;

/// Days since 1970-01-01 for a civil date (Howard Hinnant's algorithm).
fn days(y: i64, m: i64, d: i64) -> i64 {
    let (yy, mm) = if m <= 2 { (y - 1, m + 9) } else { (y, m - 3) };
    let era = yy.div_euclid(400);
    let yoe = yy - era * 400;
    let doy = (153 * mm + 2) / 5 + d - 1;
    era * 146097 + yoe * 365 + yoe / 4 - yoe / 100 + doy - 719468
}

fn hms(t: &str) -> Option<i64> {
    let p: Vec<i64> = t.split(':').map(|x| x.parse().ok()).collect::<Option<_>>()?;
    match p[..] {
        [h, m] => Some(h * 3600 + m * 60),
        [h, m, s] => Some(h * 3600 + m * 60 + s),
        _ => None,
    }
}

fn zone(z: &str) -> Option<i64> {
    let named = match z.to_ascii_uppercase().as_str() {
        "GMT" | "UT" | "UTC" | "Z" => Some(0),
        "EST" => Some(-5),
        "EDT" => Some(-4),
        "CST" => Some(-6),
        "CDT" => Some(-5),
        "MST" => Some(-7),
        "MDT" => Some(-6),
        "PST" => Some(-8),
        "PDT" => Some(-7),
        _ => None,
    };
    if let Some(h) = named {
        return Some(h * 3600);
    }
    let z = z.replace(':', "");
    let sign = match z.as_bytes().first()? {
        b'+' => 1,
        b'-' => -1,
        _ => return None,
    };
    let n: i64 = z.get(1..5)?.parse().ok()?;
    Some(sign * (n / 100 * 3600 + n % 100 * 60))
}

/// A feed date, "Tue, 02 Dec 2025 10:00:00 GMT" (RFC 2822) or "2025-12-02T10:00:00Z", as Unix ms.
pub fn parse_date(s: &str) -> Option<i64> {
    let s = s.trim();
    // ISO 8601
    if s.len() >= 10 && s.as_bytes()[4] == b'-' {
        let (y, m, d) = (s[0..4].parse().ok()?, s[5..7].parse().ok()?, s[8..10].parse().ok()?);
        let rest = s.get(11..).unwrap_or("");
        let tz_at = rest.find(['Z', '+', '-']).unwrap_or(rest.len());
        let secs = if rest.is_empty() { 0 } else { hms(rest[..tz_at].split('.').next()?)? };
        let off = if tz_at < rest.len() { zone(&rest[tz_at..])? } else { 0 };
        return Some((days(y, m, d) * 86400 + secs - off) * 1000);
    }
    // RFC 2822: [Day,] DD Mon YYYY HH:MM[:SS] Zone
    let s = s.split_once(',').map_or(s, |(_, r)| r);
    let parts: Vec<&str> = s.split_whitespace().collect();
    let [d, mon, y, t, rest @ ..] = &parts[..] else { return None };
    let m = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"].iter().position(|x| mon.to_ascii_lowercase().starts_with(x))? as i64 + 1;
    let mut y: i64 = y.parse().ok()?;
    if y < 100 {
        y += if y < 50 { 2000 } else { 1900 };
    }
    let off = rest.first().and_then(|z| zone(z)).unwrap_or(0);
    Some((days(y, m, d.parse().ok()?) * 86400 + hms(t)? - off) * 1000)
}

/// "1:02:03", "62:03" or "3723" → seconds.
fn duration(s: &str) -> Option<f64> {
    let s = s.trim();
    if s.is_empty() {
        return None;
    }
    let mut total = 0.0;
    for p in s.split(':') {
        total = total * 60.0 + p.trim().parse::<f64>().ok()?;
    }
    (total > 0.0).then_some(total)
}

fn entity(name: &str) -> Option<char> {
    Some(match name {
        "amp" => '&',
        "lt" => '<',
        "gt" => '>',
        "quot" => '"',
        "apos" | "rsquo" | "lsquo" => '\'',
        "nbsp" => ' ',
        "ldquo" | "rdquo" => '"',
        "hellip" => '…',
        "mdash" => '—',
        "ndash" => '–',
        n => return n.strip_prefix("#x").or_else(|| n.strip_prefix("#X")).and_then(|h| u32::from_str_radix(h, 16).ok()).or_else(|| n.strip_prefix('#').and_then(|d| d.parse().ok())).and_then(char::from_u32),
    })
}

/// Description HTML → plain text: tags out, entities read, spaces evened.
pub fn plain(html: &str) -> String {
    let mut out = String::with_capacity(html.len().min(4096));
    let mut chars = html.chars().peekable();
    while let Some(c) = chars.next() {
        match c {
            '<' => {
                // Skip to the end of the tag (a lone "<" that isn't a tag stays).
                let rest: String = chars.clone().take(1).collect();
                if rest.chars().next().is_some_and(|n| n.is_ascii_alphabetic() || n == '/' || n == '!') {
                    // Like the page's textContent: tags add nothing.
                    for n in chars.by_ref() {
                        if n == '>' {
                            break;
                        }
                    }
                } else {
                    out.push(c);
                }
            }
            '&' => {
                let name: String = chars.clone().take_while(|n| *n != ';' && !n.is_whitespace()).take(10).collect();
                match (chars.clone().nth(name.chars().count()), entity(&name)) {
                    (Some(';'), Some(ch)) => {
                        for _ in 0..=name.chars().count() {
                            chars.next();
                        }
                        out.push(ch);
                    }
                    _ => out.push('&'),
                }
            }
            c => out.push(c),
        }
        if out.len() > 4000 {
            break;
        }
    }
    out.split_whitespace().collect::<Vec<_>>().join(" ")
}

fn attr(e: &BytesStart, key: &str) -> Option<String> {
    e.attributes().flatten().find(|a| a.key.as_ref() == key).map(|a| quick_xml::escape::unescape(&a.value).map(|v| v.into_owned()).unwrap_or_else(|_| a.value.to_string()))
}

#[derive(Default)]
struct Item {
    guid: String,
    title: String,
    url: Option<String>,
    date: String,
    duration: String,
    art: Option<String>,
    description: String,
    summary: String,
}

/// Read an RSS podcast feed: the show and its episodes, newest first.
pub fn parse_feed(xml: &str, feed_url: &str) -> Result<Feed, String> {
    let mut r = Reader::from_str(xml);
    r.config_mut().trim_text(false);
    let mut path: Vec<String> = Vec::new();
    let mut podcast = Podcast { feed_url: feed_url.to_string(), ..Default::default() };
    let (mut image_url, mut editor) = (String::new(), String::new());
    let mut item: Option<Item> = None;
    let mut items: Vec<Item> = Vec::new();
    let mut found_channel = false;
    // Which text we're collecting: the element's name and whether it's on the show or an episode.
    let target = |path: &[String]| -> Option<(bool, String)> {
        let n = path.len();
        if n >= 3 && path[n - 2] == "item" && path[n - 3] == "channel" {
            return Some((true, path[n - 1].clone()));
        }
        if n >= 2 && path[n - 2] == "channel" {
            return Some((false, path[n - 1].clone()));
        }
        if n >= 3 && path[n - 1] == "url" && path[n - 2] == "image" && path[n - 3] == "channel" {
            return Some((false, "image/url".into()));
        }
        None
    };
    let push_text = |path: &[String], item: &mut Option<Item>, podcast: &mut Podcast, image_url: &mut String, editor: &mut String, text: &str| {
        let Some((in_item, name)) = target(path) else { return };
        if in_item {
            let Some(it) = item.as_mut() else { return };
            match name.as_str() {
                "guid" => it.guid.push_str(text),
                "title" => it.title.push_str(text),
                "pubDate" => it.date.push_str(text),
                "itunes:duration" => it.duration.push_str(text),
                "description" => it.description.push_str(text),
                "itunes:summary" => it.summary.push_str(text),
                _ => {}
            }
        } else {
            match name.as_str() {
                "title" => podcast.title.push_str(text),
                "itunes:author" => podcast.author.push_str(text),
                "managingEditor" => editor.push_str(text),
                "image/url" => image_url.push_str(text),
                _ => {}
            }
        }
    };
    loop {
        let ev = r.read_event().map_err(|e| e.to_string())?;
        match ev {
            Event::Start(ref e) | Event::Empty(ref e) => {
                let name = e.name().as_ref().to_string();
                let empty = matches!(ev, Event::Empty(_));
                let n = path.len();
                let in_channel = n >= 1 && path[n - 1] == "channel";
                let in_item = n >= 2 && path[n - 1] == "item" && path[n - 2] == "channel";
                if name == "channel" {
                    found_channel = true;
                }
                if in_channel && name == "item" {
                    item = Some(Item::default());
                }
                if in_channel && name == "itunes:image" && podcast.art.is_none() {
                    podcast.art = attr(e, "href").filter(|h| !h.is_empty());
                }
                if in_item {
                    if let Some(it) = item.as_mut() {
                        if name == "enclosure" && it.url.is_none() {
                            it.url = attr(e, "url").filter(|u| !u.is_empty());
                        }
                        if name == "itunes:image" && it.art.is_none() {
                            it.art = attr(e, "href").filter(|h| !h.is_empty());
                        }
                    }
                }
                if !empty {
                    path.push(name);
                }
            }
            Event::End(_) => {
                if let Some(name) = path.pop() {
                    if name == "item" && path.last().is_some_and(|p| p == "channel") {
                        if let Some(it) = item.take() {
                            items.push(it);
                        }
                    }
                }
            }
            Event::Text(t) => {
                let s = t.into_inner().into_owned();
                push_text(&path, &mut item, &mut podcast, &mut image_url, &mut editor, &s);
            }
            Event::CData(t) => {
                let s = t.into_inner().into_owned();
                push_text(&path, &mut item, &mut podcast, &mut image_url, &mut editor, &s);
            }
            Event::GeneralRef(g) => {
                let name = g.into_inner().into_owned();
                if let Some(c) = entity(&name) {
                    push_text(&path, &mut item, &mut podcast, &mut image_url, &mut editor, &c.to_string());
                }
            }
            Event::Eof => break,
            _ => {}
        }
    }
    if !found_channel {
        return Err("not a podcast feed".into());
    }
    podcast.title = podcast.title.trim().to_string();
    podcast.author = if podcast.author.trim().is_empty() { editor.trim().to_string() } else { podcast.author.trim().to_string() };
    if podcast.art.is_none() && !image_url.trim().is_empty() {
        podcast.art = Some(image_url.trim().to_string());
    }
    let mut episodes: Vec<Episode> = items
        .into_iter()
        .take(MAX_EPISODES)
        .filter_map(|it| {
            let url = it.url?;
            let desc = if it.description.trim().is_empty() { &it.summary } else { &it.description };
            let description: String = plain(desc.trim()).chars().take(400).collect();
            Some(Episode {
                guid: if it.guid.trim().is_empty() { url.clone() } else { it.guid.trim().to_string() },
                title: it.title.trim().to_string(),
                url,
                date: parse_date(&it.date),
                duration: duration(&it.duration),
                art: it.art,
                description: Some(description),
            })
        })
        .collect();
    episodes.sort_by_key(|e| std::cmp::Reverse(e.date.unwrap_or(0)));
    Ok(Feed { podcast, episodes })
}

/// A show's details and episodes, from its feed.
#[tauri::command]
pub async fn podcast_feed(url: String) -> Result<Feed, String> {
    let client = reqwest::Client::builder()
        .user_agent(concat!("YoRHaFM/", env!("CARGO_PKG_VERSION")))
        .timeout(Duration::from_secs(45))
        .build()
        .map_err(|e| e.to_string())?;
    let resp = client.get(&url).send().await.map_err(|e| e.to_string())?;
    if !resp.status().is_success() {
        return Err(format!("HTTP {}", resp.status().as_u16()));
    }
    let bytes = resp.bytes().await.map_err(|e| e.to_string())?;
    if bytes.len() > MAX_BYTES {
        return Err("feed is too large".into());
    }
    let mut raw = Vec::new();
    if bytes.starts_with(&[0x1f, 0x8b]) {
        GzDecoder::new(&bytes[..]).take(MAX_BYTES as u64).read_to_end(&mut raw).map_err(|e| e.to_string())?;
    } else {
        raw = bytes.to_vec();
    }
    tauri::async_runtime::spawn_blocking(move || parse_feed(&String::from_utf8_lossy(&raw), &url)).await.map_err(|e| e.to_string())?
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Reads $FEED and writes the result as JSON to $OUT, with the time taken (run with --ignored).
    #[test]
    #[ignore]
    fn dump() {
        let xml = std::fs::read_to_string(std::env::var("FEED").unwrap()).unwrap();
        let t = std::time::Instant::now();
        let f = parse_feed(&xml, "https://feed.example/rss").unwrap();
        eprintln!("parse_feed: {:?}", t.elapsed());
        std::fs::write(std::env::var("OUT").unwrap(), serde_json::to_string(&f).unwrap()).unwrap();
    }

    #[test]
    fn dates() {
        assert_eq!(parse_date("Tue, 02 Dec 2025 10:00:00 GMT"), Some(1764669600000));
        assert_eq!(parse_date("Tue, 02 Dec 2025 05:00:00 -0500"), Some(1764669600000));
        assert_eq!(parse_date("2 Dec 2025 02:00:00 PST"), Some(1764669600000));
        assert_eq!(parse_date("2025-12-02T10:00:00Z"), Some(1764669600000));
        assert_eq!(parse_date("2025-12-02T11:00:00+01:00"), Some(1764669600000));
        assert_eq!(parse_date("nonsense"), None);
    }

    #[test]
    fn text() {
        assert_eq!(plain("<p>Hello &amp; <b>welcome</b>&nbsp;to   the&#8217;show</p>"), "Hello & welcome to the’show");
        assert_eq!(plain("a < b"), "a < b");
        assert_eq!(duration("1:02:03"), Some(3723.0));
        assert_eq!(duration("62:03"), Some(3723.0));
        assert_eq!(duration("3723"), Some(3723.0));
        assert_eq!(duration("0"), None);
    }

    #[test]
    fn reads_a_feed() {
        let xml = r#"<?xml version="1.0"?><rss xmlns:itunes="http://www.itunes.com/dtds/podcast-1.0.dtd"><channel>
<title>Code &amp; Coffee</title><itunes:author>YoRHa Demo</itunes:author><itunes:image href="https://img.example/show.jpg"/>
<image><url>https://img.example/other.jpg</url><title>ignored</title></image>
<item><title>Episode 1</title><guid>ep-1</guid><pubDate>Mon, 01 Dec 2025 10:00:00 GMT</pubDate><enclosure url="https://cdn.example/1.mp3" type="audio/mpeg"/><itunes:duration>12:00</itunes:duration>
<description><![CDATA[<p>First <i>one</i>.</p>]]></description></item>
<item><title>Episode 2</title><pubDate>Tue, 02 Dec 2025 10:00:00 GMT</pubDate><enclosure url="https://cdn.example/2.mp3"/><itunes:image href="https://img.example/2.jpg"/><itunes:summary>Second.</itunes:summary></item>
<item><title>No audio</title></item>
</channel></rss>"#;
        let f = parse_feed(xml, "https://feed.example/rss").unwrap();
        assert_eq!(f.podcast.title, "Code & Coffee");
        assert_eq!(f.podcast.author, "YoRHa Demo");
        assert_eq!(f.podcast.art.as_deref(), Some("https://img.example/show.jpg"));
        assert_eq!(f.episodes.len(), 2);
        assert_eq!(f.episodes[0].title, "Episode 2");
        assert_eq!(f.episodes[0].guid, "https://cdn.example/2.mp3");
        assert_eq!(f.episodes[0].art.as_deref(), Some("https://img.example/2.jpg"));
        assert_eq!(f.episodes[0].description.as_deref(), Some("Second."));
        assert_eq!(f.episodes[1].guid, "ep-1");
        assert_eq!(f.episodes[1].duration, Some(720.0));
        assert_eq!(f.episodes[1].description.as_deref(), Some("First one."));
    }
}
