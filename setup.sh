#!/usr/bin/env bash
# DocBridge — one-shot setup. Safe to run repeatedly.
set -uo pipefail

cd "$(dirname "$0")"
ROOT="$PWD"
ok()   { printf "\033[32m✔ %s\033[0m\n" "$1"; }
warn() { printf "\033[33m! %s\033[0m\n" "$1"; }
fail() { printf "\033[31m✘ %s\033[0m\n" "$1"; exit 1; }

echo "DocBridge setup — $ROOT"
echo

# --- prerequisites -------------------------------------------------
command -v php >/dev/null 2>&1 || fail "PHP not found. Install PHP 8.2+ (e.g. brew install php)."
command -v node >/dev/null 2>&1 || fail "Node.js not found. Install Node 20+ (https://nodejs.org)."
command -v npm >/dev/null 2>&1 || fail "npm not found (ships with Node.js)."

php -r 'exit(version_compare(PHP_VERSION, "8.2", "<") ? 1 : 0);' \
  || fail "PHP $(php -r 'echo PHP_VERSION;') is too old — 8.2+ required."
ok "PHP $(php -r 'echo PHP_VERSION;')"

NODE_MAJOR=$(node -p 'process.versions.node.split(".")[0]')
[ "$NODE_MAJOR" -ge 18 ] || fail "Node $NODE_MAJOR is too old — 18+ required (20+ recommended)."
ok "Node $(node -v)"

for ext in pdo_sqlite curl mbstring; do
  # extension_loaded() avoids the SIGPIPE trap of `php -m | grep -q` under pipefail
  php -r 'exit(extension_loaded($argv[1]) ? 0 : 1);' "$ext" \
    || warn "PHP extension '$ext' missing — some features may fail."
done

# --- backend env ---------------------------------------------------
if [ ! -f backend/.env ]; then
  cp backend/.env.example backend/.env
  ok "created backend/.env (from .env.example)"
else
  ok "backend/.env already exists"
fi

# --- backend vendor ------------------------------------------------
if [ -f backend/vendor/autoload.php ]; then
  ok "backend/vendor present"
else
  warn "installing Composer dependencies (needed for PDF export)…"
  if command -v composer >/dev/null 2>&1; then
    (cd backend && composer install --no-interaction --no-progress) || fail "composer install failed"
  else
    (cd backend \
      && php -r "copy('https://getcomposer.org/installer', '/tmp/composer-setup.php');" \
      && php /tmp/composer-setup.php --install-dir=. --filename=composer.phar --quiet \
      && php composer.phar install --no-interaction --no-progress) \
      || fail "Could not install Composer deps — install composer (brew install composer) and run: cd backend && composer install"
  fi
  ok "backend/vendor installed"
fi

# --- frontend deps -------------------------------------------------
if [ -d frontend/node_modules ]; then
  ok "frontend/node_modules present (run 'npm install' there if packages changed)"
else
  warn "installing frontend packages…"
  npm --prefix frontend install --no-fund --no-audit || fail "npm install failed"
  ok "frontend packages installed"
fi

echo
echo "Next:"
echo "  1. (optional) put a free Gemini key into backend/.env → LLM_API_KEY="
echo "     get one at https://aistudio.google.com/apikey  (blank = local OCR only)"
echo "  2. ./start.sh          # starts API :8080 + PWA :4200"
echo "  3. open http://localhost:4200  → use samples/receipt-sample.png"
echo
echo "Verify API:  ./backend/tests/smoke-test.sh"
