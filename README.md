<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/brand/banner-dark.svg">
    <img src=".github/brand/banner-light.svg" alt="YoRHa FM · Internet radio, live TV and podcasts" width="100%">
  </picture>
</p>

<p align="center">
  <a href="https://github.com/da3m0nz/YoRHa-FM/releases/latest"><img src=".github/brand/badge-download.svg" alt="Download the latest release" height="24"></a>
  <img src=".github/brand/badge-platforms.svg" alt="Platforms" height="24">
  <a href="https://github.com/da3m0nz"><img src=".github/brand/badge-yorha.svg" alt="Made by YoRHa Software" height="24"></a>
</p>

<p align="center">
  <a href="#screenshots"><b>Screenshots</b></a> &nbsp;·&nbsp;
  <a href="#download"><b>Download</b></a> &nbsp;·&nbsp;
  <a href="#features"><b>Features</b></a> &nbsp;·&nbsp;
  <a href="#build-from-source"><b>Build from source</b></a> &nbsp;·&nbsp;
  <a href="#contributors"><b>Contributors</b></a> &nbsp;·&nbsp;
  <a href="#فارسی"><b>فارسی</b></a>
</p>

**YoRHa FM** plays internet radio, podcasts and live video on Windows, macOS and Linux. Choose a station by mood, search by country or bring your own stream. The mini player keeps playback controls close while you work.

## Screenshots

<p align="center"><img src="docs/screenshots/stations.webp" alt="English station library with mood filters and live channels" width="920"></p>

The station library in English. Open the [Persian library in dark mode](docs/screenshots/persian.webp) or see the [compact player](docs/screenshots/mini.webp). These views come from the web interface on `main`.

## Download

| Platform | File | Installs to |
|---|---|---|
| Windows 10 and 11 (64-bit) | [`YoRHa-FM-Windows-Setup.exe`](https://github.com/da3m0nz/YoRHa-FM/releases/latest/download/YoRHa-FM-Windows-Setup.exe) | `C:\Program Files\YoRHa Software\YoRHa FM` |
| macOS (Apple Silicon and Intel) | [`YoRHa-FM-macOS.pkg`](https://github.com/da3m0nz/YoRHa-FM/releases/latest/download/YoRHa-FM-macOS.pkg) | `/Applications/YoRHa Software/YoRHa FM.app` |
| Ubuntu, Debian and derivatives (64-bit) | [`YoRHa-FM-Linux-amd64.deb`](https://github.com/da3m0nz/YoRHa-FM/releases/latest/download/YoRHa-FM-Linux-amd64.deb) | `/opt/yorha-software/yorha-fm` |
| Any Linux (64-bit) | [`YoRHa-FM-Linux-x86_64.AppImage`](https://github.com/da3m0nz/YoRHa-FM/releases/latest/download/YoRHa-FM-Linux-x86_64.AppImage) | Runs without installing |

On Windows, the installer asks for administrator rights and installs YoRHa FM for every user of the computer. To remove it, use **Settings → Remove YoRHa FM** in the app, or Settings → Apps on Windows: the uninstaller asks whether to delete your settings and data too (they are kept unless you choose). Updating closes an open copy and keeps your settings. After the first install, YoRHa FM updates itself on Windows and macOS (Settings → Updates); on Linux it tells you when a new version is out.

All versions are on the [Releases](https://github.com/da3m0nz/YoRHa-FM/releases) page, each with a `SHA256SUMS.txt` file.

## Installation notice

YoRHa Software apps are free and open source. We don't buy code-signing certificates, so your operating system shows a warning the first time you run an installer. This is expected: every release is built by GitHub Actions straight from this repository.

### Windows
1. Run `YoRHa-FM-Windows-Setup.exe`.
2. If **"Windows protected your PC"** appears, click **More info**.
3. Click **Run anyway**.
4. When Windows asks **"Do you want to allow this app to make changes to your device?"**, click **Yes**. The installer needs administrator rights to put the app in `C:\Program Files\YoRHa Software`.

### macOS
1. Open `YoRHa-FM-macOS.pkg`.
2. If macOS says the installer **"cannot be opened"**, click **Done**.
3. Open **System Settings → Privacy & Security**.
4. Scroll down and click **Open Anyway** next to the installer's name.
5. Confirm with your password and continue the installation.

### Linux
No warning is shown. Install the `.deb` with `sudo apt install ./YoRHa-FM-Linux-amd64.deb`, or make the AppImage executable and run it:
`chmod +x YoRHa-FM-Linux-x86_64.AppImage`

### Verify your download (optional)
Each release includes a `SHA256SUMS.txt` file. Compare it with:
- **Windows (PowerShell):** `Get-FileHash .\YoRHa-FM-Windows-Setup.exe`
- **macOS / Linux:** `shasum -a 256 -c SHA256SUMS.txt --ignore-missing`

## Features

- **Find a station.** Press `Ctrl+K` or `⌘K` and type a station name or mood. Use **Add Station** for a stream URL.
- **Set up a focus session.** Choose a timer and mix rain or café sounds into the station. Press `Shift+M` to switch to the mini player.
- **Find a song again.** Look through your listening history and save tracks you want to hear later.
- **Watch or listen on demand.** Browse live TV by country, import an M3U playlist or open Podcasts to choose an episode.

<details>
<summary>Stations, podcasts, video and playback</summary>

- **Hand-picked stations in 22 moods**: coding, focus, lo-fi, jazz, classical, instrumental, medieval, hip-hop, synthwave, ambient, noise & nature, electronic, game music, post-rock, soul & funk, rock & metal, world, Persian, **Fallout** (1930s–60s American radio), **Interstellar** (space ambient) and **Scenes** (immersive places like a blizzard or neon rain). From Code Radio (freeCodeCamp), SomaFM, Nightride FM, Nightwave Plaza, Radio Paradise and more, plus YouTube live streams such as Claude FM, Lofi Girl and Chillhop.
- **Radio from anywhere**: **USA Radio** and **Persian Radio** are pinned (every country gets its flag; Iran's is the Lion and Sun), **All countries** lists every country in the [Radio Browser](https://www.radio-browser.info) directory, and search looks through tens of thousands of stations worldwide.
- **Live TV**: thousands of free TV channels from the public [Free-TV](https://github.com/Free-TV/IPTV) and [iptv-org](https://github.com/iptv-org/iptv) playlists, with the channel list beside a large player and today's guide, each playlist's own categories, a country filter, search, favorite and recent channels. Add your own M3U playlist from a link or a file. Live video and TV have a theater mode with an ambient glow, and full screen.
- **Podcasts**: popular English and Persian shows to start with, search, follow, and Continue Listening where you left off, with skips and playback speed. Download episodes to listen offline.
- **Record the radio**: save a station from the moment you press record to Music › YoRHa FM, as the station's own sound (personal use).
- **Sound**: equalizer presets or your own bands, even volume between stations, smooth fades and a visualizer (radio).
- **Alarm and schedules**: wake up to a station that starts quietly, or start and stop the music at set times.
- **For You and your recap**: picks for the time of day, and a shareable card of your week or year.
- **Play on other devices**: Chromecast, and AirPlay on macOS. **Spotify**: liked tracks go to your Liked Songs.
- **TV extras**: program guide (now and next), channel check, and a 16:9 mini player for a corner of the screen.
- **Your own stations**: paste any YouTube link or audio stream URL. Remove any station (built-in ones can be restored from Settings).
- **Stream quality**: High, Standard or Data saver, for stations that offer more than one stream.
- **Reconnects by itself** when a stream drops, the network comes back or your computer wakes from sleep.
- **Sleep timer**: stop the music after 15 minutes to 2 hours, with a gentle fade-out.

</details>

<details>
<summary>Track history, lyrics and search</summary>

- **Live track info**: title, artist, album, cover art, progress and listener count where the station provides them, or the stream's own metadata.
- **History** of every track you've heard, across stations, with one click to open it in Spotify or YouTube Music, or copy its name.
- **Liked tracks**, kept in their own list.
- **Generated cover art** for every station without artwork, with several designs per mood so neighbouring stations never look alike; each list can be shown as cards or as a compact text list.

</details>

<details>
<summary>Listening stats and reminders</summary>

- **Quick search** (`⌘K` / `Ctrl+K`): find and play any station, mood or country, or run an action.
- **Lyrics** for the playing track (from [LRCLIB](https://lrclib.net)), following the music when the station reports its position. Select lines to copy them or share them.
- **Share cards**: a picture of the track, or of a few lyric lines, in the track's colours, ready to post.
- **Stats**: listening time this week, a 12-week activity grid, streaks, time of day, and your top stations and artists. Kept on your computer.
- **Your name** in greetings that change through the day, in your stats and on share cards.
- **Wellbeing reminders** to stand up and drink water, in a small popup.
- **Track popup** in the screen corner when the track changes while YoRHa FM is in the background.

</details>

<details>
<summary>Desktop controls and shortcuts</summary>

- **Menu bar (macOS) / system tray (Windows, Linux)** with playback controls and the current track. Closing the window keeps the music playing.
- **Media keys and Now Playing**: keyboard and headphone play/pause/next/previous, the macOS Control Center widget and the Windows media flyout.
- **Mini player** (`Shift+M`): a compact, always-on-top strip that can fade out when you're not using it, with adjustable opacity.
- **Open at login**, optionally straight to the menu bar / tray.
- **Shortcuts you can change** in Settings, each with a description. **Global shortcuts** work while the app is in the background: `⌘⌥P` / `Ctrl+Alt+P` play/pause, `⌘⌥→` / `Ctrl+Alt+→` next station, `⌘⌥←` / `Ctrl+Alt+←` previous station, `⌘⌥Y` / `Ctrl+Alt+Y` show the window.
- **In-app shortcuts**: `Space` play/pause, `←/→` previous or next station, `↑/↓` volume, `M` mute, `Shift+M` mini player.

</details>

<details>
<summary>Focus timer and ambient sounds</summary>

- **Focus timer (Pomodoro)** with adjustable focus and break lengths; music can be lowered or paused during breaks.
- **Ambient sounds** mixed over the music: rain, ocean, fireplace, keyboard, café and brown noise. See [`public/sounds/CREDITS.md`](public/sounds/CREDITS.md).

</details>

<details>
<summary>Discord and Last.fm</summary>

- **Discord status** shows what you're listening to.

**Inside Yorify**
- **Also a Yorify plugin**: if you use [Yorify](https://github.com/da3m0nz/Yorify), the music player from YoRHa Software, you can run YoRHa FM inside it without installing this app. In Yorify, open Settings → Plugins → Install. Each release includes `YoRHa-FM-Plugin.zip` for this, signed with the same key as the app's updates. Yorify checks that signature before installing.
- **Last.fm scrobbling** for radio tracks; liked tracks are loved on Last.fm too.

</details>

<details>
<summary>Appearance, backups and updates</summary>

- **Light, dark or system theme**, and **English or Persian** with a full right-to-left layout and Persian digits.
- **Backup**: export your stations, favorites, liked tracks, history and settings to a file, and restore them on another computer.
- **Automatic updates** from GitHub Releases.

</details>

## Build from source

Requirements: [Node.js 22+](https://nodejs.org), [Rust](https://rustup.rs) and the [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/) for your OS.

```bash
npm ci
npm run tauri dev      # run the desktop app with hot reload
npm run tauri build    # build an installer for the current OS
```

`npm run dev` runs only the web UI in a browser. Playback works there, but some stations' track info needs the desktop app, because their APIs don't allow browser (CORS) requests.

## Builds and releases

On every push to `main`, GitHub Actions builds all installers, installs and uninstalls each one on a clean Windows, macOS and Linux machine, and keeps the files as the run's **Artifacts**. The installers share one layout with every YoRHa Software app:

| | Windows | macOS | Linux |
|---|---|---|---|
| Installer | NSIS (`src-tauri/windows/installer.nsi`) | Installer package (`scripts/macos-pkg.sh`) | `.deb` (`scripts/linux-deb.sh`) and AppImage |
| Location | `C:\Program Files\YoRHa Software\YoRHa FM` (for every user; asks for administrator rights) | `/Applications/YoRHa Software/` | `/opt/yorha-software/yorha-fm` |
| Menu | Start → YoRHa Software | Launchpad | Applications → Audio |

Versions follow [semantic versioning](https://semver.org): `1.0.1` for fixes, `1.1.0` for new features, `2.0.0` for big changes. Bump `version` in `package.json`, `src-tauri/tauri.conf.json` and `src-tauri/Cargo.toml` for every release; installed apps only offer an update when the new number is higher.

To publish a release, push a version tag:

```bash
git tag v1.3.0 && git push origin v1.3.0
# or: Actions → Build → Run workflow → tick "release"
```

CI builds every platform and creates a **draft** GitHub Release with the installers, `SHA256SUMS.txt`, the update manifest and the notes from `docs/releases/<tag>.md` (one file per version; editing a published version's file updates its release page). Review it and publish it.

### In-app updates

Updates are signed so the app only installs builds you made. Add the updater's private key as a repository secret named `TAURI_SIGNING_PRIVATE_KEY` (GitHub → Settings → Secrets and variables → Actions); its public key is in `src-tauri/tauri.conf.json`. With the secret set, each release also gets the update packages and a `latest.json`, and installed apps on Windows and macOS update themselves from Settings → Updates. Without it, builds still work and the app only tells people that a new version is available, linking to the Releases page.

Keep the private key safe: if it's lost, already-installed copies can't update automatically to builds signed with a new key.

## Last.fm setup (for builds)

The Last.fm shared secret is never committed. Add it as a repository secret named `LASTFM_API_SECRET` (GitHub → Settings → Secrets and variables → Actions); CI compiles it into the app. Builds without it simply show Last.fm as unavailable. The API key in `src-tauri/src/lastfm.rs` is public by design. For a local build, run `LASTFM_API_SECRET=… npm run tauri build`.


## Spotify setup (for builds)

Saving liked tracks to Spotify needs a Spotify app's Client ID at build time (there's no secret: sign-in uses PKCE). Create an app in the Spotify Developer Dashboard, add the redirect URI `http://127.0.0.1:43117/callback`, and save the Client ID as the `SPOTIFY_CLIENT_ID` repository secret. Builds without it show Spotify as unavailable. While the Spotify app is in development mode, only the accounts added to it in the dashboard can connect.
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

## Contributors

<table>
  <tr>
    <td align="center" width="140">
      <a href="https://github.com/da3m0nz"><img src="https://github.com/da3m0nz.png?size=160" width="72" alt=""><br><b>Da3m0nZ</b></a><br>
      <sub>Design · Product</sub>
    </td>
    <td align="center" width="140">
      <a href="https://github.com/claude"><img src="https://github.com/claude.png?size=160" width="72" alt=""><br><b>Claude</b></a><br>
      <sub>Engineering</sub>
    </td>
  </tr>
</table>

Ideas, bug reports and pull requests are welcome. See [CONTRIBUTING.md](.github/CONTRIBUTING.md).

## License

© 2026 YoRHa Software. YoRHa FM's code is released under the [GNU General Public License, version 3](LICENSE) or (at your option) any later version.

The Doran display font (`public/fonts`, from [Fontiran](https://fontiran.com)) is a commercial font included with the publisher's permission and isn't covered by the GPL; using it in other projects needs a license from Fontiran. Sounds, flags and icons keep their own licenses: see [`public/sounds/CREDITS.md`](public/sounds/CREDITS.md), [`src/assets/flags/CREDITS.md`](src/assets/flags/CREDITS.md) and [`src/assets/icons/CREDITS.md`](src/assets/icons/CREDITS.md) (Tabler Icons, MIT; Simple Icons, CC0).

## Credits and notice

All streams belong to their stations and are played from their public stream URLs. Please support them: [freeCodeCamp](https://www.freecodecamp.org/donate), [SomaFM](https://somafm.com/support/), [Nightride FM](https://nightride.fm), [Plaza](https://plaza.one), [Radio Paradise](https://radioparadise.com).

TV channels come from public playlists and belong to their broadcasters; YoRHa FM only plays their public stream links. Live TV playback uses [hls.js](https://github.com/video-dev/hls.js) (Apache 2.0).

YoRHa FM is an independent fan-made project. It is not affiliated with or endorsed by Square Enix or any of the stations listed.

---

## ‏فارسی

‏**YoRHa FM** برای شنیدن رادیو و پادکست و تماشای تلویزیون زنده در ویندوز، مک و لینوکس است. از بخش کشورها ایستگاه‌های ایران را پیدا کنید یا نشانی پخش دلخواهتان را اضافه کنید. با `Shift+M` پخش‌کنندهٔ کوچک را باز کنید.

‏[نمای فارسی برنامه](docs/screenshots/persian.webp) · [پخش‌کنندهٔ کوچک](docs/screenshots/mini.webp)

### ‏دریافت

| ‏سیستم | ‏فایل | ‏محل نصب |
|---|---|---|
| ویندوز ۱۰ و ۱۱ | [YoRHa-FM-Windows-Setup.exe](https://github.com/da3m0nz/YoRHa-FM/releases/latest/download/YoRHa-FM-Windows-Setup.exe) | `C:\Program Files\YoRHa Software\YoRHa FM` |
| مک (اپل سیلیکون و اینتل) | [YoRHa-FM-macOS.pkg](https://github.com/da3m0nz/YoRHa-FM/releases/latest/download/YoRHa-FM-macOS.pkg) | `/Applications/YoRHa Software` |
| اوبونتو و دبیان | [YoRHa-FM-Linux-amd64.deb](https://github.com/da3m0nz/YoRHa-FM/releases/latest/download/YoRHa-FM-Linux-amd64.deb) | `/opt/yorha-software/yorha-fm` |
| هر لینوکسی | [YoRHa-FM-Linux-x86_64.AppImage](https://github.com/da3m0nz/YoRHa-FM/releases/latest/download/YoRHa-FM-Linux-x86_64.AppImage) | بدون نصب اجرا می‌شود |

‏همهٔ برنامه‌های YoRHa Software در پوشهٔ **YoRHa Software** نصب می‌شوند. در ویندوز، فایل نصب دسترسی مدیر (Administrator) می‌گیرد و برنامه را برای همهٔ کاربران نصب می‌کند. برای حذف، از **تنظیمات ← حذف YoRHa FM** در خود برنامه یا Settings ← Apps ویندوز استفاده کنید؛ حذف‌کننده می‌پرسد تنظیمات و داده‌ها هم پاک شوند یا نه (پیش‌فرض: می‌مانند). به‌روزرسانی، برنامهٔ باز را می‌بندد و تنظیمات را نگه می‌دارد. برنامه در ویندوز و مک خودش به‌روز می‌شود (تنظیمات ← به‌روزرسانی).

### ‏نکتهٔ نصب

‏برنامه‌های YoRHa Software رایگان و متن‌باز هستند. ما گواهی پولی امضای دیجیتال نمی‌خریم؛ برای همین بار اولی که فایل نصب را اجرا می‌کنید، سیستم‌عامل هشدار می‌دهد. این طبیعی است: همهٔ نسخه‌ها را GitHub Actions مستقیماً از همین مخزن می‌سازد.

- ‏**ویندوز:** اگر پیام «Windows protected your PC» آمد، روی **More info** و بعد **Run anyway** بزنید. وقتی ویندوز برای دسترسی مدیر سؤال کرد، **Yes** را بزنید.
- ‏**مک:** اگر پیام داد که فایل نصب «cannot be opened»، روی **Done** بزنید. به **System Settings ← Privacy & Security** بروید، پایین صفحه کنار نام فایل روی **Open Anyway** بزنید و با رمز عبور تأیید کنید.
- ‏**لینوکس:** هشداری نمی‌بینید.

‏برای اطمینان از سالم بودن فایل، آن را با `SHA256SUMS.txt` همان نسخه مقایسه کنید.

### ‏امکانات

- ‏ایستگاه‌های منتخب در ۲۲ حال‌وهوا: کدنویسی، تمرکز، لوفای، جاز، کلاسیک، الکترونیک، موسیقی بازی، پست‌راک، سول و فانک، راک و متال، موسیقی ملل، ایرانی، **فال‌آوت** (رادیوی آمریکا در دهه‌های ۳۰ تا ۶۰)، **میان‌ستاره‌ای** (امبینت فضایی)، **فضاسازی** (مکان‌هایی مثل کولاک یا باران نئونی) و…، به‌همراه پخش زندهٔ یوتیوب
- ‏رادیو آمریکا و رادیو فارسی، **همهٔ کشورها** و جست‌وجو در ده‌ها هزار ایستگاه دنیا
- ‏انتخاب کیفیت پخش، وصل شدن دوبارهٔ خودکار و تایمر خواب
- ‏تلویزیون زنده: هزاران کانال رایگان از لیست‌های عمومی Free-TV و iptv-org، با لیست کانال‌ها کنار تصویر بزرگ و برنامه‌های امروز، دسته‌بندی خود هر لیست، فیلتر کشور، جست‌وجو، کانال‌های محبوب و اخیر و امکان افزودن لیست M3U خودت؛ با حالت سینما (نور امبیانت) و تمام‌صفحه
- ‏پادکست: برنامه‌های محبوب فارسی و انگلیسی برای شروع، جستجو، دنبال کردن و ادامه از همان‌جایی که ماندی، با پرش و سرعت پخش؛ و دانلود قسمت‌ها برای گوش دادن بدون اینترنت
- ‏ضبط رادیو: ذخیرهٔ ایستگاه از لحظه‌ای که دکمهٔ ضبط را می‌زنی در پوشهٔ Music › YoRHa FM، با همان صدای خود ایستگاه (برای استفادهٔ شخصی)
- ‏صدا: اکولایزر، صدای هم‌اندازه بین ایستگاه‌ها، محوشدن نرم و ویژوالایزر (رادیو)
- ‏زنگ هشدار و برنامه‌ی زمانی: بیدار شدن با یک ایستگاه که آرام شروع می‌شود، یا پخش و توقف در ساعت‌های مشخص
- ‏برای تو و خلاصه‌ی تو: پیشنهاد برای همین ساعت روز و کارت هفته یا سال برای اشتراک‌گذاری
- ‏پخش روی دستگاه‌های دیگر: Chromecast و AirPlay در مک؛ Spotify: آهنگ‌های پسندیده در Liked Songs
- ‏امکانات تلویزیون: جدول پخش (الان و بعدی)، بررسی کانال‌ها و مینی‌پلیر ۱۶:۹ برای گوشه‌ی صفحه
- ‏تاریخچهٔ آهنگ‌ها با باز کردن در Spotify / YouTube Music و کپی نام
- ‏کلیدهای مدیا، Now Playing مک و منوی مدیای ویندوز
- ‏پخش‌کنندهٔ کوچک، منوبار / System Tray و اجرا هنگام روشن شدن سیستم (حتی به‌صورت مینیمایز)
- ‏تایمر تمرکز (پومودورو) و صداهای محیطی
- ‏وضعیت دیسکورد و اسکراب Last.fm
- ‏افزونهٔ Yorify: اگر از Yorify (پخش‌کنندهٔ موسیقی YoRHa Software) استفاده می‌کنی، YoRHa FM را بدون نصب این برنامه داخل همان اجرا کن: در Yorify از Settings ← Plugins ← Install
- ‏تم روشن و تیره، فارسی و انگلیسی، پشتیبان‌گیری و به‌روزرسانی خودکار

### ‏میانبرها

- ‏**سراسری (حتی وقتی برنامه پشت پنجره‌های دیگر است):** `⌘⌥P` یا `Ctrl+Alt+P` پخش/مکث · `⌘⌥→` / `⌘⌥←` ایستگاه بعدی/قبلی · `⌘⌥Y` نمایش پنجره
- ‏**داخل برنامه:** `Space` پخش یا مکث · `←/→` ایستگاه قبلی یا بعدی · `↑/↓` صدا · `M` بی‌صدا · `Shift+M` پخش‌کنندهٔ کوچک

### ‏ساخت از سورس

`npm install` و بعد `npm run tauri dev`. جزئیات در بخش [Build from source](#build-from-source).

</div>

---

<p align="center">
  <a href="https://github.com/da3m0nz">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset=".github/brand/logo-paper.svg">
      <img src=".github/brand/logo-ink.svg" alt="YoRHa Software" height="40">
    </picture>
  </a>
</p>
<p align="center"><sub>Designed by <a href="https://github.com/da3m0nz">Da3m0nZ</a> · Built with <a href="https://github.com/claude">Claude</a> · © 2026 YoRHa Software</sub></p>
