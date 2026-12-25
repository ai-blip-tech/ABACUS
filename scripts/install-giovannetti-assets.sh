#!/usr/bin/env bash
set -euo pipefail
umask 077
root="$HOME/roomdesign-assets"
target="$root/giovannetti-e1d10432d77c"
digest=e1d10432d77c92dc2562eff8d1d62ad92d56a5d116939294cde53e11c93132c8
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
