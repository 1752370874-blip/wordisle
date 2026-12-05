#!/bin/bash
set -euo pipefail

app="$1"
scratch="$2"
if [[ -n "${WORD_ISLE_MAC_SIGNING_KEYCHAIN:-}" ]]; then
  identities="$(security find-identity -v -p codesigning "$WORD_ISLE_MAC_SIGNING_KEYCHAIN")"
else
  identities="$(security find-identity -v -p codesigning)"
fi
identity="$(printf '%s\n' "$identities" | awk '/"Developer ID Application:/{print $2; exit}')"
if [[ -z "$identity" ]]; then
  echo '需要 Apple Developer ID Application 证书。' >&2
  exit 1
fi
npm install --prefix "$scratch/signing" --no-audit --no-fund --ignore-scripts --save-exact @electron/osx-sign@2.7.2
node --input-type=module - "$scratch/signing" "$app" "$identity" <<'NODE'
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
const [directory, app, identity] = process.argv.slice(2);
const resolve = createRequire(join(directory, 'package.json')).resolve;
const { signAsync } = await import(pathToFileURL(resolve('@electron/osx-sign')));
signAsync({
  app,
  identity,
  keychain: process.env.WORD_ISLE_MAC_SIGNING_KEYCHAIN || undefined,
  platform: 'darwin',
  preAutoEntitlements: false,
  optionsForFile: file => file === app ? {
    entitlements: ['com.apple.security.cs.allow-jit', 'com.apple.security.device.audio-input']
  } : {}
}).catch(error => { console.error(error.message); process.exitCode = 1; });
NODE
codesign --verify --deep --strict "$app"
printf '%s' "$identity" > "$scratch/signing-identity"
