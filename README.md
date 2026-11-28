# YoRHa FM

A radio for coding and vibe coding. YoRHa FM streams hand-picked internet radio stations and shows what's playing in a warm, glassy interface: serif headlines, frosted panels with a soft light that follows the mouse, light and dark modes that follow your system, and an accent color taken from the cover art. It runs on macOS and Windows.

![YoRHa FM](docs/screenshot-en.png)

## Features

- **17 stations**: Code Radio (freeCodeCamp), SomaFM (Groove Salad, DEF CON Radio, Fluid, Deep Space One, Drone Zone, Vaporwaves), Nightride FM (Nightride, Chillsynth, Datawave), Nightwave Plaza, Radio Paradise (Main and Mellow), and YouTube live streams (Claude FM, Lofi Girl, Lofi Girl Synthwave, Chillhop).
- **More moods**: Coding, Classical, Hip-Hop and Noise & Nature, with new stations picked from the Radio Browser directory (HTTPS streams that pass its availability checks).
- **Countries**: live lists of the most popular working stations — **USA Radio** and **Persian Radio** (stations in Iran plus Persian-language stations abroad), from [Radio Browser](https://www.radio-browser.info). Stations you play or star are kept in your library.
- **Generated cover art** for every station without artwork, including ones you add: colours from the station, a motif from its mood.
- **Cards or list**: switch any station list between artwork cards and a compact text list (country lists default to the text list).
- **Remove any station** (built-in ones can be restored from Settings) and pick moods when adding your own.
- **YouTube streams** play through YouTube's official embedded player, shown in place of the cover art. They have their own section and a **Live Video** filter, separate from the radio stations.
- **Add your own stations**: paste any YouTube link or direct audio stream URL.
- **Menu bar (macOS) / system tray (Windows)** with play/pause, next and previous station, and the current track. Closing the window keeps the music playing; quit from the tray.
- **Focus timer (Pomodoro)**: focus and break cycles with adjustable lengths. During breaks the music can be lowered, paused or left alone; a chime and a system notification mark each transition. The countdown shows in the top bar, the mini player and the macOS menu bar.
- **Ambient sounds**: rain, ocean, fireplace, keyboard typing, café and brown noise, each with its own level, mixed over the music. See [`public/sounds/CREDITS.md`](public/sounds/CREDITS.md) for sources and licenses.
- **Discord status**: shows the track you're listening to on your Discord profile (needs the Discord app running).
- **Last.fm scrobbling**: connect your account in Settings; radio tracks are scrobbled after half the track or 4 minutes (90 seconds when the length is unknown). YouTube streams aren't scrobbled.
- **Global shortcuts** that work while the app is in the background: `⌘⌥P` / `Ctrl+Alt+P` play/pause, `⌘⌥→` / `Ctrl+Alt+→` next station, `⌘⌥←` / `Ctrl+Alt+←` previous station, `⌘⌥Y` / `Ctrl+Alt+Y` show the window.
- **Live track info**: title, artist, album, cover art, progress, listener count, up next and recently played, where the station provides them. Stations with no API fall back to the stream's own ICY metadata.
- **Mood filters, search and favorite stations.**
- **Liked tracks**, with one click to find them on Spotify, YouTube Music or Apple Music.
- **Favourites strip** beside the player controls: your favourite stations for one-click switching.
- **Mini player**: a compact, always-on-top strip (`Shift+M`) with cover, track, like, controls, focus timer and progress, without window buttons. Resizable within limits; it remembers its own position and size, and expanding puts the full window back where it was. It can fade out 5 seconds after the track changes or the pointer leaves (click-through while hidden, back on hover), with adjustable opacity in Settings.
- **Light, dark or system theme**, and **English or Persian** (full right-to-left layout), from the top bar (animated day/night and language switches) or Settings. Fonts: Inter for English, Vazirmatn for Persian; numbers use Persian digits in the Persian UI.
- **OS media controls** through the Media Session API (media keys and Now Playing).
- **In-app shortcuts**: `Space` play/pause, `←/→` previous or next station, `↑/↓` volume, `M` mute, `Shift+M` mini player.

| Dark mode | Persian UI |
|---|---|
| ![Dark](docs/screenshot-dark.png) | ![Persian](docs/screenshot-fa.png) |

![Mini player](docs/screenshot-mini.png)

## Development

Requirements: [Node.js 22+](https://nodejs.org), [Rust](https://rustup.rs) and the [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/) for your OS.

```bash
npm install
npm run tauri dev      # run the desktop app with hot reload
npm run tauri build    # build an installer for the current OS
```

`npm run dev` runs only the web UI in a browser. Playback works there, but some stations' track info needs the desktop app, because their APIs don't allow browser (CORS) requests.

## Builds

GitHub Actions builds a universal macOS `.dmg` (Apple Silicon and Intel) and Windows `.msi` and `.exe` installers on every push to `main`. Download them from the run's **Artifacts**. Pushing a tag like `v0.1.0` also creates a draft GitHub Release.

The builds are not code-signed yet:
- **macOS**: on first launch, right-click the app, choose **Open**, then **Open** again.
- **Windows**: in the SmartScreen dialog, click **More info**, then **Run anyway**.

## Last.fm setup (for builds)

The Last.fm shared secret is never committed. Add it as a repository secret named `LASTFM_API_SECRET` (GitHub → Settings → Secrets and variables → Actions); CI compiles it into the app. Builds without it simply show Last.fm as unavailable. The API key in `src-tauri/src/lastfm.rs` is public by design. For a local build, run `LASTFM_API_SECRET=… npm run tauri build`.

## Notes

- Release builds serve the interface from `http://localhost:47813` inside the app, because YouTube's embedded player doesn't work from Tauri's custom `tauri://` origin. If that port is taken on your computer, the app can't start; please open an issue.
- Only one copy of the app runs at a time; launching it again brings the existing window forward.

## Project layout

```
src/                 React + TypeScript + Tailwind CSS UI (Base UI primitives)
  stations.ts        station catalog
  metadata.ts        now-playing providers (AzuraCast, SomaFM, Radio Paradise, Plaza, ICY)
  usePlayer.ts       live-stream audio engine with auto-retry
  youtube.ts         YouTube IFrame Player wrapper
  ambient.ts         procedural ambient sounds
  usePomodoro.ts     focus timer
  components/        UI components
src-tauri/           Tauri 2 (Rust) shell
  src/icy.rs         in-stream ICY metadata reader
  src/tray.rs        menu bar / tray icon and menu
  src/shortcuts.rs   global keyboard shortcuts
  src/discord.rs     Discord Rich Presence
  src/lastfm.rs      Last.fm auth and scrobbling
```

## Credits and notice

All streams belong to their stations and are played from their public stream URLs. Please support them: [freeCodeCamp](https://www.freecodecamp.org/donate), [SomaFM](https://somafm.com/support/), [Nightride FM](https://nightride.fm), [Plaza](https://plaza.one), [Radio Paradise](https://radioparadise.com).

YoRHa FM is an independent fan-made project. It is not affiliated with or endorsed by Square Enix or any of the stations listed.

---

## فارسی

**YoRHa FM** یک رادیو برای وقت کدنویسی است. ایستگاه‌های رادیویی اینترنتی را پخش می‌کند، اطلاعات آهنگ را نشان می‌دهد و نسخه‌ی مک و ویندوز دارد.

- **اجرا در حالت توسعه:** `npm install` و بعد `npm run tauri dev`
- **دانلود نسخه‌ی آماده:** از تب **Actions** در گیت‌هاب، آخرین اجرای موفق را باز کن و فایل نصبی را از بخش **Artifacts** بگیر.
- **میانبرهای سراسری (حتی وقتی برنامه پشت پنجره‌های دیگر است):** `⌘⌥P` یا `Ctrl+Alt+P` پخش/مکث · `⌘⌥→` / `⌘⌥←` ایستگاه بعدی/قبلی · `⌘⌥Y` نمایش پنجره
- **میانبرهای داخل برنامه:** `Space` پخش یا مکث · `←/→` ایستگاه قبلی یا بعدی · `↑/↓` صدا · `M` بی‌صدا · `Shift+M` مینی‌پلیر
