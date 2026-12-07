#!/usr/bin/env bash
# Stop the Kokoro container and the Docker VM. Data stays on the Samsung drive.
set -euo pipefail
source "$(dirname "$0")/env.sh"
docker stop kokoro >/dev/null 2>&1 || true
colima stop
