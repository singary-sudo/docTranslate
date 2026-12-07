<?php
declare(strict_types=1);

$autoload = __DIR__ . '/../vendor/autoload.php';
$hasComposer = is_file($autoload);

require __DIR__ . '/../src/config/db.php';
require __DIR__ . '/../src/lib/response.php';
require __DIR__ . '/../src/lib/auth.php';
require __DIR__ . '/../src/lib/env.php';

if ($hasComposer) {
    require $autoload;
}

$envFile = __DIR__ . '/../.env';

// Container/PaaS hosts inject real environment variables; PHP's default
// variables_order omits "E", so mirror getenv() into $_ENV for config lookups.
foreach (getenv() as $envKey => $envValue) {
    if (!isset($_ENV[$envKey])) {
        $_ENV[$envKey] = $envValue;
    }
}

if (is_file($envFile)) {
    if ($hasComposer && class_exists(\Dotenv\Dotenv::class)) {
        Dotenv\Dotenv::createImmutable(__DIR__ . '/..')->load();
    } else {
        // Composer not installed yet — still boot the API (PDF export needs mPDF).
        loadEnvFile($envFile);
    }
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

// --- Serve the production PWA (`npm run build:deploy` → public/app) ---------
// Single-origin deploy: one URL exposes both the SPA and /api, so no CORS setup
// and only one host to share. Dev mode (no public/app) is unaffected.
if (!str_starts_with($path, '/api/')) {
    $appIndex = __DIR__ . '/app/index.html';

    if (is_file($appIndex)) {
        if ($path === '/') {
            header('Location: /app/', true, 302);
            exit;
        }
        if (PHP_SAPI === 'cli-server' && is_file(__DIR__ . $path)) {
            return false; // let the built-in server stream the static file
        }
        header('Content-Type: text/html; charset=utf-8');
        readfile($appIndex); // SPA deep-link fallback
        exit;
    }
}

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
