#!/usr/bin/env bash
# Vickyzomine AI Classroom — start everything with one command (Mac / Linux).
#   ./start.sh            start (the first start downloads the app, about 1 GB)
#   ./start.sh --update   get the newest version
#   ./start.sh --rebuild  build from this folder instead of downloading
set -euo pipefail
cd "$(dirname "$0")"

say() { printf '\033[1;35m▸\033[0m %s\n' "$*"; }
warn() { printf '\033[1;33m!\033[0m %s\n' "$*"; }
die() { printf '\033[1;31m✗ %s\033[0m\n' "$*"; exit 1; }

say "Vickyzomine AI Classroom"

# 1. Docker
command -v docker >/dev/null 2>&1 || die "Docker is not installed. Install Docker Desktop from https://www.docker.com/products/docker-desktop/ and run this again."
if ! docker info >/dev/null 2>&1; then
  if [[ "$(uname)" == "Darwin" ]]; then
    say "Starting Docker Desktop…"
    open -a Docker 2>/dev/null || true
  fi
  for _ in $(seq 1 60); do docker info >/dev/null 2>&1 && break; sleep 2; done
  docker info >/dev/null 2>&1 || die "Docker is not running. Open Docker Desktop, wait for it to say 'running', then run this again."
fi

# 2. First-run settings (secrets are generated here and never leave this computer)
rand() { LC_ALL=C tr -dc 'A-Za-z0-9' </dev/urandom | head -c "${1:-40}"; }
# A copy lives in your home folder, so a freshly downloaded version finds the same
# settings (the database password and encryption key must not change).
KEEP="${VZ_HOME:-$HOME/.vickyzomine-classroom}"
if [[ ! -f .env.local && -f "$KEEP/env.local" ]]; then
  say "Using your saved settings from ${KEEP}…"
  cp "$KEEP/env.local" .env.local
fi
if [[ ! -f .env.local ]]; then
  say "Creating your private settings (.env.local)…"
  cat > .env.local <<EOF
# Vickyzomine AI Classroom — created by start.sh. Keep this file private.
VZ_HELPER_TOKEN=$(rand 40)
OPENMAIC_SECRET_KEY=$(rand 44)
PERSISTENCE_POSTGRES_PASSWORD=$(rand 24)
EOF
  chmod 600 .env.local
fi
cp vickyzomine.yml openmaic.yml   # always the current model setup (not edited by hand)
set -a; source .env.local; set +a
export PERSISTENCE_POSTGRES_PASSWORD

# Ports: use free ones and remember them in .env.local (another app may already use 3000).
port_busy() { (echo >"/dev/tcp/127.0.0.1/$1") >/dev/null 2>&1; }
remember() { grep -v "^$1=" .env.local > .env.local.tmp || true; echo "$1=$2" >> .env.local.tmp; mv .env.local.tmp .env.local; chmod 600 .env.local; }
PORT="${OPENMAIC_PORT:-3000}"
if port_busy "$PORT" && [[ -z "$(docker compose ps -q --status running openmaic 2>/dev/null)" ]]; then
  old=$PORT; while port_busy "$PORT"; do PORT=$((PORT + 1)); done
  warn "Port ${old} is used by another app, so the classroom will use ${PORT}."
  remember OPENMAIC_PORT "$PORT"
fi
export OPENMAIC_PORT="$PORT"
keep() { mkdir -p "$KEEP" && chmod 700 "$KEEP" && cp .env.local "$KEEP/env.local" && chmod 600 "$KEEP/env.local"; }
URL="http://localhost:${PORT}"

# 3. Subscription helper (Claude Code / Codex on this computer). Optional for API keys.
mkdir -p data
HELPER_PORT="${VZ_HELPER_PORT:-8796}"
if command -v node >/dev/null 2>&1; then
  if [[ -f data/vz-helper.pid ]] && kill -0 "$(cat data/vz-helper.pid)" 2>/dev/null; then
    kill "$(cat data/vz-helper.pid)" 2>/dev/null || true
    sleep 1
  fi
  if port_busy "$HELPER_PORT"; then
    while port_busy "$HELPER_PORT"; do HELPER_PORT=$((HELPER_PORT + 1)); done
    remember VZ_HELPER_PORT "$HELPER_PORT"
  fi
  say "Starting the subscription helper on port ${HELPER_PORT}…"
  VZ_HELPER_TOKEN="$VZ_HELPER_TOKEN" VZ_HELPER_PORT="$HELPER_PORT" \
    nohup node vz-helper/vz-helper.mjs >> data/vz-helper.log 2>&1 &
  echo $! > data/vz-helper.pid
else
  warn "Node.js not found: ChatGPT sign-in and API keys work, but 'Claude subscription' needs Node.js 18+ (https://nodejs.org)."
fi

export VZ_HELPER_URL="http://host.docker.internal:${HELPER_PORT}"
keep

# 4. The app: download the ready-made image (about 1 GB); build it here only if that fails.
#   ./start.sh --update   get the newest version
#   ./start.sh --rebuild  build from this folder instead of downloading
IMAGE="${VZ_IMAGE:-ghcr.io/jarviszomine/vickyzomine-classroom:latest}"
UP=(up -d --no-build)
if [[ "${1:-}" == "--rebuild" ]]; then
  say "Building the classroom on this computer (10–20 minutes, needs ~20 GB free)…"
  UP=(up -d --build)
elif [[ "${1:-}" == "--update" ]] || ! docker image inspect "$IMAGE" >/dev/null 2>&1; then
  say "Downloading the classroom (about 1 GB, first time only)…"
  if ! docker compose pull openmaic; then
    warn "Download failed, so the classroom will be built on this computer (10–20 minutes, needs ~20 GB free)."
    UP=(up -d --build)
  fi
fi
docker compose "${UP[@]}"

say "Waiting for the classroom to open…"
for _ in $(seq 1 120); do
  curl -fs "${URL}/api/health" >/dev/null 2>&1 && break
  sleep 3
done
curl -fs "${URL}/api/health" >/dev/null 2>&1 || die "The classroom did not start. See: docker compose logs openmaic"

say "Ready: ${URL}"
if [[ -n "${VZ_NO_BROWSER:-}" ]]; then :; elif command -v open >/dev/null 2>&1; then open "$URL"; elif command -v xdg-open >/dev/null 2>&1; then xdg-open "$URL"; fi
echo "To stop: ./stop.sh"
