#!/usr/bin/env bash
# DocBridge — start API (:8080) and PWA (:4200) together. Ctrl+C stops both.
set -uo pipefail

cd "$(dirname "$0")"

if [ ! -f backend/.env ]; then
  echo "backend/.env missing — running ./setup.sh first"
  ./setup.sh || exit 1
fi

if lsof -ti:8080 >/dev/null 2>&1; then
  echo "✘ port 8080 already in use — stop it first: lsof -ti:8080 | xargs kill"
  exit 1
fi
if lsof -ti:4200 >/dev/null 2>&1; then
  echo "✘ port 4200 already in use — stop it first: lsof -ti:4200 | xargs kill"
  exit 1
fi

echo "→ API  http://127.0.0.1:8080"
php -S 127.0.0.1:8080 -t backend/public backend/public/index.php &
API_PID=$!

cleanup() {
  kill "$API_PID" 2>/dev/null || true
  wait "$API_PID" 2>/dev/null || true
}
trap cleanup EXIT INT TERM

sleep 1
echo "→ PWA  http://localhost:4200   (Ctrl+C to stop both)"
npm --prefix frontend start
