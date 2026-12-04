#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"

host="$(uname -s):$(uname -m)"
echo "Packaging on $host"
if [[ "$host" != Darwin:arm64 ]]; then
  echo "Expected a native Apple silicon Mac, found $host." >&2
  exit 1
fi

npm install --no-audit --no-fund
node prepare-macos.mjs

signing=()
if [[ -z "${CSC_LINK:-}" ]]; then
  signing+=(-c.mac.identity=-)
fi
npx --no-install electron-builder --mac dmg --arm64 --publish never "${signing[@]}"
