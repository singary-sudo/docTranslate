<?php
declare(strict_types=1);

function download(string $id): void
{
    $stmt = db()->prepare('SELECT * FROM documents WHERE id = ?');
    $stmt->execute([(int) $id]);
    $row = $stmt->fetch();
    if (!$row) jsonError('Not found', 404);

    $e = static fn (?string $v): string => htmlspecialchars((string) $v, ENT_QUOTES, 'UTF-8');

    $structuredHtml = '';
    $rawStructured = $row['structured_data'] ?? null;
    $data = is_string($rawStructured) ? json_decode($rawStructured, true) : $rawStructured;

    if (is_array($data) && count($data) > 0) {
        $structuredHtml .= '<h3>結構化提取摘要</h3>'
            . '<table border="1" cellpadding="6" cellspacing="0" '
            . 'style="width:100%;border-collapse:collapse;margin-bottom:16px;">';
        foreach ($data as $k => $v) {
            $val = is_array($v)
                ? $e(json_encode($v, JSON_UNESCAPED_UNICODE))
                : $e((string) ($v ?? '-'));
            $structuredHtml .= '<tr><th style="background:#f4f4f4;text-align:left;width:30%;">'
                . $e((string) $k) . "</th><td>{$val}</td></tr>";
        }
        $structuredHtml .= '</table>';
    }

    $html = '<html><head><meta charset="utf-8">'
          . '<style>body{font-family:sans-serif;padding:24px;line-height:1.6;}'
          . 'h2{border-bottom:2px solid #333;padding-bottom:8px;}'
          . '.meta{color:#666;font-size:12px;margin-bottom:16px;}'
          . '.content{white-space:pre-wrap;background:#fafafa;padding:12px;border:1px solid #eee;}</style>'
          . '</head><body>'
          . '<h2>' . $e($row['title']) . '</h2>'
          . '<div class="meta">引擎: ' . $e($row['ocr_engine'])
          . ' | 模板: ' . $e($row['template_id'])
          . ' | 時間: ' . $e($row['created_at']) . '</div>'
          . $structuredHtml
          . '<h3>完整校對文本</h3>'
          . '<div class="content">' . nl2br($e($row['edited_text'])) . '</div>'
          . '</body></html>';

    if (!class_exists(\Mpdf\Mpdf::class)) {
        jsonError('mPDF not installed — run `composer install` inside backend/', 503);
    }

    $tempDir = sys_get_temp_dir() . '/mpdf';
    if (!is_dir($tempDir)) {
        mkdir($tempDir, 0775, true);
    }

    $mpdf = new \Mpdf\Mpdf([
        'tempDir'          => $tempDir,
        'autoScriptToLang' => true,
        'autoLangToFont'   => true,
    ]);
    $mpdf->WriteHTML($html);
    $mpdf->Output('document-' . $id . '.pdf', \Mpdf\Output\Destination::INLINE);
}
