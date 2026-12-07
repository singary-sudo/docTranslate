-- DocBridge — SQLite fallback schema (zero-config local demo)
CREATE TABLE IF NOT EXISTS documents (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  title           TEXT NOT NULL DEFAULT '未命名文件',
  source_type     TEXT NOT NULL DEFAULT 'file',
  template_id     TEXT NOT NULL DEFAULT 'general',
  raw_text        TEXT NOT NULL,
  edited_text     TEXT NOT NULL,
  structured_data TEXT NULL,
  ocr_engine      TEXT NOT NULL,
  model_name      TEXT DEFAULT NULL,
  duration_ms     INTEGER DEFAULT NULL,
  fallback_reason TEXT DEFAULT NULL,
  created_at      DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_created  ON documents (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_engine   ON documents (ocr_engine);
CREATE INDEX IF NOT EXISTS idx_template ON documents (template_id);
