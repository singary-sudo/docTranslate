# 部署與公開分享

四種做法，由快到穩。**先看第 5 節的安全清單再看要公開哪一種。**

---

## 1. 最快：臨時公開連結（5 分鐘，電腦要開著）

適合：給遠端同事／客戶看一下 demo。

```bash
brew install cloudflared     # 一次性；或用 https://ngrok.com

./start.sh                   # 前端 :4200 + 後端 :8080

# 另一個終端
cloudflared tunnel --url http://localhost:4200
```

cloudflared 會印出 `https://xxxx.trycloudflare.com`，把那條貼給對方即可。
前端 dev server 會把 `/api` 代理到本機 8080，所以**只需公開 4200**。

- ✅ 零部署、不用帳號
- ⚠️ 你的電腦必須持續開機、闔蓋休眠就斷線
- ⚠️ 每次重開網址都不同；dev 模式較慢（未壓縮、含 source map）

---

## 2. 推薦：單一網址（前端打包進後端，一個連結就好）

適合：正式一點的 demo、要固定網址。

```bash
npm --prefix frontend run build:deploy     # → backend/public/app（base href /app/）
php -S 0.0.0.0:8080 -t backend/public backend/public/index.php
```

本機驗證：

```bash
curl -sI http://localhost:8080/            # 302 → /app/
curl -s  http://localhost:8080/app/ | head -3
curl -s  http://localhost:8080/api/health
```

此時**同一個 origin** 同時提供 PWA 與 `/api`：沒有 CORS、沒有兩個網址、前端不需要改 API 位置。
要給外部用時，只要把 8080 這一條公開出去：

```bash
cloudflared tunnel --url http://localhost:8080     # 分享 https://xxxx.trycloudflare.com/app/
```

同一份 `backend/public` 也能直接丟到任何支援 PHP 的主機（見第 4 節）。

---

## 3. 拆分部署：前端免費靜態 + 後端免費容器

適合：想要 24/7 上線、不想依賴自己的電腦。

**前端（任選其一，都是免費）**

| 平台 | 設定 |
| --- | --- |
| Cloudflare Pages / Netlify | Build command: `npm run build`；Output dir: `www`；Root: `frontend` |
| Vercel | Framework: Angular；Root: `frontend` |

**後端（需要 PHP 8.2 + mPDF）**

| 平台 | 做法 |
| --- | --- |
| Railway / Fly.io / Render | 用第 6 節的 `Dockerfile`，環境變數填 `DB_*`、`LLM_*`、`DEMO_TOKEN` |
| 任何 VPS | `git clone` → `cd backend && composer install` → Apache/Nginx 指向 `backend/public` |

**拆分的兩個必要調整**

1. 前端要指向後端網址：改 `frontend/src/environments/environment.ts`
   ```ts
   export const environment = {
     production: true,
     apiBase: 'https://你的後端網域/api',
     demoToken: '你的 token',
   };
   ```
2. 後端已送 `Access-Control-Allow-Origin: *`，所以跨網域可直接用；正式環境建議改成只允許你的前端網域。

---

## 4. 傳統虛擬主機 / cPanel

```bash
npm --prefix frontend run build:deploy
cd backend && composer install --no-dev --optimize-autoloader
```

1. 把**整個 `backend/` 目錄內容**上傳到 `public_html`（含 `vendor/`、`public/`、`src/`）
2. 網站根目錄請指向 `public/`（或把 `public/*` 內容上傳到 `public_html` 最上層，並把 `src/`、`vendor/` 放到上層）
3. 建立 `.env`（複製 `.env.example`），填 `DEMO_TOKEN`、`LLM_API_KEY`、資料庫設定
4. `public/.htaccess` 已包含 rewrite 與快取規則（需 Apache `mod_rewrite`）

---

## 5. 公開前安全清單（務必做）

| 項目 | 為什麼 |
| --- | --- |
| 改掉 `DEMO_TOKEN` | 預設 `demo-token-123` 是公開的，任何人都能寫入你的資料庫 |
| 確認 `.env` 沒進 git | 本專案已 `.gitignore`；`git ls-files | grep .env` 應只看到 `.env.example` |
| 限制 CORS | `Access-Control-Allow-Origin: *` 改成你的前端網域 |
| 用 HTTPS | cloudflared / 各平台預設都有；不要用 http 傳 Bearer token |
| 清掉示範資料 | `database/docdemo.sqlite` 或 MySQL 內的測試列 |
| Gemini 免費層隱私 | 免費層輸入可能被用於改善 Google 產品；客戶機密請用付費層或本地模型 |
| 限制上傳大小 | 目前未限制；對外開放建議在 PHP/Apache 設 `upload_max_filesize`、並在 `/api/ocr` 限制 base64 長度 |

---

## 6. 容器部署（選用）

倉庫根目錄的 `Dockerfile` 會：用 Node 打包前端 → 把 `backend/public/app` 放進 PHP 映像 →
安裝 mPDF → Apache（`mod_rewrite`，docroot = `public/`）。

```bash
docker build -t docbridge .
docker run -p 8080:80 \
  -e DEMO_TOKEN=change-me \
  -e LLM_BASE_URL=https://generativelanguage.googleapis.com/v1beta/openai \
  -e LLM_MODEL=gemini-2.5-flash -e LLM_API_KEY=AIza... \
  -e DB_DRIVER=sqlite \
  docbridge
# → http://localhost:8080/app/
```

> 這台開發機沒有安裝 Docker，所以本檔案未經本機驗證；`.env` 不是必要——容器環境變數
> 會直接生效（`backend/public/index.php` 會把 `getenv()` 映進 `$_ENV`）。
> 正式上線請用 MySQL（`DB_DRIVER=mysql` + 各平台託管資料庫），容器內的 SQLite 是暫時性的。

---

## 7. 一句話總結

- **只給人看一眼** → 第 1 節 tunnel
- **要有固定網址、又不想上雲** → 第 2 節（`build:deploy` + tunnel 8080）
- **要 24/7 公開** → 第 3 節（前端 Pages + 後端容器）或第 4 節（虛擬主機）
