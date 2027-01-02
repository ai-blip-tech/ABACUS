set -eu
price_file="$HOME/.room-design-configurator-prices-$EXPECTED_RELEASE_SHA"
test -s "$price_file"
export ROOM_DESIGN_CALIA_ITALIA_PRICES="$(sed -n '1p' "$price_file")"
export ROOM_DESIGN_CALIA_CONFIGURATOR_PRICES="$(sed -n '2p' "$price_file")"
export ROOM_DESIGN_SALONI_PRICES="$(sed -n '3p' "$price_file")"
export ROOM_DESIGN_GIOVANNETTI_PRICES="$(sed -n '4p' "$price_file")"
export ROOM_DESIGN_WENDELBO_PRICES="$(sed -n '5p' "$price_file")"
rm -f "$price_file"
cd ~/ABACUS

live_dir="$(pwd)"
previous_sha="$(git rev-parse HEAD)"
env_file="$live_dir/.env"
env_backup=""
echo "PRODUCTION_SHA_BEFORE=${previous_sha}"
pm2 describe roomdesign
curl --fail --silent --show-error http://127.0.0.1:3000/api/health >/dev/null

# Fail closed unless a fresh, verified backup matches the running code.
python3 - "$HOME/room-design-backups" "$previous_sha" <<'PY'
from pathlib import Path
import sys, time
reports = sorted(Path(sys.argv[1]).glob("predeploy-*/REPORT.txt"), key=lambda p:p.stat().st_mtime, reverse=True)
if not reports:
    raise SystemExit("Missing verified production backup")
report = reports[0]
fields = dict(line.split("=",1) for line in report.read_text().splitlines() if "=" in line)
if fields.get("status") != "PASSED" or fields.get("production_sha") != sys.argv[2] or time.time()-report.stat().st_mtime > 3600:
    raise SystemExit("Backup is failed, stale, or belongs to a different production version")
print("FRESH_BACKUP_GATE=PASSED")
PY
command -v pdfinfo >/dev/null
command -v pdftoppm >/dev/null

# Free build space before Git needs to create any lock or temporary
# files. The active .next, application data and verified backups are
# deliberately outside this disposable-artifact allowlist.
python3 - "$live_dir" <<'PY'
from pathlib import Path
import shutil
import sys

live = Path(sys.argv[1]).resolve()
parent = live.parent

def remove(target: Path, expected_parent: Path) -> None:
    resolved = target.resolve()
    if resolved.parent != expected_parent or not resolved.is_dir():
        raise SystemExit(f"Refusing unsafe build cleanup target: {resolved}")
    shutil.rmtree(resolved)
    print(f"REMOVED_OLD_BUILD={resolved.name}")

stale_lock = live / ".git" / "index.lock"
if stale_lock.is_file():
    stale_lock.unlink()
    print("REMOVED_STALE_GIT_LOCK=index.lock")

rollbacks = sorted(
    (path for path in live.glob(".next.rollback-*") if path.is_dir()),
    key=lambda path: path.stat().st_mtime,
    reverse=True,
)
for path in rollbacks[2:]:
    remove(path, live)

for pattern in (".next.failed-*", ".next.candidate-*"):
    for path in live.glob(pattern):
        if path.is_dir():
            remove(path, live)

for path in parent.glob("ABACUS-release-*"):
    if path.is_dir():
        remove(path, parent)
PY
echo "RESOURCE_SNAPSHOT_AFTER_EARLY_BUILD_ROTATION"
df -h . || true

git status --short
test -z "$(git status --porcelain -- . ':(exclude)package-lock.json' ':(exclude)next-env.d.ts' ':(exclude).next.rollback-*' ':(exclude).next.failed-*' ':(exclude)roomdesign')"
git restore --source=HEAD -- package-lock.json next-env.d.ts
git fetch origin main
test "$(git rev-parse origin/main)" = "${{ github.sha }}"

# The live .next directory and verified production backups are never
# touched here. Rotate only disposable build artifacts left by old
# or interrupted deployments, keeping the two newest rollback builds.
python3 - "$live_dir" <<'PY'
from pathlib import Path
import shutil
import sys

live = Path(sys.argv[1]).resolve()
parent = live.parent

def remove(target: Path, expected_parent: Path) -> None:
    resolved = target.resolve()
    if resolved.parent != expected_parent or not resolved.is_dir():
        raise SystemExit(f"Refusing unsafe build cleanup target: {resolved}")
    shutil.rmtree(resolved)
    print(f"REMOVED_OLD_BUILD={resolved.name}")

rollbacks = sorted(
    (path for path in live.glob(".next.rollback-*") if path.is_dir()),
    key=lambda path: path.stat().st_mtime,
    reverse=True,
)
for path in rollbacks[2:]:
    remove(path, live)

for pattern in (".next.failed-*", ".next.candidate-*"):
    for path in live.glob(pattern):
        if path.is_dir():
            remove(path, live)

for path in parent.glob("ABACUS-release-*"):
    if path.is_dir():
        remove(path, parent)
PY
echo "RESOURCE_SNAPSHOT_AFTER_BUILD_ROTATION"
df -h . || true

release_sha="$(git rev-parse origin/main)"
release_dir="../ABACUS-release-${release_sha}-$(date +%Y%m%d%H%M%S)"
test "$release_sha" = "$EXPECTED_RELEASE_SHA"
rollback_dir=""
rollback_dependencies=""
live_process_stopped=0
rollback_catalog_snapshot=""
norr_mega_routes_backup=""
catalog_snapshot_replaced=0
candidate_pid=""
cabinet_previous_revision=""
cabinet_revision=""
cabinet_library_switched=0
echo "PRODUCTION_SHA_CANDIDATE=${release_sha}"
test ! -e "$release_dir"
mkdir "$release_dir"

cleanup_candidate() {
  if [ -n "$candidate_pid" ]; then
    kill "$candidate_pid" 2>/dev/null || true
    wait "$candidate_pid" 2>/dev/null || true
    candidate_pid=""
  fi
}

select_cabinet_revision() {
  pointer="$(mktemp "$cabinet_library/versions/.current-XXXXXX")"
  printf '%s\n' "$1" > "$pointer"
  mv -f "$pointer" "$cabinet_library/versions/current"
}

cleanup_release_dir() {
  python3 - "$live_dir" "$release_dir" <<'PY'
from pathlib import Path
import shutil
import sys

live = Path(sys.argv[1]).resolve()
target = (live / sys.argv[2]).resolve()
if target.parent != live.parent or not target.name.startswith("ABACUS-release-"):
    raise SystemExit(f"Refusing unsafe release cleanup target: {target}")
if target.is_dir():
    shutil.rmtree(target)
    print(f"REMOVED_RELEASE_BUILD={target.name}")
PY
}

# The staged Saloni payload can be a delta. Next and PM2 must receive
# the complete validated table, including after a rollback.
load_saloni_prices() {
  ROOM_DESIGN_SALONI_PRICES="$(sed -n 's/^ROOM_DESIGN_SALONI_PRICES=//p' "$env_file")"
  test -n "$ROOM_DESIGN_SALONI_PRICES"
  export ROOM_DESIGN_SALONI_PRICES
}

rollback_release() {
  result=$?
  trap - ERR INT TERM
  cleanup_candidate
  cd "$live_dir"
  if [ -n "$norr_mega_routes_backup" ] && [ -s "$norr_mega_routes_backup" ]; then
    sh scripts/install-norr-mega-routes.sh "$norr_mega_routes_backup" restore || echo "NORR_MEGA_ROUTES_ROLLBACK=failed" >&2
  fi
  if [ "$cabinet_library_switched" = "1" ]; then
    select_cabinet_revision "$cabinet_previous_revision"
  fi
  if [ -n "$env_backup" ] && [ -f "$env_backup" ]; then
    cp "$env_backup" "$env_file"
    load_saloni_prices
    echo "PRODUCTION_ENV_RESTORED=${env_backup}"
  fi
  if [ "$catalog_snapshot_replaced" = "1" ]; then
    pm2 stop roomdesign
    if [ -n "$rollback_catalog_snapshot" ]; then
      mv -f "$rollback_catalog_snapshot" "$live_catalog_snapshot"
    else
      rm -f "$live_catalog_snapshot"
    fi
  fi
  git reset --keep "$previous_sha"
  if [ -n "$rollback_dependencies" ] && [ -d "$rollback_dependencies" ]; then
    if [ -e node_modules ]; then
      mv node_modules "$release_dir/.node_modules.failed"
    fi
    mv "$rollback_dependencies" node_modules
    echo "PRODUCTION_DEPENDENCIES_RESTORED=yes"
  fi
  if [ -n "$rollback_dir" ] && [ -d "$rollback_dir" ]; then
    if [ -d .next ]; then
      failed_dir=".next.failed-${release_sha}-$(date +%Y%m%d%H%M%S)"
      mv .next "$failed_dir"
      echo "FAILED_CANDIDATE_PRESERVED=${failed_dir}"
    fi
    mv "$rollback_dir" .next
    live_process_stopped=1
  fi
  if [ "$live_process_stopped" = "1" ]; then
    pm2 restart roomdesign --update-env
    curl --fail --silent --show-error --retry 20 --retry-delay 2 --retry-connrefused http://127.0.0.1:3000/api/health >/dev/null || true
  fi
  cleanup_release_dir
  echo "PRODUCTION_SOURCE_ROLLED_BACK=$previous_sha"
  exit "$result"
}
trap rollback_release ERR INT TERM

test -f "$env_file"
data_dir="$live_dir/data"
test -d "$data_dir"
test -f "$data_dir/room-design.sqlite"
test "$(python3 -c 'import os,sys; print(os.path.realpath(sys.argv[1]))' "$data_dir")" = "$data_dir"
env_backup_root="$HOME/room-design-env-backups"
mkdir -p "$env_backup_root"
env_backup="$env_backup_root/env-pre-ono-${previous_sha}-$(date +%Y%m%d%H%M%S)"
cp "$env_file" "$env_backup"
chmod 600 "$env_backup"
# Use the already verified Linux decoder. A hash mismatch stops
# before live build promotion, never silently selects another tool.
converter_source="$HOME/room-dwg-preflight-j9Iklx/libredwg-0.14/programs/dwg2dxf"
echo "27c48be5a5e155f0507a49270767ec28b221929621e1fe5ead5dcc485458e836  $converter_source" | sha256sum -c -
converter_dir="$HOME/room-design-tools/dwg2dxf-0.14-templatefix-v1"
if [ ! -d "$converter_dir" ]; then
  mkdir -p "$converter_dir"
  chmod 700 "$converter_dir"
  cp "$converter_source" "$converter_dir/dwg2dxf.bin"
  chmod 500 "$converter_dir/dwg2dxf.bin"
  git show "$release_sha:scripts/cad/dwg2dxf-linux-wrapper.sh" > "$converter_dir/dwg2dxf"
  chmod 500 "$converter_dir/dwg2dxf"
fi
echo "27c48be5a5e155f0507a49270767ec28b221929621e1fe5ead5dcc485458e836  $converter_dir/dwg2dxf.bin" | sha256sum -c -
git show "$release_sha:scripts/cad/dwg2dxf-linux-wrapper.sh" | cmp - "$converter_dir/dwg2dxf"
install_vankov="$(git show "$release_sha:scripts/install-vankov-assets.sh")"
bash -c "$install_vankov"
unset ROOM_DESIGN_VANKOV_BUNDLE_KEY ROOM_DESIGN_VANKOV_BUNDLE_URL
install_giovannetti="$(git show "$release_sha:scripts/install-giovannetti-assets.sh")"
bash -c "$install_giovannetti"
unset ROOM_DESIGN_GIOVANNETTI_BUNDLE_KEY ROOM_DESIGN_GIOVANNETTI_BUNDLE_URL
prepare_env_script="$(git show "$release_sha:scripts/prepare-production-env.py")"
printf '%s\n' "$prepare_env_script" | python3 - "$env_file" "$data_dir" "$converter_dir/dwg2dxf" "$release_sha"
chmod 600 "$env_file"
grep -qxF "ROOM_DESIGN_VANKOV_DATA_DIR=$HOME/roomdesign-assets/vankov-6355a6b80622" "$env_file"
grep -qxF "ROOM_DESIGN_VANKOV_CONFIGURATOR_ENABLED=1" "$env_file"
load_saloni_prices
grep -qx "ROOM_DESIGN_DATA_DIR=$data_dir" "$env_file"
grep -qx 'OPENAI_TEXT_MODEL=gpt-6.1-sol' "$env_file"
grep -qx 'NEXT_PUBLIC_ONO_V2_ENABLED=true' "$env_file"
grep -qx 'ONO_V2_ENABLED=true' "$env_file"
echo "ONO_RELEASE_ENVIRONMENT=prepared-enabled"

python3 - /home/codex/roomdesign-assets/floor-coverings-20261120 <<'PY'
import hashlib, json, sys
from pathlib import Path
root=Path(sys.argv[1])
preview='preview/WoodFloor042.jpg'
web=json.loads((root/'WEB-MANIFEST.json').read_text())
assert hashlib.sha256((root/preview).read_bytes()).hexdigest()==web[preview], 'Parquet asset integrity failure'
assert (root/'surface-catalog-approved-v2.json').is_file()
print('PARQUET_RELEASE_ASSETS=verified')
PY

git archive "$release_sha" | tar -x -C "$release_dir"
cp "$env_file" "$release_dir/.env"

cd "$release_dir"
sh scripts/room-design-planner-archive-tool.sh
if [ -d .next/room-design-planner-tools/archive ]; then
  mv .next/room-design-planner-tools/archive .planner-archive-candidate
fi
npm ci
ROOM_DESIGN_DATA_DIR="$(pwd)/isolated-unit-data" npm run test:unit
ROOM_DWG_CONVERTER="$converter_dir/dwg2dxf" node --no-experimental-strip-types --import ./scripts/register-test-typescript.mjs scripts/cad/converter-server-smoke.mjs "$HOME/room-dwg-preflight-j9Iklx/libredwg-0.14/test/test-data/2004/Line.dwg"
echo "RESOURCE_SNAPSHOT_BEFORE_BUILD"
free -h || true
df -h . || true
sh scripts/install-room-design-next-build.sh "$release_sha"
sh scripts/install-room-design-planner-build.sh "$release_sha"
unset PLANNER_BUILD_TOKEN
if [ -d .planner-archive-candidate ]; then
  mv .planner-archive-candidate .next/room-design-planner-tools/archive
fi
node scripts/room-design-planner-converter-smoke.mjs
test -f .next/BUILD_ID

cabinet_library="$data_dir/storage/cabinet-library"
if [ ! -s "$cabinet_library/versions/current" ]; then
  ROOM_DESIGN_DATA_DIR="$data_dir" node .next/room-design-planner-tools/import-cabinet-supplier.mjs
fi
cabinet_previous_revision="$(cat "$cabinet_library/versions/current")"
cabinet_revision="$(ROOM_DESIGN_DATA_DIR="$data_dir" node .next/room-design-planner-tools/import-cabinet-supplier.mjs --stage-sonorous-update)"
printf '%s\n' "$cabinet_revision" | grep -Eq '^[a-f0-9]{64}$'
candidate_cabinet_versions="isolated-smoke-data/storage/cabinet-library/versions"
mkdir -p "$candidate_cabinet_versions"
ln -s "$cabinet_library/versions/$cabinet_revision" "$candidate_cabinet_versions/$cabinet_revision"
printf '%s\n' "$cabinet_revision" > "$candidate_cabinet_versions/current"

catalog_snapshot_rel=storage/public-furniture-catalog-v1.json
live_catalog_snapshot="$data_dir/$catalog_snapshot_rel"
candidate_catalog_snapshot="$(pwd)/isolated-smoke-data/$catalog_snapshot_rel"
if [ -s "$live_catalog_snapshot" ]; then
  cp "$live_catalog_snapshot" "$candidate_catalog_snapshot"
fi
if [ -s "$data_dir/storage/cabinet-euro-rate.json" ]; then
  cp "$data_dir/storage/cabinet-euro-rate.json" isolated-smoke-data/storage/cabinet-euro-rate.json
fi

candidate_port=3901
ROOM_DESIGN_REGIONAL_ACCOUNT_SITE="" ROOM_DESIGN_DATA_DIR="$(pwd)/isolated-smoke-data" PORT="$candidate_port" ./node_modules/.bin/next start >candidate.log 2>&1 &
candidate_pid=$!
curl --fail --silent --show-error --retry 30 --retry-delay 2 --retry-connrefused "http://127.0.0.1:${candidate_port}/api/health" >/dev/null
curl --fail --silent --show-error "http://127.0.0.1:${candidate_port}/" >/dev/null
curl --fail --silent --show-error "http://127.0.0.1:${candidate_port}/account" >/dev/null
curl --fail --silent --show-error "http://127.0.0.1:${candidate_port}/api/it/config" | grep -q '"enabled":true'
MEASURE_SMOKE_BASE="http://127.0.0.1:${candidate_port}" node --no-experimental-strip-types --import ./scripts/register-test-typescript.mjs scripts/measured-plan-local-smoke.mjs
MEASURE_SMOKE_BASE="http://127.0.0.1:${candidate_port}" node --no-experimental-strip-types --import ./scripts/register-test-typescript.mjs scripts/partition-plan-local-smoke.mjs
PLANNING_SMOKE_BASE="http://127.0.0.1:${candidate_port}" node --no-experimental-strip-types --import ./scripts/register-test-typescript.mjs scripts/planning-plan-local-smoke.mjs
curl --fail --silent --show-error "http://127.0.0.1:${candidate_port}/planning-plan" >/dev/null
ROOM_DESIGN_CHECK_CABINET_LIBRARY=1 ROOM_DESIGN_CABINET_REVISION="$cabinet_revision" node scripts/room-design-planner-http-smoke.mjs "http://127.0.0.1:${candidate_port}"
FLOOR_SMOKE_BASE="http://127.0.0.1:${candidate_port}" node --no-experimental-strip-types --import ./scripts/register-test-typescript.mjs scripts/floor-covering-release-smoke.mjs
WALL_RELEASE_SMOKE_BASE="http://127.0.0.1:${candidate_port}" node --no-experimental-strip-types --import ./scripts/register-test-typescript.mjs scripts/wall-decoration-preview-smoke.mjs
node scripts/public-catalog-release-smoke.mjs "http://127.0.0.1:${candidate_port}"
node scripts/calia-italia-release-smoke.mjs "http://127.0.0.1:${candidate_port}"
node scripts/wendelbo-release-smoke.mjs "http://127.0.0.1:${candidate_port}"
node scripts/cattelan-italia-release-smoke.mjs "http://127.0.0.1:${candidate_port}"
node scripts/calia-configurator-release-smoke.mjs "http://127.0.0.1:${candidate_port}"
node scripts/saloni-configurator-release-smoke.mjs "http://127.0.0.1:${candidate_port}"
node scripts/vankov-configurator-release-smoke.mjs "http://127.0.0.1:${candidate_port}"
node scripts/giovannetti-configurator-release-smoke.mjs "http://127.0.0.1:${candidate_port}"
for asset in \
  /catalog-brand-photos/giovannetti/anfibio-cover.webp \
  /giovannetti-configurator/models/gio-anfibio-sofa-6-3-closed-roll.glb \
  /giovannetti-configurator/swatches/funny-1001.webp; do
  headers="$(curl -fsSI -H 'Host: roomdesign.com.ru' "http://127.0.0.1:${candidate_port}$asset")"
  if ! grep -qi '^x-room-design-asset-source: s3-petersburg' <<< "$headers"; then
    echo "GIOVANNETTI_S3_ASSET_FAILED=$asset" >&2
    exit 1
  fi
  echo "GIOVANNETTI_S3_ASSET_VERIFIED=$asset"
done
cleanup_candidate
test -s "$candidate_catalog_snapshot"
mkdir -p "$(dirname "$live_catalog_snapshot")"
staged_catalog_snapshot="$live_catalog_snapshot.candidate-$release_sha"
install -m 600 "$candidate_catalog_snapshot" "$staged_catalog_snapshot"

cd "$live_dir"
git merge --ff-only "$release_sha"
candidate_dir=".next.candidate-${release_sha}"
test ! -e "$candidate_dir"
mv "$release_dir/.next" "$candidate_dir"
if ! git diff --quiet "$previous_sha" "$release_sha" -- package-lock.json; then
  test -d "$release_dir/node_modules"
  test -d node_modules
  rollback_dependencies="node_modules.rollback-${release_sha}-$(date +%Y%m%d%H%M%S)"
  test ! -e "$rollback_dependencies"
  live_process_stopped=1
  pm2 stop roomdesign
  mv node_modules "$rollback_dependencies"
  mv "$release_dir/node_modules" node_modules
  node -e 'require.resolve("@aws-sdk/client-s3")'
  echo "PRODUCTION_DEPENDENCIES_PROMOTED=yes"
fi
rollback_dir=".next.rollback-${previous_sha}-$(date +%Y%m%d%H%M%S)"
test ! -e "$rollback_dir"
mv .next "$rollback_dir"
mv "$candidate_dir" .next
if [ -f "$live_catalog_snapshot" ]; then
  rollback_catalog_snapshot="$(mktemp "$live_catalog_snapshot.rollback-XXXXXX")"
  install -m 600 "$live_catalog_snapshot" "$rollback_catalog_snapshot"
fi
catalog_snapshot_replaced=1
mv -f "$staged_catalog_snapshot" "$live_catalog_snapshot"
if [ "$cabinet_revision" != "$cabinet_previous_revision" ]; then
  test "$(cat "$cabinet_library/versions/current")" = "$cabinet_previous_revision"
  cabinet_library_switched=1
  select_cabinet_revision "$cabinet_revision"
fi

pm2 restart roomdesign --update-env
curl --fail --silent --show-error --retry 20 --retry-delay 2 --retry-connrefused http://127.0.0.1:3000/api/health >/dev/null
curl --fail --silent --show-error http://127.0.0.1:3000/ >/dev/null
curl --fail --silent --show-error http://127.0.0.1:3000/account >/dev/null
sh scripts/verify-room-design-account-hosts.sh "$data_dir"
curl --fail --silent --show-error http://127.0.0.1:3000/measured-plan >/dev/null
curl --fail --silent --show-error http://127.0.0.1:3000/partition-plan >/dev/null
curl --fail --silent --show-error http://127.0.0.1:3000/planning-plan >/dev/null
test "$(curl --silent --output /dev/null --write-out '%{http_code}' http://127.0.0.1:3000/api/projects/release-auth-check/planning-plan)" = "401"
test "$(curl --silent --output /dev/null --write-out '%{http_code}' http://127.0.0.1:3000/api/projects/release-auth-check/planning-plan/print)" = "401"
test "$(curl --silent --request POST --output /dev/null --write-out '%{http_code}' http://127.0.0.1:3000/api/projects/release-auth-check/planning-plan/cad-file)" = "401"
test "$(curl --silent --request POST --output /dev/null --write-out '%{http_code}' http://127.0.0.1:3000/api/projects/release-auth-check/planning-plan/generate)" = "404"
test "$(curl --silent --output /dev/null --write-out '%{http_code}' http://127.0.0.1:3000/api/projects/release-auth-check/partition-plan)" = "401"
test "$(curl --silent --output /dev/null --write-out '%{http_code}' http://127.0.0.1:3000/api/projects/release-auth-check/partition-plan/print)" = "401"
test "$(curl --silent --output /dev/null --write-out '%{http_code}' http://127.0.0.1:3000/api/projects/release-auth-check/measured-plan)" = "401"
curl --fail --silent --show-error http://127.0.0.1:3000/api/it/config | grep -q '"enabled":true'

curl --fail --silent --show-error http://127.0.0.1:3000/planning-walls >/dev/null
curl --fail --silent --show-error http://127.0.0.1:3000/wall-elevations/print >/dev/null
curl --fail --silent --show-error http://127.0.0.1:3000/materials/decaro/decaro_engineering_d008.png >/dev/null
curl --fail --silent --show-error http://127.0.0.1:3000/planning-floor-2 >/dev/null
curl --fail --silent --show-error http://127.0.0.1:3000/floor-layout/print >/dev/null
test "$(curl --silent --output /dev/null --write-out '%{http_code}' http://127.0.0.1:3000/api/projects/release-auth-check/floor-2)" = "401"
test "$(curl --silent --output /dev/null --write-out '%{http_code}' http://127.0.0.1:3000/api/floor-parquet/WoodFloor032/Color)" = "401"
ROOM_DESIGN_CHECK_CABINET_LIBRARY=1 ROOM_DESIGN_CABINET_REVISION="$cabinet_revision" node scripts/room-design-planner-http-smoke.mjs http://127.0.0.1:3000

ROOM_DESIGN_CHECK_CABINET_LIBRARY=1 ROOM_DESIGN_CABINET_REVISION="$cabinet_revision" node scripts/room-design-planner-http-smoke.mjs https://roomdesign.com.ru
node scripts/public-catalog-release-smoke.mjs https://roomdesign.com.ru
node scripts/calia-italia-release-smoke.mjs https://roomdesign.com.ru
node scripts/wendelbo-release-smoke.mjs https://roomdesign.com.ru
node scripts/cattelan-italia-release-smoke.mjs https://roomdesign.com.ru
node scripts/calia-configurator-release-smoke.mjs https://roomdesign.com.ru https://configurator.norrmobler.ru

mkdir -p "$HOME/room-design-server-backups"
norr_mega_routes_backup="$(mktemp "$HOME/room-design-server-backups/norr-mega-${release_sha}.XXXXXX")"
sh scripts/install-norr-mega-routes.sh "$norr_mega_routes_backup"
node scripts/saloni-configurator-release-smoke.mjs https://roomdesign.com.ru https://configurator.norrmobler.ru
node scripts/vankov-configurator-release-smoke.mjs

production_html="$(curl --fail --silent --show-error http://127.0.0.1:3000/)"
production_css="$(printf '%s' "$production_html" | grep -oE '/_next/static/[^\" ]+\.css' | sort -u | while IFS= read -r asset; do curl --fail --silent --show-error "http://127.0.0.1:3000${asset}"; done)"
printf '%s' "$production_css" | grep -q '\.material-tool'
printf '%s' "$production_css" | grep -q '\.material-brush-trigger'

if [ -n "$rollback_catalog_snapshot" ]; then
  rm -f "$rollback_catalog_snapshot"
fi
trap - ERR INT TERM
if [ -n "$rollback_dependencies" ] && [ -d "$rollback_dependencies" ]; then
  mv "$rollback_dependencies" "$release_dir/.node_modules.previous"
fi
cleanup_release_dir
echo "ROLLBACK_BUILD=${rollback_dir}"
echo "ROLLBACK_ENV=${env_backup}"
echo "ONO_SERVER_STATE=enabled"
echo "PRODUCTION_SHA_AFTER=$(git rev-parse HEAD)"
pm2 describe roomdesign
