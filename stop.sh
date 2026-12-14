#!/usr/bin/env bash
# Vickyzomine AI Classroom — stop the app and the helper. Your classes and profiles are kept.
cd "$(dirname "$0")"
docker compose stop
if [[ -f data/vz-helper.pid ]]; then
  kill "$(cat data/vz-helper.pid)" 2>/dev/null || true
  rm -f data/vz-helper.pid
fi
echo "Stopped. Start again with ./start.sh"
