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
# A mirror can also replace an index after publishing its signed metadata.
# Only the specific Ubuntu repository fetch failures below permit a retry.
if grep -Eq 'Failed to fetch https://(archive|security)\.ubuntu\.com/ubuntu/pool/[^[:space:]]+\.deb[[:space:]]+404([[:space:]]|$)' "$log"; then
  reason='An official Ubuntu package moved during setup'
elif grep -Eq 'Failed to fetch https://(archive|security)\.ubuntu\.com/ubuntu/dists/[^[:space:]]+/binary-[^/[:space:]]+/Packages(\.[a-z0-9]+)?[[:space:]]+File has unexpected size \([0-9]+ != [0-9]+\)\. Mirror sync in progress\?' "$log"; then
  reason='An official Ubuntu mirror served a mismatched package index'
else
  exit "$rc"
fi
echo "::warning::$reason; refreshing signed indexes and retrying the same Playwright install once."
sudo apt-get -o Acquire::http::No-Cache=true -o Acquire::https::No-Cache=true -o APT::Update::Error-Mode=any update
"$@"
