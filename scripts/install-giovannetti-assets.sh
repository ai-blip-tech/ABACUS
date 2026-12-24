#!/usr/bin/env bash
set -euo pipefail
umask 077
root="$HOME/roomdesign-assets"
target="$root/giovannetti-71ea6bf3979b"
digest=71ea6bf3979b6c4c6158c62916144944d5da239e3b016e66a34841bc2a820fdf
mkdir -p "$root"
if [[ ! -d "$target" ]]; then
  : "${ROOM_DESIGN_GIOVANNETTI_BUNDLE_URL:?Missing temporary ROOM_DESIGN archive URL}"
  : "${ROOM_DESIGN_GIOVANNETTI_BUNDLE_KEY:?Missing temporary ROOM_DESIGN archive key}"
  tmp=$(mktemp -d "$root/.giovannetti.XXXXXXXX")
  trap 'rm -rf -- "$tmp"' EXIT
  mkdir "$tmp/files"
  printf 'url = "%s"\n' "$ROOM_DESIGN_GIOVANNETTI_BUNDLE_URL" | curl -q --config - --proto '=https' -fsS --retry 2 --max-time 240 -o "$tmp/assets.enc"
  echo "$digest  $tmp/assets.enc" | sha256sum --check --quiet
  openssl enc -d -aes-256-cbc -pbkdf2 -iter 200000 -md sha256 -pass env:ROOM_DESIGN_GIOVANNETTI_BUNDLE_KEY -in "$tmp/assets.enc" |
    tar --no-same-owner --no-same-permissions -xz -C "$tmp/files"
  (cd "$tmp/files" && sha256sum --check --quiet SHA256SUMS)
  chmod 600 "$tmp/files/rates.json"
  mv -T "$tmp/files" "$target"
else
  (cd "$target" && sha256sum --check --quiet SHA256SUMS)
fi
echo ROOM_DESIGN_GIOVANNETTI_ASSETS=verified
