# DocBridge 架構說明

## 1. 四個彈性決策

| 決策 | 位置 | 效果 |
| --- | --- | --- |
| 策略模式取代雙引擎硬編碼 | `frontend/src/app/models/ocr.models.ts`（`OcrProvider`）<br>`frontend/src/app/services/ocr.service.ts`（registry） | 任意引擎實作介面 + `registerProvider()` 即可加入 |
| 動態提取模板 | `frontend/src/app/models/templates.config.ts` | 引擎與「提取結構（JSON Schema）」解耦，新單據零代碼 |
| OpenAI 兼容適配層 | `backend/src/endpoints/ocr.php` | 只改 `.env` 即可在 vLLM / Ollama / OpenRouter / OpenAI 間切換 |
| 回退鏈 + 狀態持久化 | `OcrService.recognize()` / `SessionStateService` | 雲端超時自動降級本地；刷新不丟圖與對比結果 |

## 2. 識別流程

```text
拍照/選檔 → 選引擎策略 + 提取模板
        → OcrService.recognize()（指定引擎，失敗走 fallbackChain）
           ├─ local-tesseract → 瀏覽器 Tesseract.js → 純文字
           └─ cloud-vlm → POST /api/ocr（帶 schema）→ 結構化 JSON + 原文
        → SessionStateService（sessionStorage，含圖片壓縮）
        → ReviewPage：多引擎 tab 對比 + 結構化表格 + 可編輯全文
        → POST /api/documents（raw_text / edited_text / structured_data / engine / model / duration）
        → StoredPage → GET /api/documents/{id}/pdf（mPDF 結構化摘要）
```

## 3. 資料模型

`documents` 表刻意分離「抽象策略」與「實際模型」：

- `ocr_engine`：前端選的策略 id（`cloud-vlm` / `local-tesseract`）
- `model_name`：後端真正調用的模型（`google/gemma-3-12b-it`、`gpt-4o-mini`…）
- `template_id` + `structured_data (JSON)`：多業務線共存，不為新單據建表
- `fallback_reason`：記錄降級原因，便於演示與運維可觀測

## 4. 前後端契約

`POST /api/ocr`

```json
// request
{ "image": "<base64>", "mime": "image/jpeg", "schema": { "merchant": "商戶名稱" } }

// response 200
{ "engine": "cloud-vlm", "model": "google/gemma-3-12b-it",
  "raw_content": "...", "structured": { "merchant": "..." }, "text": "merchant: ..." }
```

上游不可用時回 `502` → 前端策略層捕獲並降級。

## 5. 刻意不做的範圍

- 多租戶 / OAuth2（以靜態 Bearer Token 示意安全層）
- 批量多頁 PDF 異步隊列
- 字段級置信度與 Bounding Box 可視化
