<?php
declare(strict_types=1);

/**
 * Connection factory supporting two drivers:
 *  - mysql  : production / docker (schema: database/schema.sql)
 *  - sqlite : zero-config local demo (schema auto-created)
 */
function db(): PDO
{
    static $pdo = null;
    if ($pdo instanceof PDO) return $pdo;

    $driver = strtolower((string) ($_ENV['DB_DRIVER'] ?? 'mysql'));

    if ($driver === 'sqlite') {
        $path = (string) ($_ENV['DB_SQLITE_PATH'] ?? '../database/docdemo.sqlite');
        if (!str_starts_with($path, '/')) {
            $path = __DIR__ . '/../../' . $path;
        }
        $dir = dirname($path);
        if (!is_dir($dir)) {
            mkdir($dir, 0775, true);
        }

        $pdo = new PDO('sqlite:' . $path, null, null, [
            PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        ]);
        $pdo->exec('PRAGMA journal_mode = WAL');
        $pdo->exec('PRAGMA foreign_keys = ON');
        bootstrapSqlite($pdo);

        return $pdo;
    }

    $pdo = new PDO(
        sprintf(
            'mysql:host=%s;port=%s;dbname=%s;charset=utf8mb4',
            $_ENV['DB_HOST'] ?? '127.0.0.1',
            $_ENV['DB_PORT'] ?? '3306',
            $_ENV['DB_NAME'] ?? 'docdemo'
        ),
        $_ENV['DB_USER'] ?? 'root',
        $_ENV['DB_PASS'] ?? '',
        [
            PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES   => false,
        ]
    );

    return $pdo;
}

function bootstrapSqlite(PDO $pdo): void
{
    $pdo->exec(<<<SQL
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
        )
        SQL);
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_created  ON documents (created_at DESC)');
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_engine   ON documents (ocr_engine)');
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_template ON documents (template_id)');
}
