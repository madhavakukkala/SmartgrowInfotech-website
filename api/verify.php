<?php
// Certificate and offer letter check for smartgrowinfotech.com/verify.
//
// Answers ONE exact ID at a time. The data file is made on the owner's
// computer (certificates/: pnpm export-verify) and uploaded to
//   <folder that holds public_html>/sgit-verify/records.json
// i.e. OUTSIDE public_html, so it can never be downloaded whole. It is not in git.
declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Robots-Tag: noindex, nofollow');
header('X-Content-Type-Options: nosniff');
header('Referrer-Policy: no-referrer');

function reply(array $body, int $status = 200): void
{
    http_response_code($status);
    echo json_encode($body, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'GET') {
    reply(['state' => 'error'], 405);
}

$raw = isset($_GET['id']) && is_string($_GET['id']) ? $_GET['id'] : '';
if ($raw === '' || strlen($raw) > 64 || !preg_match('//u', $raw)) {
    reply(['state' => 'invalid-format']);
}
// Tolerate lowercase, spaces and look-alike dashes typed by a visitor.
$id = strtoupper((string) preg_replace('/\s+/u', '', str_replace(['‐', '‑', '‒', '–', '—', '―', '−', '_'], '-', $raw)));
if (!preg_match('/^SGIT-(\d{4}-[A-Z]{2,4}|OL-\d{4})-[2-9A-HJKMNP-TV-Z]{6}$/', $id)) {
    reply(['state' => 'invalid-format', 'id' => $id]);
}

$file = dirname(__DIR__, 2) . '/sgit-verify/records.json';
if (!is_readable($file)) {
    reply(['state' => 'unavailable']);
}
$data = json_decode((string) file_get_contents($file), true);
if (!is_array($data) || !isset($data['records']) || !is_array($data['records'])) {
    reply(['state' => 'unavailable']);
}

$record = $data['records'][$id] ?? null;
if (!is_array($record)) {
    reply(['state' => 'not-found', 'id' => $id]);
}

$out = ['state' => isset($record['revoked']) ? 'revoked' : 'valid', 'id' => $id];
foreach (['kind', 'name', 'roll', 'role', 'start', 'end', 'issued', 'code', 'revoked'] as $key) {
    if (isset($record[$key]) && is_string($record[$key])) {
        $out[$key] = $record[$key];
    }
}
reply($out);
