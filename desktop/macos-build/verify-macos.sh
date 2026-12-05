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
for attempt in 1 2 3 4 5; do
  if hdiutil attach -nobrowse -readonly -mountpoint "$mount" "${dmg[0]}"; then break; fi
  if [[ "$attempt" == 5 ]]; then exit 1; fi
  sleep 3
done
mkdir "$scratch/Applications"
app="$scratch/Applications/词屿.app"
ditto "$mount/词屿.app" "$app"
executable="$(/usr/libexec/PlistBuddy -c 'Print :CFBundleExecutable' "$app/Contents/Info.plist")"
binary="$app/Contents/MacOS/$executable"
test "$(lipo -archs "$binary")" = arm64
test -L "$mount/Applications"
codesign --verify --deep --strict --verbose=2 "$app"
if [[ -n "${WORD_ISLE_NOTARY_PROFILE:-}" ]]; then
  xcrun stapler validate "${dmg[0]}"
  xattr -w com.apple.quarantine "0081;$(printf '%x' "$(date +%s)");WordIsle verification;" "$app"
  spctl --assess --type execute --verbose=4 "$app"
fi

mkdir -p "$scratch/profile" "$scratch/tmp"
launch="$(swift check-app-bundle.swift "$app" "$scratch/profile" "$scratch/tmp")"
printf '%s\n' "$launch"
pid="$(printf '%s\n' "$launch" | tail -n 1)"
[[ "$pid" =~ ^[0-9]+$ ]]
for attempt in {1..60}; do
  if grep -q 'ready-to-show' "$scratch/tmp/word-isle-desktop.log" 2>/dev/null; then
    cat "$scratch/tmp/word-isle-desktop.log"
    exit 0
  fi
  if ! kill -0 "$pid" 2>/dev/null; then break; fi
  sleep 1
done
cat "$scratch/tmp/word-isle-desktop.log" 2>/dev/null || true
exit 1
