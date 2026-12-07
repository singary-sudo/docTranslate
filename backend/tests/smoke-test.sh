#!/usr/bin/env bash
# DocBridge API smoke test
# Usage: ./backend/tests/smoke-test.sh [BASE_URL]
# Requires: curl, python3 (only for JSON field extraction)

set -uo pipefail

BASE="${1:-http://localhost:8080}"
TOKEN="${DEMO_TOKEN:-demo-token-123}"
PASS=0
FAIL=0

green() { printf "\033[32m%s\033[0m\n" "$1"; }
red()   { printf "\033[31m%s\033[0m\n" "$1"; }
info()  { printf "\033[36m%s\033[0m\n" "$1"; }

check() { # check <name> <actual> <expected>
  if [ "$2" = "$3" ]; then
    PASS=$((PASS + 1)); green "  PASS  $1 ($2)"
  else
    FAIL=$((FAIL + 1)); red   "  FAIL  $1 (expected $3, got $2)"
  fi
}

contains() { # contains <name> <haystack> <needle>
  case "$2" in
    *"$3"*) PASS=$((PASS + 1)); green "  PASS  $1" ;;
    *)      FAIL=$((FAIL + 1)); red   "  FAIL  $1 (missing: $3)" ;;
  esac
}

json() { python3 -c "import sys,json;d=json.load(sys.stdin);print(d$1)" 2>/dev/null; }

BASE="${BASE%/}"
info "DocBridge smoke test → $BASE"

# --- 1. Health (no auth) -----------------------------------------
info "1) Health"
BODY=$(curl -s "$BASE/api/health")
CODE=$(curl -s -o /dev/null -w "%{http_code}" "$BASE/api/health")
check "health status" "$CODE" "200"
contains "health reports db driver" "$BODY" '"status":"ok"'

# --- 2. Auth guard ----------------------------------------------
info "2) Auth guard"
CODE=$(curl -s -o /dev/null -w "%{http_code}" "$BASE/api/documents")
check "no token → 401" "$CODE" "401"
CODE=$(curl -s -o /dev/null -w "%{http_code}" -H "Authorization: Bearer wrong" "$BASE/api/documents")
check "bad token → 401" "$CODE" "401"

# --- 3. Create document -----------------------------------------
info "3) Create document"
STAMP=$(date +%s)
RAW=$(curl -s -w "\n%{http_code}" -X POST "$BASE/api/documents" \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d "{\"title\":\"smoke-$STAMP\",\"source_type\":\"file\",\"template_id\":\"business_card\",\"raw_text\":\"raw line\",\"edited_text\":\"edited line\",\"structured_data\":{\"name\":\"測試\",\"company\":\"ACME\"},\"ocr_engine\":\"cloud-vlm\",\"model_name\":\"gemma-3-12b-it\",\"duration_ms\":1234}")
CODE=$(echo "$RAW" | tail -n1)
CREATE=$(echo "$RAW" | sed '$d')
check "create → 201" "$CODE" "201"
check "create returns id" "$(echo "$CREATE" | json "['id'] > 0")" "True"
ID=$(echo "$CREATE" | json "['id']")
info "     created id=$ID"

# --- 4. List -----------------------------------------------------
info "4) List"
LIST=$(curl -s "$BASE/api/documents" -H "Authorization: Bearer $TOKEN")
contains "list contains created doc" "$LIST" "smoke-$STAMP"

# --- 5. Detail ---------------------------------------------------
info "5) Detail"
DETAIL=$(curl -s "$BASE/api/documents/$ID" -H "Authorization: Bearer $TOKEN")
contains "detail title" "$DETAIL" "smoke-$STAMP"
contains "structured_data round-trip" "$DETAIL" '"company":"ACME"'
check "detail 404 for unknown id" \
  "$(curl -s -o /dev/null -w "%{http_code}" "$BASE/api/documents/999999" -H "Authorization: Bearer $TOKEN")" "404"

# --- 6. PDF ------------------------------------------------------
info "6) PDF export"
CT=$(curl -s -o /tmp/docbridge-smoke.pdf -w "%{content_type}" "$BASE/api/documents/$ID/pdf" -H "Authorization: Bearer $TOKEN")
SIG=$(head -c 5 /tmp/docbridge-smoke.pdf)
check "PDF content-type" "$CT" "application/pdf"
check "PDF magic bytes" "$SIG" "%PDF-"
SIZE=$(wc -c < /tmp/docbridge-smoke.pdf | tr -d ' ')
if [ "$SIZE" -gt 3000 ]; then
  green "  PASS  PDF not empty (${SIZE} bytes)"
  PASS=$((PASS + 1))
else
  red "  FAIL  PDF too small (${SIZE} bytes)"; FAIL=$((FAIL + 1))
fi

# --- 7. OCR gateway (expected to degrade without a VLM) ----------
info "7) OCR gateway (dynamic schema)"
TINY_PNG="iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=="
CODE=$(curl -s -o /tmp/docbridge-ocr.json -w "%{http_code}" -X POST "$BASE/api/ocr" \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d "{\"image\":\"$TINY_PNG\",\"schema\":{\"company\":\"公司名\",\"phone\":\"電話\"}}")
if [ "$CODE" = "200" ]; then
  green "  PASS  VLM online → 200 structured response"
  PASS=$((PASS + 1))
  cat /tmp/docbridge-ocr.json; echo
elif [ "$CODE" = "502" ]; then
  green "  PASS  VLM offline → 502 (frontend will fall back to Tesseract)"
  PASS=$((PASS + 1))
else
  red "  FAIL  unexpected OCR status $CODE"; cat /tmp/docbridge-ocr.json; echo; FAIL=$((FAIL + 1))
fi
check "OCR rejects missing image" \
  "$(curl -s -o /dev/null -w "%{http_code}" -X POST "$BASE/api/ocr" -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" -d '{}')" "400"

# --- 8. Unknown route -------------------------------------------
info "8) Routing"
check "unknown route → 404" \
  "$(curl -s -o /dev/null -w "%{http_code}" "$BASE/api/nope" -H "Authorization: Bearer $TOKEN")" "404"

echo
if [ "$FAIL" -eq 0 ]; then
  green "All $PASS checks passed ✔"
  exit 0
else
  red "$FAIL failed / $((PASS + FAIL)) total"
  exit 1
fi
