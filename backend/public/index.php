<?php
declare(strict_types=1);

require __DIR__ . '/../vendor/autoload.php';
require __DIR__ . '/../src/config/db.php';
require __DIR__ . '/../src/lib/response.php';
require __DIR__ . '/../src/lib/auth.php';

if (file_exists(__DIR__ . '/../.env')) {
    Dotenv\Dotenv::createImmutable(__DIR__ . '/..')->load();
}

// PHP built-in server: let it serve real files, route the rest through us.
if (PHP_SAPI === 'cli-server') {
    $file = __DIR__ . parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);
    if (is_file($file)) {
        return false;
    }
}

header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Headers: Content-Type, Authorization');
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') { http_response_code(204); exit; }

$method = $_SERVER['REQUEST_METHOD'];
$path   = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH) ?? '/';

$routes = [
    ['POST', '#^/api/documents$#',           'endpoints/documents.php:create'],
    ['GET',  '#^/api/documents$#',           'endpoints/documents.php:index'],
    ['GET',  '#^/api/documents/(\d+)$#',     'endpoints/documents.php:show'],
    ['GET',  '#^/api/documents/(\d+)/pdf$#', 'endpoints/pdf.php:download'],
    ['GET',  '#^/api/health$#',              'endpoints/health.php:check'],
    ['POST', '#^/api/ocr$#',                 'endpoints/ocr.php:recognize'],
];

foreach ($routes as [$m, $pattern, $handler]) {
    if ($m !== $method) continue;
    if (!preg_match($pattern, $path, $matches)) continue;

    if ($pattern !== '#^/api/health$#') {
        requireAuth();
    }

    [$file, $func] = explode(':', $handler);
    require __DIR__ . '/../src/' . $file;
    $func(...array_slice($matches, 1));
    exit;
}

jsonError('Not Found', 404);
