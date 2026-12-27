#!/usr/bin/env bash
# Turns the flag SVGs (flag-icons, MIT; plus our Lion and Sun and world flags) into small PNGs.
# Some flags carry detailed coats of arms (Serbia's SVG alone is 180 KB): drawing two hundred
# of those at once, as the All Countries lists do, could take the web view down.
# 64 × 48 covers the largest size the app shows (32 × 24) on 2× screens.
# Needs rsvg-convert (librsvg). Run after updating flag-icons: scripts/flags.sh
set -euo pipefail
cd "$(dirname "$0")/.."
out=src/assets/flags/png
rm -rf "$out" && mkdir -p "$out"
for f in node_modules/flag-icons/flags/4x3/*.svg; do
  rsvg-convert -w 64 -h 48 "$f" -o "$out/$(basename "$f" .svg).png"
done
rsvg-convert -w 64 -h 48 src/assets/flags/ir-lion-and-sun.svg -o "$out/ir.png"
rsvg-convert -w 64 -h 48 src/assets/flags/world.svg -o "$out/world.png"
if command -v optipng >/dev/null; then optipng -quiet -o2 "$out"/*.png; fi
echo "$(ls "$out" | wc -l) flags in $out"
