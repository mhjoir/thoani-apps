<?php
/* دفتر البنزين: يُشغَّل من مهمة مجدولة على الخادم فقط. يرسل تنبيه العداد لمن حان موعده، مرة واحدة لكل موعد. */
if (php_sapi_name() !== 'cli'){ http_response_code(404); exit; }
require __DIR__ . '/push-lib.php';
$dir = push_base(); if (!$dir) exit(1);
$keys = push_keys($dir); if (!$keys) exit(1);
$now = time(); $n = 0;
foreach ((array)glob($dir . '/s_*.json') as $f){
  $s = json_decode((string)@file_get_contents($f), true);
  if (!is_array($s) || empty($s['endpoint']) || !push_endpoint_ok($s['endpoint'])){ @unlink($f); continue; }
  if (!empty($s['sent']) || (int)$s['due'] > $now) continue;
  if ($now - (int)$s['due'] > 7 * 86400){ $s['sent'] = true; file_put_contents($f, json_encode($s), LOCK_EX); continue; }
  $code = push_send($keys, $s['endpoint']);
  if ($code === 404 || $code === 410){ @unlink($f); continue; }
  if ($code >= 200 && $code < 300){ $s['sent'] = true; $s['sentAt'] = $now; $n++; }
  $s['code'] = $code; $s['tries'] = (isset($s['tries']) ? (int)$s['tries'] : 0) + 1;
  if ($s['tries'] >= 20) $s['sent'] = true;
  file_put_contents($f, json_encode($s), LOCK_EX);
}
echo "sent $n\n";
