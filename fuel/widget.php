<?php
/* دفتر البنزين: قراءة ملخص ودجت الآيفون (Scriptable) فقط. للقراءة فقط، ولا يعيد غير مستند settings/widget.
   الطلب يحمل رمز المزامنة في الترويسة X-Sync-Code، ويُحوَّل هنا إلى الحساب بنفس طريقة التطبيق. */
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');
function out($code, $data){ http_response_code($code); echo json_encode($data, JSON_UNESCAPED_UNICODE); exit; }

$code = isset($_SERVER['HTTP_X_SYNC_CODE']) ? trim(rawurldecode($_SERVER['HTTP_X_SYNC_CODE'])) : '';
if (mb_strlen($code, 'UTF-8') < 8 || strlen($code) > 400){ usleep(300000); out(401, ['error' => 'code']); }
$key = hash('sha256', 'fuel-sync-code|' . $code);
$acct = hash('sha256', 'fuel-sync|' . $key);
$base = dirname(__DIR__, 2) . '/fuel-data';
if (!is_dir($base)) $base = __DIR__ . '/data';
$f = $base . '/' . $acct . '/state.json';
if (!is_file($f)){ usleep(300000); out(404, ['error' => 'account']); }
$st = json_decode((string)file_get_contents($f), true);
$w = is_array($st) && isset($st['docs']['settings/widget']['d']) ? $st['docs']['settings/widget']['d'] : null;
if (!is_array($w)) out(404, ['error' => 'nowidget']);
out(200, ['w' => $w, 'now' => round(microtime(true) * 1000)]);
