#!/bin/bash
# Đóng gói bản PortMaster: barricadenights.zip gồm "Barricade Nights.sh" và thư mục barricadenights/.
# Cách dùng: scripts/package-portmaster.sh <powerboat.aarch64> <thư mục mã nguồn powerboat> [thư mục ra]
# Cần chạy `npm run build:handheld` trước (dist-handheld/).
set -euo pipefail
BIN=$(realpath "$1"); PBSRC=$(realpath "$2"); OUT=$(realpath -m "${3:-dist-portmaster}")
root=$(cd "$(dirname "$0")/.." && pwd)
[ -f "$root/dist-handheld/game.js" ] || { echo "dist-handheld/ missing: run npm run build:handheld"; exit 1; }
stage=$(mktemp -d)
G="$stage/barricadenights"
mkdir -p "$G"
cp "$root/handheld/port/Barricade Nights.sh" "$stage/"
cp "$root/handheld/port/port.json" "$root/handheld/port/README.md" "$root/handheld/port/screenshot.png" "$root/handheld/port/gameinfo.xml" "$G/"
cp -r "$root/dist-handheld" "$G/www"
cp "$BIN" "$G/powerboat.aarch64"
cp -r "$PBSRC/fonts" "$G/fonts"
cp -r "$PBSRC/licenses" "$G/licenses"
cp "$PBSRC/LICENSE" "$G/licenses/powerboat-LICENSE.txt"
cp "$root/handheld/powerboat/powerboat-canvas2d.patch" "$G/licenses/"
chmod +x "$G/powerboat.aarch64" "$stage/Barricade Nights.sh"
mkdir -p "$OUT"
rm -f "$OUT/barricadenights.zip"
(cd "$stage" && zip -qr9 "$OUT/barricadenights.zip" "Barricade Nights.sh" barricadenights)
rm -rf "$stage"
ls -la "$OUT/barricadenights.zip"
