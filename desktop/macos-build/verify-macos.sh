#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"

dmg=(dist-mac/WordIsle-*-mac-arm64.dmg)
test "${#dmg[@]}" = 1
hdiutil verify "${dmg[0]}"
scratch="$(mktemp -d)"
mount="$scratch/volume"
pid=
cleanup() {
  if [[ -n "$pid" ]]; then kill "$pid" 2>/dev/null || true; wait "$pid" 2>/dev/null || true; fi
  hdiutil detach "$mount" >/dev/null 2>&1 || true
}
trap cleanup EXIT
hdiutil attach -nobrowse -readonly -mountpoint "$mount" "${dmg[0]}"
app="$mount/词屿.app"
executable="$(/usr/libexec/PlistBuddy -c 'Print :CFBundleExecutable' "$app/Contents/Info.plist")"
binary="$app/Contents/MacOS/$executable"
test "$(lipo -archs "$binary")" = arm64
test -L "$mount/Applications"
codesign --verify --deep --strict --verbose=2 "$app"

mkdir -p "$scratch/profile" "$scratch/tmp"
TMPDIR="$scratch/tmp" WORD_ISLE_TEST_DATA="$scratch/profile" "$binary" > "$scratch/electron.log" 2>&1 &
pid=$!
for attempt in {1..60}; do
  if grep -q 'ready-to-show' "$scratch/tmp/word-isle-desktop.log" 2>/dev/null; then
    cat "$scratch/tmp/word-isle-desktop.log"
    exit 0
  fi
  if ! kill -0 "$pid" 2>/dev/null; then break; fi
  sleep 1
done
cat "$scratch/electron.log"
cat "$scratch/tmp/word-isle-desktop.log" 2>/dev/null || true
exit 1
