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
/* السكربت القديم في الجوال يضيف رقماً ثابتاً (daily ÷ 2) لكل موعد. هنا تُحسب المواعيد التي مرّت بكيلومترات يومها
   (km: أيام العمل، ثم الجمعة والسبت) ويبقى للسكربت الموعد الأخير وما بعده، فتصح النتيجة بالسكربت القديم والجديد. */
function rebase($w, $nowMs){
  if (empty($w['km']) || count($w['km']) < 2 || empty($w['slots']) || empty($w['baseMs'])) return $w;
  $tz = new DateTimeZone('Asia/Riyadh'); $n = count($w['slots']); $max = isset($w['max']) ? (int)$w['max'] : 14;
  $d = (new DateTime('@' . intdiv((int)$w['baseMs'], 1000)))->setTimezone($tz)->setTime(0, 0); $past = [];
  $rate = function($day) use ($w){ return $w['km'][in_array($day->format('w'), ['5', '6'], true) ? 1 : 0]; };
  for ($i = 0; $i < 9; $i++, $d->modify('+1 day')) foreach ($w['slots'] as $m) {
    $t = (clone $d)->setTime(intdiv($m, 60), $m % 60)->getTimestamp() * 1000;
    if ($t > $w['baseMs'] && $t <= $nowMs && count($past) < $max) $past[] = [$t, $rate($d)];
  }
  if (!$past) { $w['daily'] = $rate((new DateTime('@' . intdiv((int)$nowMs, 1000)))->setTimezone($tz)); return $w; }
  $last = array_pop($past); $add = 0; foreach ($past as $p) $add += $p[1] / $n;
  if (isset($w['base'])) $w['base'] += $add;
  if (isset($w['remBase'])) $w['remBase'] -= $add;
  if (isset($w['oil']['remBase'])) $w['oil']['remBase'] -= $add;
  $w['baseMs'] = $last[0] - 1000; $w['daily'] = $last[1]; $w['max'] = $max - count($past);
  return $w;
}
$nowMs = (int)round(microtime(true) * 1000);
out(200, ['w' => rebase($w, $nowMs), 'now' => $nowMs]);
