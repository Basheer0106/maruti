<?php
// Enquiry API for Hostinger (plain PHP, no database).
//   POST   /api/enquiries        public: website contact form
//   GET    /api/enquiries        admin (header x-admin-key)
//   PATCH  /api/enquiries/{id}   admin: {"status":"New|Called|Closed"}
//   DELETE /api/enquiries/{id}   admin
require __DIR__ . '/config.php'; // defines ADMIN_KEY and ALLOW_ORIGINS

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
if ($origin !== '' && in_array($origin, ALLOW_ORIGINS, true)) {
    header('Access-Control-Allow-Origin: ' . $origin);
    header('Vary: Origin');
}
header('Access-Control-Allow-Headers: content-type,x-admin-key');
header('Access-Control-Allow-Methods: GET,POST,PATCH,DELETE,OPTIONS');

function out($code, $body) { http_response_code($code); echo json_encode($body, JSON_UNESCAPED_UNICODE); exit; }
function clean($v, $n) {
    $v = trim(preg_replace('/[\x00-\x1f]/', ' ', (string)($v ?? '')));
    return function_exists('mb_substr') ? mb_substr($v, 0, $n) : substr($v, 0, $n);
}

$method = $_SERVER['REQUEST_METHOD'];
if ($method === 'OPTIONS') out(204, new stdClass());

$dir = __DIR__ . '/data';
if (!is_dir($dir)) @mkdir($dir, 0755, true);
$file = $dir . '/enquiries.json';
$id = preg_replace('/[^A-Za-z0-9-]/', '', $_GET['id'] ?? '');

function load_rows($file) {
    if (!file_exists($file)) return [];
    $rows = json_decode((string)file_get_contents($file), true);
    return is_array($rows) ? $rows : [];
}
function save_rows($file, $rows) {
    file_put_contents($file, json_encode(array_slice($rows, 0, 1000), JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT), LOCK_EX);
}
function body() {
    $raw = file_get_contents('php://input');
    if (strlen($raw) > 20000) out(413, ['error' => 'too big']);
    $j = json_decode($raw, true);
    if (!is_array($j)) out(400, ['error' => 'bad json']);
    return $j;
}

if ($method === 'POST' && $id === '') {
    // at most 5 enquiries per visitor per 10 minutes
    $ip = $_SERVER['REMOTE_ADDR'] ?? 'x';
    $rl = $dir . '/rate.json';
    $hits = file_exists($rl) ? (json_decode((string)file_get_contents($rl), true) ?: []) : [];
    $now = time();
    foreach ($hits as $k => $list) { $hits[$k] = array_values(array_filter($list, fn($t) => $now - $t < 600)); if (!$hits[$k]) unset($hits[$k]); }
    $hits[$ip] = $hits[$ip] ?? [];
    $hits[$ip][] = $now;
    file_put_contents($rl, json_encode($hits), LOCK_EX);
    if (count($hits[$ip]) > 5) out(429, ['error' => 'Too many enquiries, please call us.']);

    $b = body();
    $name = clean($b['name'] ?? '', 80);
    $phone = clean($b['phone'] ?? '', 20);
    if ($name === '' || strlen(preg_replace('/\D/', '', $phone)) < 10) out(400, ['error' => 'Name and a 10-digit mobile number are required.']);
    $row = [
        'id' => bin2hex(random_bytes(16)), 'createdAt' => gmdate('c'), 'name' => $name, 'phone' => $phone,
        'vehicle' => clean($b['vehicle'] ?? '', 80), 'service' => clean($b['service'] ?? '', 60), 'message' => clean($b['message'] ?? '', 1000), 'status' => 'New',
    ];
    $rows = load_rows($file);
    array_unshift($rows, $row);
    save_rows($file, $rows);
    out(201, ['ok' => true]);
}

// everything below needs the admin key
$got = $_SERVER['HTTP_X_ADMIN_KEY'] ?? '';
if (ADMIN_KEY !== '' && !hash_equals(ADMIN_KEY, (string)$got)) out(401, ['error' => 'Wrong admin key']); // no key configured = open

if ($method === 'GET' && $id === '') out(200, load_rows($file));
if ($method === 'PATCH' && $id !== '') {
    $b = body(); $rows = load_rows($file); $hit = null;
    foreach ($rows as &$r) { if ($r['id'] === $id) { if (in_array($b['status'] ?? '', ['New', 'Called', 'Closed'], true)) $r['status'] = $b['status']; $hit = $r; } }
    unset($r);
    if (!$hit) out(404, ['error' => 'not found']);
    save_rows($file, $rows); out(200, $hit);
}
if ($method === 'DELETE' && $id !== '') {
    save_rows($file, array_values(array_filter(load_rows($file), fn($r) => $r['id'] !== $id)));
    out(200, ['ok' => true]);
}
out(405, ['error' => 'method not allowed']);
