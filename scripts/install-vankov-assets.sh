#!/usr/bin/env bash
set -euo pipefail
umask 077
root="$HOME/roomdesign-assets"
base="$root/vankov-20261222"
target="$root/vankov-6355a6b80622"
digest=6355a6b80622916cc519f7407a08e0d4fc3c9945e77b2865e6715b926f8ece11
mkdir -p "$root"
if [[ ! -d "$target" ]]; then
  : "${ROOM_DESIGN_VANKOV_BUNDLE_URL:?Missing temporary NORR archive URL}"
  : "${ROOM_DESIGN_VANKOV_BUNDLE_KEY:?Missing temporary NORR archive key}"
  tmp=$(mktemp -d "$root/.vankov.XXXXXXXX")
  trap 'rm -rf -- "$tmp"' EXIT
  test -f "$base/SHA256SUMS"
  mkdir "$tmp/files" "$tmp/update"
  printf 'url = "%s"\n' "$ROOM_DESIGN_VANKOV_BUNDLE_URL" | curl -q --config - --proto '=https' -fsS --retry 2 --max-time 240 -o "$tmp/assets.enc"
  echo "$digest  $tmp/assets.enc" | sha256sum --check --quiet
  openssl enc -d -aes-256-cbc -pbkdf2 -iter 200000 -md sha256 -pass env:ROOM_DESIGN_VANKOV_BUNDLE_KEY -in "$tmp/assets.enc" |
    tar --no-same-owner --no-same-permissions -xz -C "$tmp/update"
  cp -al -- "$base/." "$tmp/files"
  # Replace directory entries so the rollback copy retains the original bytes.
  cp -a --remove-destination -- "$tmp/update/." "$tmp/files"
  (cd "$tmp/files" && sha256sum --check --quiet SHA256SUMS)
  chmod 600 "$tmp/files/prices.json"
  mv -T "$tmp/files" "$target"
else
  (cd "$target" && sha256sum --check --quiet SHA256SUMS)
fi
echo NORR_VANKOV_ASSETS=verified
