<?php
declare(strict_types=1);

function requireAuth(): void
{
    $header = $_SERVER['HTTP_AUTHORIZATION'] ?? '';
    $expected = 'Bearer ' . ($_ENV['DEMO_TOKEN'] ?? 'demo-token-123');
    if (!hash_equals($expected, $header)) {
        jsonError('Unauthorized', 401);
    }
}
