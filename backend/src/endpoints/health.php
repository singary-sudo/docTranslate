<?php
declare(strict_types=1);

function check(): void
{
    try {
        db()->query('SELECT 1');
    } catch (Throwable $e) {
        jsonError('Database unavailable: ' . $e->getMessage(), 503);
    }

    jsonResponse([
        'status' => 'ok',
        'driver' => strtolower((string) ($_ENV['DB_DRIVER'] ?? 'mysql')),
        'llm'    => (string) ($_ENV['LLM_BASE_URL'] ?? ''),
        'model'  => (string) ($_ENV['LLM_MODEL'] ?? ''),
        'time'   => date('c'),
    ]);
}
