#!/usr/bin/env bash
set -euo pipefail

# Rebuild and restart NLAMS Docker containers cleanly after editing code on the VPS.
# Usage:
#   ./scripts/vps-redeploy.sh            # uses host Nginx/proxy -> 127.0.0.1:3005
#   ./scripts/vps-redeploy.sh --proxy    # also runs built-in Caddy HTTPS for nlams.hexx.in

PROFILE_ARGS=()
if [[ "${1:-}" == "--proxy" ]]; then
  PROFILE_ARGS=(--profile proxy)
fi

if [[ ! -f ".env" ]]; then
  echo "[error] Missing .env file. Copy .env.example to .env and fill SMTP/GROQ/JWT secrets first." >&2
  exit 1
fi

echo "[nlams-vps] Rebuilding and restarting containers..."
docker compose "${PROFILE_ARGS[@]}" up -d --build --remove-orphans

echo "[nlams-vps] Active container status:"
docker compose "${PROFILE_ARGS[@]}" ps
