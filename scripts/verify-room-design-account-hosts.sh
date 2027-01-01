#!/bin/sh
set -eu
data_dir="$1"

auth_route_probe='{"email":"regional-host-check@example.invalid","password":"synthetic-route-check"}'
test "$(curl --silent --show-error --max-time 15 --output /dev/null --write-out '%{http_code}' -H 'Content-Type: application/json' --data "$auth_route_probe" https://roomdesign.norrmobler.ru/api/auth/login)" = "401"
if test -e "$data_dir/.regional-legacy-disabled"; then
  test "$(curl --silent --show-error --max-time 15 --output /dev/null --write-out '%{http_code}' -H 'Content-Type: application/json' --data "$auth_route_probe" https://roomdesign.com.ru/api/auth/login)" = "403"
fi
