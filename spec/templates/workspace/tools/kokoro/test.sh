#!/usr/bin/env bash
# Generate a test MP3 from the Kokoro API. Output: $K/test-output/api_test.mp3
set -euo pipefail
source "$(dirname "$0")/env.sh"
mkdir -p "$K/test-output"
code=$(curl -s -o "$K/test-output/api_test.mp3" -w "%{http_code}" \
  -H "Content-Type: application/json" \
  -d '{"model":"kokoro","input":"Hello from Delivery Pilot. Kokoro is running in Docker.","voice":"af_heart","response_format":"mp3"}' \
  http://localhost:8880/v1/audio/speech)
[ "$code" = "200" ] && echo "OK: $K/test-output/api_test.mp3" || { echo "FAILED: HTTP $code"; exit 1; }
