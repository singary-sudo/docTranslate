# 測試指南

三層測試：**API 冒煙測試** → **UI 手動流程** → **韌性 / 邊界驗證**。

範例素材（可直接用來測）：`samples/receipt-sample.png`（金橋咖啡收據）、
`samples/business-card-sample.png`（商務名片）。

---

## 0. 一鍵 E2E（自動開瀏覽器跑完整流程）

```bash
cd frontend && npm run test:e2e
```

它會用本機 Chrome 無頭執行：開首頁 → 上傳 `samples/receipt-sample.png` → 選「本地 · 隱私優先」
→ 點「開始識別」→ 等待跳轉 `/review` → 讀取校對文本 → 截圖到 `/tmp/docbridge-e2e.png`。

通過條件：輸出需含 `682` 與 `2026-12-07` 至少兩個關鍵值。

```text
1) open home
  home rendered
2) upload sample receipt
  preview visible
3) pick local engine (template stays on 商業收據 default)
  engine = local-tesseract
4) recognize (first run downloads language packs)
  navigated to /review in 2.9s
5) read result
--- meta ---
{ meta: [ 'tesseract-v5 · eng+chi_tra', '2789 ms', '純文字' ], rows: 0 }
matched tokens: 682, 2026-12-07
PASS  screenshot → /tmp/docbridge-e2e.png
```

前置：`:4200` 與 `:8080` 兩個服務都在跑。可用 `APP_URL`、`CHROME_PATH`、`SAMPLE` 覆寫。

---

## 1. 前置：啟動服務

```bash
# 終端 1
cd backend && php -S 0.0.0.0:8080 -t public public/index.php

# 終端 2
cd frontend && npm start
```

或 `Cmd+Shift+B` → `dev:all`。

---

## 2. API 冒煙測試（16 個檢查，約 3 秒）

```bash
./backend/tests/smoke-test.sh                          # 預設 http://localhost:8080
./backend/tests/smoke-test.sh http://127.0.0.1:8080    # 指定其他位址
```

覆蓋：健康檢查、401 未授權、建立 / 列表 / 詳情 / 404、`structured_data` JSON 往返、
PDF 內容類型與 `%PDF-` 魔數、動態 Schema OCR 回應（VLM 離線應為 502）、缺圖 400、未知路由 404。

> 若 VLM 在線，第 7 項會顯示 `VLM online → 200`；離線則為 `502`，兩者都算通過。

也可以直接用 VS Code **REST Client** 打開 `backend/http/api.http` 逐條點擊 `Send Request`。

### 單項手動 curl

```bash
# 健康檢查（免驗證）
curl -s http://localhost:8080/api/health | python3 -m json.tool

# 建立
curl -s -X POST http://localhost:8080/api/documents \
  -H "Authorization: Bearer demo-token-123" -H "Content-Type: application/json" \
  -d '{"title":"測試","template_id":"receipt","raw_text":"a","edited_text":"a","ocr_engine":"local-tesseract","duration_ms":900}'

# 列表
curl -s http://localhost:8080/api/documents -H "Authorization: Bearer demo-token-123"

# PDF 另存
curl -s -o /tmp/out.pdf http://localhost:8080/api/documents/1/pdf \
  -H "Authorization: Bearer demo-token-123" && open /tmp/out.pdf
```

---

## 3. UI 手動流程（黃金路徑）

| # | 操作 | 預期結果 |
| --- | --- | --- |
| 1 | 開 <http://localhost:4200> | 首頁三步驟卡片 + 引擎 segment 顯示兩個策略 |
| 2 | 引擎選「本地 · 隱私優先」→ 拍照 / 選檔 | 出現預覽圖（手機為原生相機，桌面為檔案選擇） |
| 3 | 模板選「商業收據 / 發票」→ 開始識別 | 首次下載 ~15MB `chi_sim` 語言包，之後 1–3 秒；跳轉校對頁並顯示純文字 |
| 4 | 校對頁點「雲端 · 理解優先」 | 有 VLM：出現結構化表格與 `JSON` 徽章；無 VLM：顯示橘色降級橫幅，仍保留本地結果 |
| 5 | 切換 segment 分頁 | 兩個引擎結果並存，耗時 / 模型名 / 字段數各自顯示 |
| 6 | 編輯文字 → 儲存 | 跳轉「已儲存」，新記錄出現在頂部 |
| 7 | 點卡片 → 詳情 → PDF | 彈窗顯示結構化摘要；PDF 於新視窗開啟，中文正常 |
| 8 | 下拉列表 | `ion-refresher` 轉圈後重新載入 |

---

## 4. 韌性與邊界測試（技術決策者重點）

**A. 自動降級鏈**

```bash
# 確認沒有 VLM 在跑（或直接停掉）
lsof -i :8000
```

在 UI 對同一張圖用「雲端 · 理解優先」識別 → 應自動落到 Tesseract，並在結果上方顯示
`[雲端 · 理解優先] 不可用（...），已自動降級至 [本地 · 隱私優先]`。

**B. 刷新不丟狀態**

在 `/review` 按 `F5` → 圖片、兩份引擎結果、模板全部保留（`sessionStorage` + 記憶體雙保險）。
清掉 `sessionStorage` 後再刷新 `/review` → 自動導回首頁，不白屏。

**C. 模板零代碼擴展**

在 `frontend/src/app/models/templates.config.ts` 加一筆新的 `schema` → 首頁下拉立即出現，
選它識別即得到對應 JSON 字段（後端無需重啟）。

**D. 模型無關性**

改 `backend/.env` 的 `LLM_BASE_URL` / `LLM_MODEL`（vLLM ↔ Ollama ↔ OpenRouter）→ 重啟後端即可，
前端與資料庫完全不用動。

**E. 資料庫切換**

`.env` 改 `DB_DRIVER=mysql` 並填帳密（先 `mysql -u root -p < database/schema.sql`）→
重啟後端，`/api/health` 的 `driver` 應變成 `mysql`，既有流程不變。

---

## 5. 已知非問題

- 本地引擎第一次識別特別慢：下載語言包，屬正常。
- `npm start` 輸出的 CommonJS / `:host-context` 警告：第三方套件既知警告，不影響功能。
- 桌面瀏覽器「拍照」會走 pwa-elements 的網頁相機彈窗（需允許攝影機權限）。
