#!/bin/sh
set -eu

source_sha="$1"
case "$ROOM_DESIGN_NEXT_ARTIFACT" in ''|*[!0-9]*) exit 1;; esac
case "$ROOM_DESIGN_NEXT_DIGEST" in ''|*[!0-9a-f]*) exit 1;; esac
test "${#ROOM_DESIGN_NEXT_DIGEST}" -eq 64
test -n "$PLANNER_BUILD_TOKEN"

work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
curl --fail --silent --show-error --location --max-time 180 --config - \
  --output "$work/artifact.zip" \
  "https://api.github.com/repos/ai-blip-tech/ABACUS/actions/artifacts/$ROOM_DESIGN_NEXT_ARTIFACT/zip" <<EOF_TOKEN
header = "Authorization: Bearer $PLANNER_BUILD_TOKEN"
EOF_TOKEN

python3 - "$work" <<'PY_ARCHIVE'
from pathlib import Path
import shutil
import sys
from zipfile import ZipFile

work = Path(sys.argv[1])
name = "roomdesign-next-build.tar.gz"
with ZipFile(work / "artifact.zip") as archive:
    entry = archive.getinfo(name)
    if entry.file_size > 512 * 1024 * 1024:
        raise SystemExit("Next.js build exceeds size limit")
    with archive.open(entry) as source, (work / name).open("wb") as target:
        shutil.copyfileobj(source, target)
PY_ARCHIVE

printf '%s  %s\n' "$ROOM_DESIGN_NEXT_DIGEST" "$work/roomdesign-next-build.tar.gz" | sha256sum -c -
mkdir -p .next
tar --extract --gzip --no-same-owner --no-same-permissions --file "$work/roomdesign-next-build.tar.gz" --directory .next
test "$(cat .next/ROOM_DESIGN_RELEASE_SHA)" = "$source_sha"
test -s .next/BUILD_ID
