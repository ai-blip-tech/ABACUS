#!/usr/bin/env bash
set -euo pipefail
umask 077
root="$HOME/roomdesign-assets"
target="$root/vankov-20261222"
digest=16780302c7d02224773b56aaa565b9bceb022d21aad69b65fe7a2d8315c14ca1
mkdir -p "$root"
if [[ ! -d "$target" ]]; then
  : "${ROOM_DESIGN_VANKOV_BUNDLE_URL:?Missing temporary NORR archive URL}"
  : "${ROOM_DESIGN_VANKOV_BUNDLE_KEY:?Missing temporary NORR archive key}"
  tmp=$(mktemp -d "$root/.vankov.XXXXXXXX")
  trap 'rm -rf -- "$tmp"' EXIT
  mkdir "$tmp/files"
  printf 'url = "%s"\n' "$ROOM_DESIGN_VANKOV_BUNDLE_URL" | curl -q --config - --proto '=https' -fsS --retry 2 --max-time 240 -o "$tmp/assets.enc"
  echo "$digest  $tmp/assets.enc" | sha256sum --check --quiet
  openssl enc -d -aes-256-cbc -pbkdf2 -iter 200000 -md sha256 -pass env:ROOM_DESIGN_VANKOV_BUNDLE_KEY -in "$tmp/assets.enc" |
    tar --no-same-owner --no-same-permissions -xz -C "$tmp/files"
  (cd "$tmp/files" && sha256sum --check --quiet SHA256SUMS)
  chmod 600 "$tmp/files/prices.json"
  mv -T "$tmp/files" "$target"
else
  (cd "$target" && sha256sum --check --quiet SHA256SUMS)
fi
echo NORR_VANKOV_ASSETS=verified
