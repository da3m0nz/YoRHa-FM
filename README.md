# YoRHa FM

A radio for coding and vibe coding. YoRHa FM streams hand-picked internet radio and live YouTube music, shows what's playing, and stays out of your way in the menu bar. It runs on macOS and Windows, in English and Persian.

![YoRHa FM](docs/screenshot-en.png)

## Install

Download the latest version from **[Releases](https://github.com/da3m0nz/YoRHa-FM/releases/latest)**:

- **macOS** (Apple Silicon and Intel): `YoRHa.FM_x.y.z_universal.dmg`. Open it and drag YoRHa FM to Applications.
- **Windows**: `YoRHa.FM_x.y.z_x64-setup.exe`. It installs to `C:\YoRHa Software\YoRHa FM`; uninstalling (Settings → Apps) removes the app together with its settings and data.

The app isn't code-signed yet, so the first launch needs one extra step:

- **macOS**: right-click YoRHa FM in Applications, choose **Open**, then **Open** again. If macOS says the app "is damaged", run `xattr -cr "/Applications/YoRHa FM.app"` in Terminal once.
- **Windows**: in the SmartScreen dialog, click **More info**, then **Run anyway**.

After that, YoRHa FM keeps itself up to date (Settings → Updates).

## Features

**Listening**
- **Hand-picked stations** for coding, focus, lo-fi, jazz, classical, hip-hop, synthwave, ambient and noise & nature: Code Radio (freeCodeCamp), SomaFM, Nightride FM, Nightwave Plaza, Radio Paradise and more, plus nine YouTube live streams (Claude FM, Lofi Girl's lofi, synthwave, jazz and dark ambient radios, Chillhop, Coffee Shop Radio, Relaxing Jazz Piano and Classical Piano & Fireplace).
- **Radio from anywhere**: **USA Radio** and **Persian Radio** are pinned (every country gets its flag; Iran's is the Lion and Sun), **All countries** lists every country in the [Radio Browser](https://www.radio-browser.info) directory, and search looks through tens of thousands of stations worldwide.
- **Your own stations**: paste any YouTube link or audio stream URL. Remove any station (built-in ones can be restored from Settings).
- **Stream quality**: High, Standard or Data saver, for stations that offer more than one stream.
- **Reconnects by itself** when a stream drops, the network comes back or your computer wakes from sleep.
- **Sleep timer**: stop the music after 15 minutes to 2 hours, with a gentle fade-out.

**What's playing**
- **Live track info**: title, artist, album, cover art, progress and listener count where the station provides them, or the stream's own metadata.
- **History** of every track you've heard, across stations, with one click to open it in Spotify or YouTube Music, or copy its name.
- **Liked tracks**, kept in their own list.
- **Generated cover art** for every station without artwork, with several designs per mood so neighbouring stations never look alike; each list can be shown as cards or as a compact text list.

**Yours, personally**
- **Quick search** (`⌘K` / `Ctrl+K`): find and play any station, mood or country, or run an action.
- **Lyrics** for the playing track (from [LRCLIB](https://lrclib.net)), following the music when the station reports its position. Select lines to copy them or share them.
- **Share cards**: a picture of the track, or of a few lyric lines, in the track's colours, ready to post.
- **Stats**: listening time this week, a 12-week activity grid, streaks, time of day, and your top stations and artists. Kept on your computer.
- **Your name** in greetings that change through the day, in your stats and on share cards.
- **Wellbeing reminders** to stand up and drink water, in a small popup.
- **Track popup** in the screen corner when the track changes while YoRHa FM is in the background.

**Around your desktop**
- **Menu bar (macOS) / system tray (Windows)** with playback controls and the current track. Closing the window keeps the music playing.
- **Media keys and Now Playing**: keyboard and headphone play/pause/next/previous, the macOS Control Center widget and the Windows media flyout.
- **Mini player** (`Shift+M`): a compact, always-on-top strip that can fade out when you're not using it, with adjustable opacity.
- **Open at login**, optionally straight to the menu bar / tray.
- **Shortcuts you can change** in Settings, each with a description. **Global shortcuts** work while the app is in the background: `⌘⌥P` / `Ctrl+Alt+P` play/pause, `⌘⌥→` / `Ctrl+Alt+→` next station, `⌘⌥←` / `Ctrl+Alt+←` previous station, `⌘⌥Y` / `Ctrl+Alt+Y` show the window.
- **In-app shortcuts**: `Space` play/pause, `←/→` previous or next station, `↑/↓` volume, `M` mute, `Shift+M` mini player.

**Focus**
- **Focus timer (Pomodoro)** with adjustable focus and break lengths; music can be lowered or paused during breaks.
- **Ambient sounds** mixed over the music: rain, ocean, fireplace, keyboard, café and brown noise. See [`public/sounds/CREDITS.md`](public/sounds/CREDITS.md).

**Connected**
- **Discord status** shows what you're listening to.
- **Last.fm scrobbling** for radio tracks; liked tracks are loved on Last.fm too.

**Yours**
- **Light, dark or system theme**, and **English or Persian** with a full right-to-left layout and Persian digits.
- **Backup**: export your stations, favorites, liked tracks, history and settings to a file, and restore them on another computer.
- **Automatic updates** from GitHub Releases.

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

## Builds and releases

GitHub Actions builds a universal macOS `.dmg` (Apple Silicon and Intel) and a Windows `.exe` installer on every push to `main`; download them from the run's **Artifacts**.

Versions follow [semantic versioning](https://semver.org): `1.0.1` for fixes, `1.1.0` for new features, `2.0.0` for big changes. Bump `version` in `package.json`, `src-tauri/tauri.conf.json` and `src-tauri/Cargo.toml` for every release; installed apps only offer an update when the new number is higher.

To publish a release, push a version tag:

```bash
git tag v1.0.0 && git push origin v1.0.0
# or: Actions → Build → Run workflow → tick "release"
```

CI builds both platforms and creates a **draft** GitHub Release with the installers. Review the notes and publish it.

### In-app updates

Updates are signed so the app only installs builds you made. Add the updater's private key as a repository secret named `TAURI_SIGNING_PRIVATE_KEY` (GitHub → Settings → Secrets and variables → Actions); its public key is in `src-tauri/tauri.conf.json`. With the secret set, each release also gets the update packages and a `latest.json`, and installed apps update themselves from Settings → Updates. Without it, builds still work and the app only tells people that a new version is available, linking to the Releases page.

Keep the private key safe: if it's lost, already-installed copies can't update automatically to builds signed with a new key.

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
  usePlayer.ts       live-stream audio engine: retries, reconnects, quality
  quality.ts         stream quality per station
  radioBrowser.ts    Radio Browser directory: countries and worldwide search
  updater.ts         in-app updates
  backup.ts          export / import
  youtube.ts         YouTube IFrame Player wrapper
  ambient.ts         ambient sound mixer
  usePomodoro.ts     focus timer
  components/        UI components
src-tauri/           Tauri 2 (Rust) shell
  src/icy.rs         in-stream ICY metadata reader
  src/tray.rs        menu bar / tray icon and menu
  src/shortcuts.rs   global keyboard shortcuts
  src/discord.rs     Discord Rich Presence
  src/lastfm.rs      Last.fm auth and scrobbling
  src/media.rs       macOS Now Playing and media keys
  src/startup.rs     open at login / start minimized
```

## Credits and notice

All streams belong to their stations and are played from their public stream URLs. Please support them: [freeCodeCamp](https://www.freecodecamp.org/donate), [SomaFM](https://somafm.com/support/), [Nightride FM](https://nightride.fm), [Plaza](https://plaza.one), [Radio Paradise](https://radioparadise.com).

YoRHa FM is an independent fan-made project. It is not affiliated with or endorsed by Square Enix or any of the stations listed.

---

## فارسی

**YoRHa FM** یک رادیو برای وقت کدنویسی است: ایستگاه‌های رادیویی و پخش زنده‌ی یوتیوب را پخش می‌کند، اطلاعات آهنگ را نشان می‌دهد و در منوبار کنار شما می‌ماند. نسخه‌ی مک و ویندوز دارد و رابط کاملاً فارسی است.

### نصب

آخرین نسخه را از صفحه‌ی **[Releases](https://github.com/da3m0nz/YoRHa-FM/releases/latest)** دانلود کنید:

- **مک** (اپل سیلیکون و اینتل): فایل `.dmg` را باز کنید و YoRHa FM را به Applications بکشید.
- **ویندوز**: فایل `-setup.exe` را اجرا کنید. برنامه در `C:\YoRHa Software\YoRHa FM` نصب می‌شود و با حذف آن، همه‌ی تنظیمات و داده‌هایش هم پاک می‌شوند.

چون برنامه هنوز امضای دیجیتال ندارد، اولین اجرا یک قدم اضافه دارد:

- **مک**: روی YoRHa FM در Applications راست‌کلیک کنید، **Open** و دوباره **Open** را بزنید. اگر پیام «damaged» دیدید، یک بار در Terminal بزنید: `xattr -cr "/Applications/YoRHa FM.app"`
- **ویندوز**: در پنجره‌ی SmartScreen روی **More info** و بعد **Run anyway** بزنید.

بعد از آن برنامه خودش به‌روز می‌شود (تنظیمات ← به‌روزرسانی).

### امکانات

- ایستگاه‌های منتخب برای کدنویسی، تمرکز، لوفای، جاز، کلاسیک، هیپ‌هاپ و…، به‌همراه پخش زنده‌ی یوتیوب
- رادیو آمریکا و رادیو فارسی، **همه‌ی کشورها** و جستجو در ده‌ها هزار ایستگاه دنیا
- انتخاب کیفیت پخش، وصل شدن دوباره‌ی خودکار و تایمر خواب
- تاریخچه‌ی آهنگ‌ها با باز کردن در Spotify / YouTube Music و کپی نام
- کلیدهای مدیا، Now Playing مک و منوی مدیای ویندوز
- پخش‌کننده‌ی کوچک، منوبار / System Tray و اجرا هنگام روشن شدن سیستم (حتی به‌صورت مینیمایز)
- تایمر تمرکز (پومودورو) و صداهای محیطی
- وضعیت دیسکورد و اسکراب Last.fm
- تم روشن و تیره، فارسی و انگلیسی، پشتیبان‌گیری و به‌روزرسانی خودکار

### میانبرها

- **سراسری (حتی وقتی برنامه پشت پنجره‌های دیگر است):** `⌘⌥P` یا `Ctrl+Alt+P` پخش/مکث · `⌘⌥→` / `⌘⌥←` ایستگاه بعدی/قبلی · `⌘⌥Y` نمایش پنجره
- **داخل برنامه:** `Space` پخش یا مکث · `←/→` ایستگاه قبلی یا بعدی · `↑/↓` صدا · `M` بی‌صدا · `Shift+M` پخش‌کننده‌ی کوچک

### توسعه

`npm install` و بعد `npm run tauri dev`
