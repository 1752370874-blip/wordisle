#!/bin/bash
set -euo pipefail

case "${1:-}" in
  ''|--verify) ;;
  *) printf '用法：/bin/bash "%s" [--verify]\n' "$0" >&2; exit 2 ;;
esac
if [[ "$(uname -s)" != Darwin || "$(sysctl -n hw.optional.arm64 2>/dev/null || true)" != 1 ]]; then
  printf '请在搭载 Apple 芯片的 Mac 上运行。\n' >&2
  exit 1
fi

version=3.9.56
base="https://github.com/1752370874-blip/wordisle/releases/download/v$version-preview"
parent="$HOME/Library/Application Support/WordIsle"
target="$parent/offline-v$version"
source_dir="$(cd "$(dirname "$0")" && pwd)"
prefix="WordIsle-$version-enhance-models.zip"
suffixes=(001 002 003)
hashes=(db6c957590e26bceb4d4d4954681c1c4f73608fe33d93769357aab495c51a139
        9c68428d8be6bfb0407d0e5006eeb5f0c64d8de2d6414330adcf59632114f3cc
        d1edeb3a9a9e1473062d0fd8a0ee9ed4e2bf66a3b319176d9b5170e3522d21b5)

complete() {
  local models="$1/models" file
  [[ -s "$models/Qwen3-4B-Instruct-2507-Q4_K_M.gguf" &&
     -s "$models/hy-mt2/Hy-MT2-1.8B-Q4_K_M.gguf" ]] || return 1
  local size
  size="$(/usr/bin/stat -f '%z' "$models/Qwen3-4B-Instruct-2507-Q4_K_M.gguf")"
  [[ "$size" = 2497281120 ]] || return 1
  size="$(/usr/bin/stat -f '%z' "$models/hy-mt2/Hy-MT2-1.8B-Q4_K_M.gguf")"
  [[ "$size" = 1133080448 ]] || return 1
  for model in small.en tiny.en; do
    for file in encoder.int8.onnx decoder.int8.onnx tokens.txt; do
      [[ -s "$models/whisper-$model/$model-$file" ]] || return 1
    done
  done
  for file in lm_flow.onnx lm_main.int8.onnx encoder.onnx decoder.onnx text_conditioner.onnx vocab.json token_scores.json alba-casual.wav; do
    [[ -s "$models/pocket-english/$file" ]] || return 1
  done
}

fail() { printf '%s\n' "$*" >&2; exit 1; }
if [[ "${1:-}" == --verify ]]; then
  complete "$target" || fail "模型未安装或文件不完整：$target"
  printf '增强包文件齐全：%s\n' "$target"
  exit 0
fi
if complete "$target"; then
  printf '增强包已部署：%s\n请重新打开词屿 Mac 版。\n' "$target"
  exit 0
fi

mkdir -p "$parent"
lock="$parent/.offline-deploy.lock"
mkdir "$lock" 2>/dev/null || fail '已有部署任务运行。如果上次强制退出，请先确认没有部署任务，再移除 .offline-deploy.lock 空目录。'
scratch=''
cleanup() {
  [[ -z "$scratch" ]] || /bin/rm -rf -- "$scratch"
  rmdir "$lock"
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
if complete "$target"; then
  printf '增强包已部署：%s\n' "$target"
  exit 0
fi
cache="$parent/downloads-v$version"
mkdir -p "$cache"
scratch="$(mktemp -d "$parent/.offline-stage.XXXXXXXX")"
verify_part() {
  local actual
  actual="$(/usr/bin/shasum -a 256 < "$1")"
  [[ "${actual%% *}" == "$2" ]]
}
for i in "${!suffixes[@]}"; do
  name="$prefix.${suffixes[i]}"
  candidate="$source_dir/$name"
  cached="$cache/$name"
  expected="${hashes[i]}"
  if [[ -f "$candidate" ]] && verify_part "$candidate" "$expected"; then
    parts+=("$candidate")
  elif [[ -f "$cached" ]] && verify_part "$cached" "$expected"; then
    parts+=("$cached")
  else
    if [[ -f "$cached.partial" ]] && verify_part "$cached.partial" "$expected"; then
      mv -f "$cached.partial" "$cached"
      parts+=("$cached")
      continue
    fi
    printf '正在下载并核对第 %s 卷…\n' "$((i+1))"
    /usr/bin/curl --fail --silent --show-error --location --retry 3 --continue-at - --output "$cached.partial" "$base/$name" || fail '下载中断。重新运行脚本可继续下载。'
    if ! verify_part "$cached.partial" "$expected"; then
      /bin/rm -f -- "$cached.partial"
      fail "第 $((i+1)) 卷校验失败。请重新运行脚本下载。"
    fi
    mv -f "$cached.partial" "$cached"
    parts+=("$cached")
  fi
done

printf '正在解压并检查模型…\n'
/bin/cat "${parts[@]}" > "$scratch/models.zip"
mkdir "$scratch/extracted"
/usr/bin/ditto -x -k "$scratch/models.zip" "$scratch/extracted"
pack="$scratch/extracted/词屿离线增强包"
if [[ -d "$scratch/extracted/models" ]]; then pack="$scratch/extracted"; fi
complete "$pack" || fail '解压后的模型文件不完整。'

if [[ -e "$target" || -L "$target" ]]; then
  backup="$(mktemp -d "$parent/offline-v$version-previous.XXXXXXXX")"
  mv "$target" "$backup/pack"
  if ! mv "$pack" "$target"; then
    mv "$backup/pack" "$target"
    fail '无法更新增强包，原目录已恢复。'
  fi
else
  mv "$pack" "$target"
fi
for suffix in "${suffixes[@]}"; do /bin/rm -f -- "$cache/$prefix.$suffix"; done
printf '部署完成：%s\n请退出并重新打开词屿 Mac 版。\n' "$target"
