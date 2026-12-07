<?php
declare(strict_types=1);

function create(): void
{
    $body = json_decode(file_get_contents('php://input'), true);
    if (!is_array($body)) jsonError('Invalid JSON');

    $sql = 'INSERT INTO documents
            (title, source_type, template_id, raw_text, edited_text, structured_data,
             ocr_engine, model_name, duration_ms, fallback_reason)
            VALUES (:title, :source_type, :template_id, :raw_text, :edited_text, :structured_data,
                    :ocr_engine, :model_name, :duration_ms, :fallback_reason)';

    $stmt = db()->prepare($sql);
    $stmt->execute([
        ':title'           => $body['title']       ?? '未命名文件',
        ':source_type'     => $body['source_type'] ?? 'file',
        ':template_id'     => $body['template_id'] ?? 'general',
        ':raw_text'        => $body['raw_text']    ?? '',
        ':edited_text'     => $body['edited_text'] ?? '',
        ':structured_data' => isset($body['structured_data'])
                                ? json_encode($body['structured_data'], JSON_UNESCAPED_UNICODE)
                                : null,
        ':ocr_engine'      => $body['ocr_engine']  ?? 'unknown',
        ':model_name'      => $body['model_name']  ?? null,
        ':duration_ms'     => isset($body['duration_ms']) ? (int) $body['duration_ms'] : null,
        ':fallback_reason' => $body['fallback_reason'] ?? null,
    ]);

    jsonResponse(['id' => (int) db()->lastInsertId()], 201);
}

function index(): void
{
    $rows = db()->query(
        'SELECT id, title, template_id, ocr_engine, model_name, duration_ms, created_at
         FROM documents ORDER BY created_at DESC, id DESC LIMIT 50'
    )->fetchAll();

    jsonResponse(['data' => $rows]);
}

function show(string $id): void
{
    $stmt = db()->prepare('SELECT * FROM documents WHERE id = ?');
    $stmt->execute([(int) $id]);
    $row = $stmt->fetch();
    if (!$row) jsonError('Not found', 404);

    if (isset($row['structured_data']) && is_string($row['structured_data'])) {
        $row['structured_data'] = json_decode($row['structured_data'], true);
    }

    jsonResponse($row);
}
