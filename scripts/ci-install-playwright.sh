#!/usr/bin/env bash
# A Debian package can disappear between a signed index fetch and install.
# Retry this exact setup once, never rendering or weakening verification.
set -euo pipefail
log=$(mktemp)
trap 'rm -f "$log"' EXIT
rc=0
"$@" >"$log" 2>&1 || rc=$?
cat "$log"
if (( rc == 0 )); then exit 0; fi
if ! grep -Eq 'Failed to fetch https://(archive|security)\.ubuntu\.com/ubuntu/pool/[^[:space:]]+\.deb[[:space:]]+404([[:space:]]|$)' "$log"; then
  exit "$rc"
fi
echo '::warning::An official Ubuntu package moved during setup; refreshing signed indexes and retrying the same Playwright install once.'
sudo apt-get -o Acquire::http::No-Cache=true -o Acquire::https::No-Cache=true -o APT::Update::Error-Mode=any update
"$@"
