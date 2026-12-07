# 安裝與啟動指南（給拿到這個專案的人）

DocBridge：拍照／選檔 → 選引擎與模板 → 識別 → 校對 → 存入資料庫 → 匯出中文 PDF。
引擎可熱插拔，**不需要 API key 也能完整跑流程**（會用瀏覽器內的本地 OCR）。

---

## 你需要什麼

| 需求 | 版本 | 檢查指令 |
| --- | --- | --- |
| Node.js | 18+（建議 20/22） | `node -v` |
| npm | 隨 Node 附帶 | `npm -v` |
| PHP | 8.2+，需 `pdo_sqlite`、`curl`、`mbstring`、`gd` | `php -v` |
| Composer | 任何版本（僅 PDF 匯出需要；沒有也能跑其他功能） | `composer -V` |

macOS 安裝：

```bash
brew install php node composer
```

> Windows 請用 **Git Bash** 或 **WSL** 執行下列指令（腳本是 bash 寫的），否則就手動執行第 2 節的指令。

---

## 1. 最短路徑（三個指令）

```bash
git clone https://github.com/singary-sudo/docTranslate.git
cd docTranslate
./setup.sh          # 建 .env、裝 PHP 與 npm 依賴
./start.sh          # 同時啟動 API(:8080) 與前端(:4200)
```

打開 <http://localhost:4200> → 「選擇檔案」→ 選 `samples/receipt-sample.png` → 「開始識別」。

`Ctrl+C` 會同時關掉兩個服務。

沒有 `git`？直接下載 ZIP 解壓亦可：
<https://github.com/singary-sudo/docTranslate/archive/refs/heads/main.zip>

---

## 2. 手動啟動（或腳本失敗時）

```bash
cp backend/.env.example backend/.env      # 一定要做，.env 不在 repo 裡

# 後端依賴（PDF 需要的 mPDF）
cd backend && composer install && cd ..   # 沒裝 composer：php composer.phar install

# 前端依賴
npm --prefix frontend install
```

兩個終端：

```bash
# 終端 A — API，port 8080
php -S 0.0.0.0:8080 -t backend/public backend/public/index.php

# 終端 B — 前端，port 4200（會把 /api 代理到 8080）
npm --prefix frontend start
```

---

## 3. （選用）啟用雲端結構化提取

不做這步也能用，只是「雲端 · 理解優先」會顯示降級提示並改用本地 OCR。

1. 到 <https://aistudio.google.com/apikey> 申請免費 key
2. 貼進 `backend/.env`：

```ini
LLM_BASE_URL=https://generativelanguage.googleapis.com/v1beta/openai
LLM_MODEL=gemini-2.5-flash
LLM_API_KEY=AIza...
```

不用重啟，下一次識別就生效。`backend/.env` 已被 `.gitignore` 排除，**key 不會被 commit**。

想改用其他推理端（只改 `.env`）：

```ini
# DeepSeek（付費，支援視覺）
LLM_BASE_URL=https://api.deepseek.com
LLM_MODEL=deepseek-flash
LLM_VENDOR=deepseek

# 本機 Ollama
LLM_BASE_URL=http://127.0.0.1:11434/v1
LLM_MODEL=gemma3:4b
```

---

## 4. 確認裝好了

```bash
# API 健康檢查（免驗證）
curl -s http://localhost:8080/api/health

# 16 項 API 自動測試
./backend/tests/smoke-test.sh

# 全流程 UI 自動測試（需 4200 與 8080 都在跑）
cd frontend && npm run test:e2e
```

預期：健康檢查回 `{"status":"ok","driver":"sqlite",...}`；兩個測試腳本都顯示全部通過 / `PASS`。

---

## 5. 常見問題

| 症狀 | 原因 / 解法 |
| --- | --- |
| `Directory public does not exist` | 你不在專案根目錄；先 `cd docTranslate`，或使用上面完整的 `php -S … -t backend/public` 指令 |
| API 回 `500` 且訊息提到 env/db | 忘記 `cp backend/.env.example backend/.env` |
| PDF 匯出回 `503 mPDF not installed` | 尚未 `composer install`；其他功能不受影響 |
| `port already in use` | `lsof -ti:8080 \| xargs kill`（4200 同理） |
| 頁面在 `/review` 刷新後回首頁 | 正常防護（sessionStorage 被清或無草稿時） |
| 本地識別第一次很慢 | 第一次要下載 `chi_tra` 語言包（約 15MB），之後有快取 |
| 雲端識別失敗 | 沒有 key、key 錯、或額度用盡（429）；系統會自動降級到本地 OCR |
| 簡體中文辨識不佳 | 改 `frontend/src/app/providers/tesseract.provider.ts` 的 `langs` 為 `['eng','chi_sim']` |
| `npm install` 很慢 | 專案只用公開 npm registry；可加 `--registry https://registry.npmmirror.com` |

---

## 6. 資料存在哪

- 預設 SQLite：`database/docdemo.sqlite`（首次啟動自動建立，已列入 `.gitignore`）
- 想換 MySQL：

```bash
mysql -u root -p < database/schema.sql
# backend/.env
DB_DRIVER=mysql
DB_HOST=127.0.0.1
DB_PORT=3306
DB_NAME=docdemo
DB_USER=root
DB_PASS=你的密碼
```

---

## 7. 專案結構速覽

```text
backend/    PHP API（無框架）：路由、OCR 代理、入庫、PDF、測試
frontend/   Ionic + Angular PWA：拍照、選引擎/模板、校對對比、列表
samples/    測試用收據與名片圖片
docs/       DESIGN.md（架構）、TESTING.md（測試）、SETUP.md（本文件）
setup.sh    一鍵安裝
start.sh    一鍵啟動前後端
```
