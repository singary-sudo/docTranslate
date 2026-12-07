# DocBridge · 文檔橋接 Demo

把紙質文檔「橋接」成數字資產——**引擎可熱插拔、提取模板可配置、橋本身不變**。

- 前端：Ionic 8 + Angular 18（Standalone 組件、PWA）
- 後端：PHP 8.2+ 無框架 REST API（PDO + mPDF）
- 資料庫：MySQL 8（`JSON` 動態欄位）/ SQLite（本機零設定演示）
- 推理端：任何 OpenAI Chat-Completions 兼容 VLM（vLLM / Ollama / OpenRouter / OpenAI）

---

## 0. 全新環境安裝（給協作者）

```bash
git clone https://github.com/singary-sudo/docTranslate.git
cd docTranslate
./setup.sh     # 檢查版本、建立 backend/.env、安裝 PHP/npm 依賴
./start.sh     # 同時開 API :8080 與 PWA :4200（Ctrl+C 一起關）
```

完整安裝與排錯說明見 **[docs/SETUP.md](docs/SETUP.md)**；
要公開給別人用（tunnel / 單一網址 / 免費雲端 / 虛擬主機）見 **[docs/DEPLOY.md](docs/DEPLOY.md)**。

單一網址模式（API 同時服務打包後的前端，無 CORS）：

```bash
npm --prefix frontend run build:deploy
php -S 0.0.0.0:8080 -t backend/public backend/public/index.php
# → http://localhost:8080/app/
```

---

## 1. 本機日常啟動

| 服務 | 位址 |
| --- | --- |
| 前端 PWA | <http://localhost:4200> |
| 後端 API | <http://localhost:8080> |

```bash
# 終端 1 — 後端
cd backend && php -S 0.0.0.0:8080 -t public public/index.php

# 終端 2 — 前端
cd frontend && npm start
```

或用 VS Code：`Cmd+Shift+B` → `dev:all`；或在專案根目錄 `./start.sh`。

> 本機 `.env` 預設 `DB_DRIVER=sqlite`，資料檔在 `database/docdemo.sqlite`，**無須安裝任何資料庫**即可演示。
> 想改用 MySQL，見第 5 節。

---

## 2. 五步演示腳本

1. 打開 <http://localhost:4200>，上傳一張收據圖片，模板選「商業收據 / 發票」。
2. 引擎選 **本地 · 隱私優先** → 瀏覽器端 Tesseract 識別純文字（首次需下載約 15MB 語言包）。
3. 進入校對頁點「雲端 · 理解優先」重跑 → 若 VLM 在線則取得 `merchant / date / total` 結構化字段；若離線，系統自動降級回 Tesseract 並顯示橫幅原因。
4. 現場把模板切換為「商務名片」或「合同 / 協議」→ 無需改任何代碼即可提取另一組字段。
5. 儲存 → 「已儲存」頁點 PDF → 匯出含結構化摘要表格的中文 PDF。

---

## 3. 目錄結構

```text
DocTranslate/
├── .vscode/                 tasks.json（dev:all / dev:backend / dev:frontend）
├── docs/DESIGN.md           架構與擴展說明
├── database/
│   ├── schema.sql           MySQL 8 schema
│   ├── schema.sqlite.sql    SQLite schema（參考用，後端會自動建立）
│   └── docdemo.sqlite       本機演示資料庫
├── docker/docker-compose.yml MySQL + 可選 vLLM（GPU profile）
├── backend/
│   ├── public/index.php     極簡路由 + CORS + Auth
│   ├── src/config/db.php    PDO 工廠（mysql / sqlite）
│   ├── src/lib/             response.php / auth.php
│   ├── src/endpoints/       documents.php · ocr.php · pdf.php · health.php
│   ├── http/api.http        REST Client 測試腳本
│   ├── composer.json        mpdf/mpdf · vlucas/phpdotenv
│   └── .env / .env.example
└── frontend/
    └── src/app/
        ├── models/          ocr.models.ts（OcrProvider 契約）· templates.config.ts
        ├── providers/       tesseract.provider.ts · vlm-api.provider.ts
        ├── services/        ocr.service.ts（策略註冊表）· session-state.service.ts · api.service.ts
        └── pages/           tabs · home · review · stored
```

---

## 4. 切換推理後端（不改一行代碼）

編輯 `backend/.env` 後重啟後端即可：

| 場景 | `LLM_BASE_URL` | `LLM_MODEL` | `LLM_API_KEY` |
| --- | --- | --- | --- |
| **Gemini 免費額度（目前預設）** | `https://generativelanguage.googleapis.com/v1beta/openai` | `gemini-2.5-flash` | AI Studio key |
| DeepSeek（付費） | `https://api.deepseek.com` | `deepseek-flash` | `sk-...` |
| 本地 GPU（vLLM） | `http://127.0.0.1:8000/v1` | `google/gemma-3-12b-it` | `EMPTY` |
| 本地 Mac（Ollama） | `http://127.0.0.1:11434/v1` | `gemma3:12b` | `EMPTY` |
| 無 GPU 現場（OpenRouter） | `https://openrouter.ai/api/v1` | `google/gemma-3-12b-it` | `sk-or-v1-...` |
| OpenAI | `https://api.openai.com/v1` | `gpt-4o-mini` | `sk-...` |

### 4.1 使用 Gemini（免費、支援視覺）

到 <https://aistudio.google.com/apikey> 建一把免費 key，貼進 `backend/.env`：

```ini
LLM_BASE_URL=https://generativelanguage.googleapis.com/v1beta/openai
LLM_MODEL=gemini-2.5-flash
LLM_API_KEY=AIza...
```

- 尾端不要再加 `/chat/completions`，程式會自動接上（`…/v1beta/openai/chat/completions`）。
- 免費層有每分鐘 / 每日請求上限；超額回 `429`，前端會自動降級到本地 Tesseract。
- **隱私提醒**：免費層的輸入可能被用於改善 Google 產品。處理客戶機密文件時請改用付費層或本地模型（vLLM / Ollama）。
- key 只存在 `backend/.env`，該檔已被 `.gitignore` 排除，不會進前端、不會上傳 GitHub。

### 4.2 使用 DeepSeek（付費）

```ini
LLM_BASE_URL=https://api.deepseek.com    # 注意：沒有 /v1，程式會自動接 /chat/completions
LLM_MODEL=deepseek-flash                 # 唯一支援視覺的模型
LLM_API_KEY=sk-你的key
LLM_VENDOR=deepseek
LLM_DISABLE_THINKING=true                # OCR 不需要思考鏈，關掉更快更省
LLM_JSON_MODE=true                       # 結構化模板時回傳合法 JSON
```

- `deepseek-v4-pro` **不支援圖片輸入**，請勿使用。
- 思考模式預設開啟且會吃掉 `max_tokens`，本專案已在偵測到 DeepSeek 時自動帶 `thinking: disabled`；
  若改用 vLLM / Ollama，刪除 `LLM_VENDOR` 即可（不會送出非標準欄位）。
- 驗證方式：貼上 key 後重新識別一次，`/api/health` 應顯示
  `"llm":"https://api.deepseek.com"`、`"model":"deepseek-flash"`；成功回應會帶 `structured` JSON。

本地 vLLM：

```bash
vllm serve "google/gemma-3-12b-it" --host 0.0.0.0 --port 8000 --max-model-len 8192
# 顯存 < 24GB：
vllm serve "RedHatAI/gemma-3-12b-it-FP8-dynamic" --host 0.0.0.0 --port 8000 --max-model-len 8192
```

Ollama（最輕量，先 `ollama pull gemma3:4b`）：

```bash
LLM_BASE_URL=http://127.0.0.1:11434/v1
LLM_MODEL=gemma3:4b
```

---

## 5. 改用 MySQL 8

```bash
# 選項 A：Docker（root/root，資料庫 docdemo）
docker compose -f docker/docker-compose.yml up -d mysql

# 選項 B：本機 MySQL
mysql -u root -p < database/schema.sql
```

然後把 `backend/.env` 改成：

```ini
DB_DRIVER=mysql
DB_HOST=127.0.0.1
DB_PORT=3306
DB_NAME=docdemo
DB_USER=root
DB_PASS=你的密碼
```

---

## 6. API 一覽

所有 `/api/*`（除 `/api/health`）需 `Authorization: Bearer demo-token-123`。

| Method | Path | 說明 |
| --- | --- | --- |
| GET | `/api/health` | 健康檢查（DB 驅動、模型配置） |
| POST | `/api/ocr` | 通用 VLM 代理，接受 `image`、`schema`、`prompt` |
| POST | `/api/documents` | 儲存識別結果（含動態 metadata） |
| GET | `/api/documents` | 最近 50 筆列表 |
| GET | `/api/documents/{id}` | 詳情（含 structured_data） |
| GET | `/api/documents/{id}/pdf` | 匯出中文 PDF（結構化摘要 + 校對全文） |

測試腳本：`backend/http/api.http`（VS Code REST Client）。

完整測試方式（API 冒煙 + UI 流程 + 韌性驗證）見 `docs/TESTING.md`；
快速跑法：`./backend/tests/smoke-test.sh`。

---

## 7. 擴展方式

**新增 OCR 引擎（2 步）**

1. 在 `frontend/src/app/providers/` 新增 `xxx.provider.ts`，實現 `OcrProvider`。
2. 在 `OcrService` 建構子 `this.registerProvider(new XxxProvider())`。

UI 選單、對比視圖、入庫、PDF 全部零修改自動支援。

**新增文檔模板（1 步）**

在 `frontend/src/app/models/templates.config.ts` 追加一筆 `{ id, name, description, schema }`。

---

## 8. 常見問題

| 症狀 | 處理 |
| --- | --- |
| 頁面刷新 `/review` 變空白 | 正常防護：`SessionStateService` 已持久化；若無 session 會自動回首頁 |
| 雲端識別回 502 | VLM 未啟動；系統會自動降級本地 Tesseract（這也是演示項） |
| 本地識別第一次很慢 | `chi_sim` 語言包約 15MB，演示前先跑一次完成快取 |
| PDF 中文亂碼 | 需 mPDF 的 `autoScriptToLang` / `autoLangToFont`（已開啟）；並已 `composer install` |
| `composer` 不存在 | 本倉庫已附 `backend/composer.phar`：`php composer.phar install` |
| SQLite 權限錯誤 | 確認 `database/` 目錄可寫 |
