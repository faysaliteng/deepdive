#!/bin/bash
# Builds the Linux helper for both processors: build/computer-helper-linux/<arch>/akron-linux-helper.
# Needs Go 1.26 or newer and nothing else; it works on a Mac, on Windows and on Linux, because the program uses no C library.
#   scripts/build-helper-linux.sh [x64] [arm64]     (default: both)
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
go="${GO:-go}"
command -v "$go" >/dev/null 2>&1 || { echo "Go is needed to build the Linux helper: https://go.dev/dl/" >&2; exit 1; }
cd "$root/native/computer-helper-linux/helper"
for arch in "${@:-x64 arm64}"; do for a in $arch; do
  case "$a" in x64) goarch=amd64 ;; arm64) goarch=arm64 ;; *) echo "unknown processor: $a (x64 or arm64)" >&2; exit 2 ;; esac
  out="$root/build/computer-helper-linux/$a/akron-linux-helper"
  mkdir -p "$(dirname "$out")"
  CGO_ENABLED=0 GOOS=linux GOARCH="$goarch" GOFLAGS=-mod=readonly "$go" build -trimpath -buildvcs=false -ldflags "-s -w -buildid=" -o "$out" .
  chmod 755 "$out"
  echo "$out"
done; done
