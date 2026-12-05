#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"

host="$(uname -s):$(uname -m)"
if [[ "$host" != Darwin:arm64 ]]; then
  echo "Expected a native Apple silicon Mac, found $host." >&2
  exit 1
fi

version="$(node -p 'require("./package.json").version')"
electron="$(node -p 'require("./package.json").build.electronVersion')"
scratch="$(mktemp -d)"
archive="electron-v$electron-darwin-arm64.zip"
electron_release="https://github.com/electron/electron/releases/download/v$electron"
curl --fail --silent --show-error --location --retry 3 "$electron_release/$archive" -o "$scratch/$archive"
curl --fail --silent --show-error --location --retry 3 "$electron_release/SHASUMS256.txt" -o "$scratch/SHASUMS256.txt"
(cd "$scratch" && awk -v archive="$archive" '$2 == "*" archive || $2 == archive' SHASUMS256.txt | shasum -a 256 -c)
ditto -x -k "$scratch/$archive" "$scratch/electron"

node prepare-macos.mjs
mkdir -p "$scratch/image" dist-mac
app="$scratch/image/词屿.app"
mv "$scratch/electron/Electron.app" "$app"
plist="$app/Contents/Info.plist"
plutil -replace CFBundleIdentifier -string com.wordisle.app "$plist"
plutil -replace CFBundleName -string 词屿 "$plist"
plutil -replace CFBundleDisplayName -string 词屿 "$plist"
plutil -replace CFBundleShortVersionString -string "$version" "$plist"
plutil -replace CFBundleVersion -string "$version" "$plist"
plutil -replace LSMinimumSystemVersion -string 12.0 "$plist"
plutil -replace NSMicrophoneUsageDescription -string '词屿在你使用跟读和口语练习时需要麦克风。' "$plist"

iconset="$scratch/WordIsle.iconset"
mkdir "$iconset"
for size in 16 32 128 256 512; do
  cp "../../assets/wordisle-icon-${size}.png" "$iconset/icon_${size}x${size}.png"
  cp "../../assets/wordisle-icon-$((size * 2)).png" "$iconset/icon_${size}x${size}@2x.png"
done
iconutil -c icns -o "$app/Contents/Resources/WordIsle.icns" "$iconset"
plutil -replace CFBundleIconFile -string WordIsle.icns "$plist"

mkdir -p "$app/Contents/Resources/app"
ditto stage "$app/Contents/Resources/app"
mv "$app/Contents/Resources/default_app.asar" "$scratch/default_app.asar"
node -e 'const {writeFileSync}=require("node:fs");const {version,productName}=require("./package.json");writeFileSync(process.argv[1],JSON.stringify({name:"wordisle-mac",productName,version,main:"main.js"}));' "$app/Contents/Resources/app/package.json"

if [[ -n "${WORD_ISLE_NOTARY_PROFILE:-}" ]]; then
  bash sign-macos.sh "$app" "$scratch"
else
  codesign --force --deep --options runtime --entitlements build-res/entitlements.mac.plist --sign - "$app"
fi
ln -s /Applications "$scratch/image/Applications"
dmg="dist-mac/WordIsle-$version-mac-arm64.dmg"
hdiutil create -volname "词屿 $version" -srcfolder "$scratch/image" -format UDZO -ov "$dmg"

if [[ -n "${WORD_ISLE_NOTARY_PROFILE:-}" ]]; then
  identity="$(cat "$scratch/signing-identity")"
  if [[ -n "${WORD_ISLE_MAC_SIGNING_KEYCHAIN:-}" ]]; then
    codesign --timestamp --keychain "$WORD_ISLE_MAC_SIGNING_KEYCHAIN" --sign "$identity" "$dmg"
    xcrun notarytool submit "$dmg" --keychain-profile "$WORD_ISLE_NOTARY_PROFILE" --keychain "$WORD_ISLE_MAC_SIGNING_KEYCHAIN" --wait
  else
    codesign --timestamp --sign "$identity" "$dmg"
    xcrun notarytool submit "$dmg" --keychain-profile "$WORD_ISLE_NOTARY_PROFILE" --wait
  fi
  xcrun stapler staple "$dmg"
  xcrun stapler validate "$dmg"
fi

if [[ "${GITHUB_ACTIONS:-}" == true ]]; then
  bash verify-offline-macos.sh
fi
