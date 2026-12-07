<?php
declare(strict_types=1);

/**
 * POST /api/ocr
 * Body: { image: base64, schema?: Record<string,string>, prompt?: string, mime?: string }
 *
 * Transport-agnostic: any OpenAI Chat-Completions compatible endpoint works
 * (vLLM / Ollama / LM Studio / OpenRouter / OpenAI). Switch via .env only.
 */
function recognize(): void
{
    $body         = json_decode(file_get_contents('php://input'), true);
    $base64       = $body['image'] ?? null;
    $schema       = $body['schema'] ?? null;
    $customPrompt = $body['prompt'] ?? null;
    $mime         = is_string($body['mime'] ?? null) ? $body['mime'] : 'image/jpeg';

    if (!is_string($base64) || $base64 === '') {
        jsonError('Missing image');
    }

    // Strip an accidental data-URL prefix so the raw base64 is used.
    if (str_contains($base64, ',')) {
        $base64 = substr($base64, strpos($base64, ',') + 1);
    }

    $structuredMode = is_array($schema) && count($schema) > 0;

    if (is_string($customPrompt) && $customPrompt !== '') {
        $prompt = $customPrompt;
    } elseif ($structuredMode) {
        $schemaDesc = json_encode($schema, JSON_UNESCAPED_UNICODE);
        $prompt = "請分析這張圖片，並嚴格按照以下 JSON 鍵值定義提取信息：{$schemaDesc}。\n"
                . "要求：1. 只返回合法的 JSON 對象，不要包含任何解釋文字。"
                . "2. 找不到的字段請填 null。3. 數字與日期保持原文。";
    } else {
        $prompt = "請逐字識別圖片中的所有文字，盡量保留原有的換行與段落結構。只輸出純文字。";
    }

    $model   = (string) ($_ENV['LLM_MODEL'] ?? 'google/gemma-3-12b-it');
    $baseUrl = rtrim((string) ($_ENV['LLM_BASE_URL'] ?? 'http://127.0.0.1:8000/v1'), '/');
    $apiKey  = (string) ($_ENV['LLM_API_KEY'] ?? 'EMPTY');

    $payload = [
        'model'    => $model,
        'messages' => [[
            'role'    => 'user',
            'content' => [
                ['type' => 'text', 'text' => $prompt],
                ['type' => 'image_url', 'image_url' => [
                    'url' => 'data:' . $mime . ';base64,' . $base64,
                ]],
            ],
        ]],
        'temperature' => 0.1,
        'max_tokens'  => max(256, (int) ($_ENV['LLM_MAX_TOKENS'] ?? 2048)),
    ];

    // DeepSeek-specific tuning: thinking mode is on by default there, which burns
    // the token budget and slows OCR. JSON output guarantees parseable results.
    $vendor = strtolower((string) ($_ENV['LLM_VENDOR'] ?? ''));
    $isDeepSeek = $vendor === 'deepseek' || str_contains(strtolower($baseUrl), 'deepseek');
    if ($isDeepSeek && filter_var($_ENV['LLM_DISABLE_THINKING'] ?? 'true', FILTER_VALIDATE_BOOLEAN)) {
        $payload['thinking'] = ['type' => 'disabled'];
    }
    if ($isDeepSeek && $structuredMode
        && filter_var($_ENV['LLM_JSON_MODE'] ?? 'true', FILTER_VALIDATE_BOOLEAN)) {
        $payload['response_format'] = ['type' => 'json_object'];
    }

    $headers = ['Content-Type: application/json'];
    if ($apiKey !== '' && $apiKey !== 'EMPTY') {
        $headers[] = 'Authorization: Bearer ' . $apiKey;
    }

    $ch = curl_init($baseUrl . '/chat/completions');
    curl_setopt_array($ch, [
        CURLOPT_POST           => true,
        CURLOPT_POSTFIELDS     => json_encode($payload, JSON_UNESCAPED_UNICODE),
        CURLOPT_HTTPHEADER     => $headers,
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_CONNECTTIMEOUT => 8,
        CURLOPT_TIMEOUT        => 90,
    ]);
    $resp     = curl_exec($ch);
    $httpCode = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
    $err      = curl_error($ch);

    if ($resp === false || $httpCode >= 400) {
        jsonError("VLM upstream error ({$httpCode}): " . ($err ?: mb_substr((string) $resp, 0, 300)), 502);
    }

    $data    = json_decode((string) $resp, true);
    $content = (string) ($data['choices'][0]['message']['content'] ?? '');
    $structured = $structuredMode ? extractJson($content) : null;

    jsonResponse([
        'engine'      => 'cloud-vlm',
        'model'       => $model,
        'raw_content' => $content,
        'structured'  => $structured,
        'text'        => $structured ? formatStructuredToText($structured) : trim($content),
    ]);
}

function extractJson(string $text): ?array
{
    if (preg_match('/```(?:json)?\s*(\{.*\})\s*```/s', $text, $m)) {
        $text = $m[1];
    }
    $start = strpos($text, '{');
    $end   = strrpos($text, '}');
    if ($start === false || $end === false || $end < $start) return null;

    $decoded = json_decode(substr($text, $start, $end - $start + 1), true);
    return is_array($decoded) ? $decoded : null;
}

function formatStructuredToText(array $data): string
{
    $lines = [];
    foreach ($data as $k => $v) {
        $valStr = is_array($v) ? json_encode($v, JSON_UNESCAPED_UNICODE) : (string) ($v ?? 'N/A');
        $lines[] = "{$k}: {$valStr}";
    }
    return implode("\n", $lines);
}
