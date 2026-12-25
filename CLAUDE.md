# YoRHa FM

A radio for coding and vibe coding: hand-picked internet radio and live YouTube music in a desktop app for Windows, macOS and Linux, in English and Persian. Built with Tauri 2 (Rust) and React + TypeScript + Tailwind CSS.

## This project
- Skills: `.claude/skills/ui-design` (from ckorhonen/claude-skills, MIT), used for all interface work.
- Run: `npm install`, then `npm run tauri dev`. Check types with `npx tsc --noEmit`; check Rust with `cargo check` in `src-tauri`.
- Interface text lives in `src/i18n.ts`, in English and Persian; add every new string in both.
- Installers:
  - Windows: Tauri's NSIS template in `src-tauri/windows/installer.nsi` (installMode `perMachine`: `C:\Program Files\YoRHa Software\YoRHa FM`, asks for administrator rights), with each change from the upstream template marked `YoRHa FM:`. It removes a per-user copy from 1.3.0 and earlier, closes an open copy, removes the installed copy with its own uninstaller (`/S /UPDATE`, so settings stay) and has the shared uninstaller pages (change 6). Keep it in step with the Tauri CLI version in `package.json`.
  - macOS: `scripts/macos-pkg.sh` (shared with every YoRHa Software app).
  - Linux: `scripts/linux-deb.sh` (`.deb`) and Tauri's AppImage.
  - Installer artwork: `src-tauri/windows/installer-*.bmp` and `src-tauri/macos/installer-background*.png`, from the brand kit.
- Removing: Settings → **Remove YoRHa FM** (`src-tauri/src/remove.rs`): Windows opens `uninstall.exe`, macOS removes the app itself after the password prompt (settings only if ticked), Linux shows `sudo apt remove yorha-fm`.
- CI: `.github/workflows/build.yml` builds, installs and uninstalls on every pull request and on `main`, including installing over the last release and checking that settings survive the upgrade and a silent uninstall.
- Release:
  1. Bump `version` in `package.json`, `package-lock.json`, `src-tauri/tauri.conf.json`, `src-tauri/Cargo.toml` and the `yorha-fm` entry in `src-tauri/Cargo.lock`.
  2. Write the notes in a new file, `docs/releases/vX.Y.Z.md` (start with `## YoRHa FM X.Y.Z`), and merge. `scripts/release_notes.sh` puts them in the shared template; to fix a published version's notes, edit its file and `.github/workflows/release-notes.yml` updates the release page.
  3. Publish from Actions → Build → Run workflow with **release** and **publish** ticked, or push a `vX.Y.Z` tag (which makes a draft).
- Plugin mode: `npm run build:plugin` builds YoRHa FM to run inside Yorify (`vite build --mode plugin`, relative paths, into `dist-plugin`), and `scripts/plugin-pack.sh` packs it with `plugin.json` into `YoRHa-FM-Plugin.zip`. CI signs it with the updater key and adds the zip and its `.sig` to each release; Yorify checks the signature with the public key in `tauri.conf.json`. In this mode `isEmbedded` (`src/embed.ts`) is true and `isTauri` is false: the sidebar becomes a row at the top (`EmbedNav.tsx`), there's no onboarding, mini player or own backdrop, and `embed.ts` talks to Yorify through window messages: what's playing goes out; commands, light or dark, and fetches without CORS limits (`httpFetch`, `icyTitle`) come back. Public files are loaded with `import.meta.env.BASE_URL`, never a leading `/`. Raise `min_host` in `plugin-pack.sh` when the plugin needs something new from Yorify.
- `scripts/rtl.py` is the brand kit's right-to-left tool; CI checks `README.md` and `docs/releases/` with it.
- In-app updates: the release job writes `latest.json` from the signed update packages (`TAURI_SIGNING_PRIVATE_KEY` secret). Windows and macOS update themselves; Linux shows a link to the release. Never change the updater public key in `tauri.conf.json`.

## YoRHa Software rules (shared by every YoRHa Software project)

This project is made by **YoRHa Software** (designer and owner: Da3m0nZ, https://github.com/da3m0nz). All YoRHa Software projects must look, read and install the same way. The full brand guide and the artwork generator are in the `brand-kit/` folder of https://github.com/da3m0nz/da3m0nz. Follow these rules in every change.

### Brand
- Palette: paper `#F2F1EC` (background), paper-mid `#E8E5DC`, hairline `#D9D6CC`, ink `#1F1E1C` (text), ink-deep `#14140F` (dark background), mute `#6E6D66` (captions), gold `#E0A23B` (the one brand accent), blue `#3B4FD2` (AI, code, build), coral `#E2664C` (errors), moss `#4F8A5B` (success). Gold and coral are never text colours on paper: use gold-deep `#886000` or coral-deep `#B04028` for text.
- Brand artwork (banners, badges, social preview, installer images) uses **only Inter (English) and Vazirmatn (Persian)**, with text converted to outlines. Labels are Inter SemiBold in capitals with wide letter spacing (`DESKTOP  ·  FREE`).
- Never draw or edit brand artwork by hand: regenerate it with `brand-kit/make.py` and copy the output into `.github/brand/` (README artwork) and the installer art folder. Every image has a light and a dark version where GitHub can show either.
- The logo files are `.github/brand/logo-ink.svg` (light backgrounds) and `logo-paper.svg` (dark). Don't recolour, stretch or redraw them.
- The fonts inside the app itself (for example Doran) stay as they are; the owner holds the license for them.

### README layout
Keep this order and these blocks (they come from `brand-kit/readme_parts.py`, so other projects match):
1. Banner (`<picture>` with `banner-dark.svg` / `banner-light.svg`), the three badges, and the link row.
2. English: short intro and screenshot, **Download** (table: Platform | File | Installs to), **Installation notice**, **Features**, **Build from source**, **Builds and releases**, project-specific sections, **Contributors**, **License**.
3. `## فارسی` inside `<div dir="rtl">`: the same content in Persian (دریافت, نکتهٔ نصب, امکانات, …).
4. The footer with the YoRHa Software logo and "Designed by Da3m0nZ · Built with Claude · © YoRHa Software".

**Contributors** always lists Da3m0nZ (Design · Product) and Claude (Engineering). Don't remove the Installation notice: it tells people how to get past the Windows and macOS warnings.

### Installers and releases
- Every installer puts the app in a **YoRHa Software** folder:
  - Windows: `C:\Program Files\YoRHa Software\<App>`, for all users, Start menu folder **YoRHa Software** (all users). The installer asks for administrator rights (UAC) before it copies anything, and starts the app afterwards as the signed-in user, not as administrator.
  - macOS: `/Applications/YoRHa Software/<App>.app`, built as a `.pkg` with `macos-pkg.sh` (shared, keep it identical in every project).
  - Linux: `/opt/yorha-software/<app>`, with a link in `/usr/bin`.
- Installers are in **English**, short and plain: Welcome → Folder → Install → Finish. Publisher is always **YoRHa Software**. Use the installer artwork from the brand kit. Don't add extra pages, options or bundled software.
- Updating: if the app is open, the installer says it will close it (Cancel stops) and closes it; on macOS `macos-pkg.sh` closes it. An installed copy, of any version, is removed with its own uninstaller before the new one is copied, and the welcome page says which version is installed. Settings and data always stay (a new major version may start with fresh settings only if the owner asks for it), and "open at sign-in" keeps working.
- Uninstalling (Windows): the uninstaller has the installer's look: Welcome → what to remove → Uninstall → Finish ("<App> is no longer on this computer." then, on its own line, "Thank you for using it."). Deleting the person's settings and data is an option, off unless chosen, and never done in a silent uninstall (updates use one). macOS has no uninstaller: the app offers a «Remove» button in its settings. The Windows template is `brand-kit/shared/installer.nsi`.
- Release file names don't change, because download links and in-app updates depend on them: `<App>-Windows-Setup.exe`, `<App>-macOS.pkg`, `<App>-Linux-amd64.deb`, `<App>-Linux-x86_64.AppImage`. Every release also has `SHA256SUMS.txt`.
- The apps are **not code-signed with paid certificates** (the project is free). macOS apps are signed ad hoc (free) so they run on Apple Silicon. Never add a step that needs a paid certificate, and keep the README's Installation notice in line with what the installers really do.
- If an app's install location ever changes, migrate existing installs (remove the old copy, keep settings, shortcuts and "open at login" working), as the current installers do for the old per-user installs. CI installs the previous release first and checks the move.
- Release notes: every version has its own file, `docs/releases/<tag>.md` (for example `docs/releases/v1.4.6.md`). Never reuse or overwrite another version's notes. The release workflow puts them inside the shared template (`.github/RELEASE_TEMPLATE.md`: download table and installation notice), and the **Release notes** workflow updates a published release whenever its file changes.
- Versions follow semantic versioning: `x.y.Z` fixes, `x.Y.0` features, `X.0.0` big changes.

### Design and skills
- Skills: use the skill collection at https://github.com/ckorhonen/claude-skills. **`ui-design` is required**: copy `skills/ui-design` into this project's `.claude/skills/ui-design` (with its MIT `LICENSE`) before building any interface, and follow it for every screen, component, animation and layout in the app. Add any other skill from the collection that the project needs the same way (`.claude/skills/<name>`, license included) and list them under "This project".
- Look and feel: follow the **Apple Human Interface Guidelines**. Aim for clarity, deference to content and depth, with native-feeling controls, an 8-point spacing grid, generous whitespace, rounded corners, translucent (blurred) materials, smooth motion that respects "reduce motion", full light and dark modes, and full accessibility (contrast, keyboard, screen readers).
- Use the YoRHa Software palette above. In new apps, the interface also uses only Inter (English) and Vazirmatn (Persian). Existing apps keep the fonts they ship with.
- App icon: every YoRHa Software app uses the **mascot style** of the brand kit (`brand-kit/icons/svg/`):
  - a flat rounded square on a 128-unit grid (corner radius 29) in the app's own colour, which no other app uses (RoozPod `#FFCA29`, YoRHa FM `#FF602C`, Yorify `#1DB954`, CatPod `#B51F32`, PodBox `#FF85AD`, Yorget `#AD91FF`, WebPod `#70ACFF`);
  - the app's object as one bold ink shape (`#1F1E1C`) wearing the YoRHa face from the logo (cream `#FFF9E9` eyes and smile);
  - no gradients and no words, and still readable at 16 px. A Minimal version draws the same on paper `#DFDED8`.
- Keep the icon's source SVG in the repo (copied from `brand-kit/icons/svg/original/`) and export every size the platforms need (`.ico`, `.icns`, PNGs, tray or menu bar icons). A new app's icon is added to `brand-kit/icons/` (SVG and 1024 px PNG) and to `APPS` in `brand-kit/make.py` so the banners and the profile card use it.

### Persian text on GitHub
- GitHub sets each paragraph's direction from its first letter, so a Persian line that starts with a Latin word, a number or Markdown markup shows left to right. Every Persian line in Markdown (README, release notes, any `.md`) starts with a RIGHT-TO-LEFT MARK (U+200F), after the Markdown markers (`## `, `- `, `> `, table cells). Persian sections also sit inside `<div dir="rtl">`.
- Don't type the mark by hand: run `rtl.py` (in `brand-kit/`, and copied into each project) on the files you changed. CI runs `rtl.py --check` and fails if a Persian line is missing it.

### Working on the code
- Every change goes through a pull request. Merge only when CI is green: CI builds every installer and installs and uninstalls it on clean machines.
- Write commit messages and code comments in plain English. The app's interface text is written in plain, short sentences in both English and Persian.
- License: **GNU GPL v3 or later**. Fonts, sounds and data that ship with the app keep their own licenses (see the README and their credit files). Don't add dependencies whose license isn't compatible with GPL v3.
- Community files (`.github/CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, `SECURITY.md`, issue forms, pull request and release templates) are shared by every project: change them in the brand kit and copy them to every project.
