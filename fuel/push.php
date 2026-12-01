<?php
/* دفتر البنزين: تسجيل اشتراك تنبيه العداد وموعد التنبيه القادم. لا يستقبل أي بيانات عن السيارة: عنوان الإشعار والموعد فقط. */
require __DIR__ . '/push-lib.php';
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');
function out($code, $data){ http_response_code($code); echo json_encode($data); exit; }

$origin = isset($_SERVER['HTTP_ORIGIN']) ? $_SERVER['HTTP_ORIGIN'] : '';
if ($origin !== '' && parse_url($origin, PHP_URL_HOST) !== preg_replace('/:\d+$/', '', $_SERVER['HTTP_HOST'])) out(403, ['error' => 'origin']);
$dir = push_base(); if (!$dir) out(500, ['error' => 'storage']);
$keys = push_keys($dir); if (!$keys) out(500, ['error' => 'keys']);
$a = isset($_GET['a']) ? $_GET['a'] : '';

if ($a === 'key') out(200, ['key' => $keys['pub']]);
if ($_SERVER['REQUEST_METHOD'] !== 'POST') out(405, ['error' => 'method']);
$in = json_decode(file_get_contents('php://input', false, null, 0, 4096), true);
$ep = is_array($in) && isset($in['endpoint']) ? $in['endpoint'] : '';
if (!push_endpoint_ok($ep)) out(400, ['error' => 'endpoint']);
$f = $dir . '/s_' . hash('sha256', $ep) . '.json';

if ($a === 'off'){ @unlink($f); out(200, ['ok' => true]); }
if ($a === 'due'){
  $due = isset($in['due']) ? (int)$in['due'] : 0;            /* ثوانٍ */
  if ($due < 1700000000 || $due > time() + 90 * 86400) out(400, ['error' => 'due']);
  if (!is_file($f) && count((array)glob($dir . '/s_*.json')) >= 200) out(429, ['error' => 'full']);
  $old = is_file($f) ? json_decode(file_get_contents($f), true) : null;
  $sent = is_array($old) && isset($old['due'], $old['sent']) && (int)$old['due'] === $due ? (bool)$old['sent'] : false;
  file_put_contents($f, json_encode(['endpoint' => $ep, 'due' => $due, 'sent' => $sent, 'at' => time()]), LOCK_EX);
  out(200, ['ok' => true]);
}
out(400, ['error' => 'action']);
