#!/bin/sh
set -eu
umask 077

config="$(readlink -f /etc/nginx/sites-enabled/roomdesign-norr-configurator)"
case "$config" in
  /etc/nginx/sites-available/roomdesign-norr-configurator|/etc/nginx/sites-enabled/roomdesign-norr-configurator) ;;
  *) echo "Unexpected NORR configuration path" >&2; exit 1 ;;
esac
backup="$1"
permissions="$(sudo -n stat -c %a "$config")"
owner="$(sudo -n stat -c %u "$config")"
group="$(sudo -n stat -c %g "$config")"
staged="$(sudo -n mktemp /etc/nginx/.roomdesign-norr-mega.XXXXXX)"
restore_config() {
  sudo -n install -m "$permissions" -o "$owner" -g "$group" "$backup" "$staged"
  sudo -n mv -T "$staged" "$config"
  sudo -n nginx -t
  sudo -n systemctl reload nginx
}
active=0
candidate=""
cleanup() {
  result=$?
  trap - EXIT INT TERM
  if [ "$active" = 1 ]; then restore_config; fi
  sudo -n rm -f "$staged"
  if [ -n "$candidate" ]; then rm -f "$candidate"; fi
  exit "$result"
}
trap cleanup EXIT
trap 'exit 1' INT TERM
if [ "${2:-}" = restore ]; then
  test -s "$backup"
  restore_config
  exit
fi

candidate="$(mktemp)"
sudo -n cat "$config" > "$backup"
python3 - "$backup" "$candidate" <<'PY'
from pathlib import Path
import sys

original = Path(sys.argv[1]).read_text()
anchor = "location = /room-design-planner/view {"
mega_marker = "# MEGA furniture configurator"
vankov_marker = "# VANKOV furniture configurator"
if "server_name configurator.norrmobler.ru;" not in original or original.count(anchor) != 1:
    raise SystemExit("Unexpected active NORR server configuration")

proxy = """        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-Host $host;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_pass http://127.0.0.1:3000;"""
origin = '        if ($http_origin !~ "^(|https://configurator[.]norrmobler[.]ru)$") { return 403; }'
mega_routes = [
    ("= /catalog/configurator/saloni", proxy),
    ("= /room-design-planner/saloni", proxy),
    ("= /api/saloni-configurator/quote", origin + "\n" + proxy),
    (r"~ ^/catalog/products/saloni/[a-z0-9-]+$", proxy),
    ("^~ /saloni-configurator/", proxy),
    ("^~ /brands/saloni/", proxy),
]
vankov_routes = [
    ("= /catalog/configurator/vankov", proxy),
    ("= /room-design-planner/vankov", proxy),
    ("= /api/vankov-configurator/quote", origin + "\n" + proxy),
    ("^~ /vankov-configurator/", proxy),
]
for marker, routes in ((mega_marker, mega_routes), (vankov_marker, vankov_routes)):
    if marker in original:
        continue
    section = "\n\n    ".join(f"location {rule} {{\n{body}\n    }}" for rule, body in routes)
    original = original.replace(anchor, f"{marker}\n    {section}\n\n    {anchor}", 1)
Path(sys.argv[2]).write_text(original)
PY
sudo -n install -m "$permissions" -o "$owner" -g "$group" "$candidate" "$staged"
rm -f "$candidate"
sudo -n cmp -s "$config" "$backup"
active=1
sudo -n mv -T "$staged" "$config"
sudo -n nginx -t
sudo -n systemctl reload nginx
active=0
