#!/bin/bash
# Builds the YoRHa FM Debian/Ubuntu package from a release build (npm run tauri build).
#
#   scripts/linux-deb.sh VERSION OUT.deb
#
# YoRHa Software layout on Linux:
#   /opt/yorha-software/yorha-fm/yorha-fm     the app
#   /usr/bin/yorha-fm                         link, so it runs from a terminal too
#   /usr/share/applications/yorha-fm.desktop  menu entry
set -euo pipefail
cd "$(dirname "$0")/.."

VERSION="${1:?version}"
OUT="${2:?output .deb}"
BIN="src-tauri/target/release/yorha-fm"
[ -x "$BIN" ] || { echo "Build the app first: npm run tauri build" >&2; exit 1; }

ROOT="$(mktemp -d)"
trap 'rm -rf "$ROOT"' EXIT
APPDIR="$ROOT/opt/yorha-software/yorha-fm"
install -Dm755 "$BIN" "$APPDIR/yorha-fm"
mkdir -p "$ROOT/usr/bin"
ln -s /opt/yorha-software/yorha-fm/yorha-fm "$ROOT/usr/bin/yorha-fm"
for size in 32x32 128x128; do
  install -Dm644 "src-tauri/icons/$size.png" "$ROOT/usr/share/icons/hicolor/$size/apps/yorha-fm.png"
done
install -Dm644 src-tauri/icons/128x128@2x.png "$ROOT/usr/share/icons/hicolor/256x256/apps/yorha-fm.png"
install -Dm644 /dev/stdin "$ROOT/usr/share/applications/yorha-fm.desktop" <<EOF
[Desktop Entry]
Type=Application
Name=YoRHa FM
GenericName=Internet Radio
Comment=A radio for coding and vibe coding
Exec=yorha-fm
Icon=yorha-fm
StartupWMClass=yorha-fm
Categories=AudioVideo;Audio;Player;
Keywords=radio;music;lofi;focus;
Terminal=false
EOF

mkdir -p "$ROOT/DEBIAN"
cat > "$ROOT/DEBIAN/control" <<EOF
Package: yorha-fm
Version: $VERSION
Section: sound
Priority: optional
Architecture: amd64
Maintainer: YoRHa Software <https://github.com/da3m0nz>
Homepage: https://github.com/da3m0nz/YoRHa-FM
Installed-Size: $(du -ks "$ROOT" | cut -f1)
Depends: libwebkit2gtk-4.1-0, libgtk-3-0, libayatana-appindicator3-1, gstreamer1.0-plugins-base, gstreamer1.0-plugins-good
Recommends: gstreamer1.0-plugins-bad, gstreamer1.0-libav
Replaces: yo-r-ha-fm
Conflicts: yo-r-ha-fm
Description: A radio for coding and vibe coding
 YoRHa FM streams hand-picked internet radio and live YouTube music for
 coding and vibe coding, with live track info, a mini player, a focus timer
 and ambient sounds. Made by YoRHa Software.
EOF
# Remove the empty YoRHa Software folder when the last app is removed.
cat > "$ROOT/DEBIAN/postrm" <<'EOF'
#!/bin/sh
rmdir /opt/yorha-software 2>/dev/null || true
EOF
chmod 755 "$ROOT/DEBIAN/postrm"

mkdir -p "$(dirname "$OUT")"
dpkg-deb --root-owner-group --build "$ROOT" "$OUT"
