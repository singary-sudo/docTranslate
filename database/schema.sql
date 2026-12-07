-- DocBridge — MySQL 8 schema
CREATE DATABASE IF NOT EXISTS docdemo
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

USE docdemo;

CREATE TABLE IF NOT EXISTS documents (
  id              INT AUTO_INCREMENT PRIMARY KEY,
  title           VARCHAR(255) NOT NULL DEFAULT '未命名文件',
  source_type     ENUM('camera','file') NOT NULL DEFAULT 'file',
  template_id     VARCHAR(64) NOT NULL DEFAULT 'general',
  raw_text        MEDIUMTEXT NOT NULL,
  edited_text     MEDIUMTEXT NOT NULL,
  structured_data JSON NULL,
  ocr_engine      VARCHAR(64) NOT NULL,
  model_name      VARCHAR(128) DEFAULT NULL,
  duration_ms     INT DEFAULT NULL,
  fallback_reason VARCHAR(255) DEFAULT NULL,
  created_at      DATETIME DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_created (created_at DESC),
  INDEX idx_engine (ocr_engine),
  INDEX idx_template (template_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
