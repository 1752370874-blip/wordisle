#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"

scratch="$(mktemp -d)"
mount="$scratch/volume"
cleanup() {
  hdiutil detach "$mount" >/dev/null 2>&1 || true
  /bin/rm -rf -- "$scratch"
}
trap cleanup EXIT
dmg=(dist-mac/WordIsle-*-mac-arm64.dmg)
test "${#dmg[@]}" = 1
hdiutil attach -nobrowse -readonly -mountpoint "$mount" "${dmg[0]}"
app="$mount/词屿.app"
executable="$(/usr/libexec/PlistBuddy -c 'Print :CFBundleExecutable' "$app/Contents/Info.plist")"
binary="$app/Contents/MacOS/$executable"

export HOME="$scratch/home"
mkdir "$HOME"
deploy=../../deploy/WordIsle-Mac-Offline-Deploy.command
/bin/bash "$deploy"
/bin/bash "$deploy" --verify
/bin/bash "$deploy" | grep -q '已部署'

app_root="$app/Contents/Resources/app"
ELECTRON_RUN_AS_NODE=1 "$binary" - "$app_root" <<'NODE'
const assert = require('node:assert/strict');
const path = require('node:path');
const root = process.argv[2];
const fromApp = file => require(path.join(root,file));
const {createLocalModel,createTranslationModel} = fromApp('local-model.js');
const {createSpeechService} = fromApp('speech-service.js');
const {createNeuralVoice} = fromApp('neural-voice-service.js');

(async () => {
  for (const factory of [createLocalModel,createTranslationModel]) {
    const model = factory(root);
    try {
      const status = model.status();
      assert.ok(status.available, status.error);
      const result = await model.warm();
      assert.ok(result.ok, result.error);
      console.log(status.name + ' loaded');
    } finally { await model.stop(); }
  }
  const speech = createSpeechService(root);
  try {
    const result = await speech.warmOral();
    assert.ok(result.ok, result.error);
    console.log('Whisper loaded');
  } finally { speech.stop(); }
  const voice = createNeuralVoice(root);
  try {
    const result = await voice.warm('alba');
    assert.ok(result.ok, result.error);
    console.log('Alba loaded');
  } finally { await voice.stopAndWait(); }
})().then(() => process.exit(0), error => { console.error(error); process.exit(1); });
NODE
