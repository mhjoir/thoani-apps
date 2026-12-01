<?php
/* دفتر البنزين: تنبيه العداد. دوال مشتركة بين push.php (تسجيل الاشتراك) و push-cron.php (الإرسال).
   المفاتيح والاشتراكات تُحفظ في مجلد البيانات على الخادم، لا في المستودع. */

function push_base(){
  $base = dirname(__DIR__, 2) . '/fuel-data';
  if (!is_dir($base) && !@mkdir($base, 0700, true)) {
    $base = __DIR__ . '/data';
    if (!is_dir($base)) @mkdir($base, 0700, true);
    if (!file_exists($base . '/.htaccess')) @file_put_contents($base . '/.htaccess', "Require all denied\nDeny from all\n");
  }
  $dir = $base . '/push';
  if (!is_dir($dir)) @mkdir($dir, 0700, true);
  return is_dir($dir) && is_writable($dir) ? $dir : null;
}
function b64u($s){ return rtrim(strtr(base64_encode($s), '+/', '-_'), '='); }

/* مفتاح VAPID: يُنشأ مرة واحدة على الخادم */
function push_keys($dir){
  $f = $dir . '/vapid.pem';
  if (!is_file($f)) {
    $k = openssl_pkey_new(['curve_name' => 'prime256v1', 'private_key_type' => OPENSSL_KEYTYPE_EC]);
    if (!$k || !openssl_pkey_export($k, $pem)) return null;
    file_put_contents($f, $pem, LOCK_EX); @chmod($f, 0600);
  }
  $k = openssl_pkey_get_private(file_get_contents($f));
  if (!$k) return null;
  $d = openssl_pkey_get_details($k);
  if (empty($d['ec']['x']) || empty($d['ec']['y'])) return null;
  $pub = "\x04" . str_pad($d['ec']['x'], 32, "\0", STR_PAD_LEFT) . str_pad($d['ec']['y'], 32, "\0", STR_PAD_LEFT);
  return ['key' => $k, 'pub' => b64u($pub)];
}

/* خوادم الإشعارات المسموح بها فقط */
function push_endpoint_ok($ep){
  if (!is_string($ep) || strlen($ep) > 1000) return false;
  $u = parse_url($ep);
  if (!$u || ($u['scheme'] ?? '') !== 'https' || empty($u['host']) || isset($u['port']) || isset($u['user'])) return false;
  $h = strtolower($u['host']);
  foreach (['.push.apple.com', '.googleapis.com', '.mozilla.com', '.notify.windows.com'] as $suf)
    if (substr($h, -strlen($suf)) === $suf) return true;
  return false;
}

/* توقيع ES256: تحويل توقيع DER إلى r|s */
function push_jwt($keys, $aud){
  $h = b64u(json_encode(['typ' => 'JWT', 'alg' => 'ES256']));
  $c = b64u(json_encode(['aud' => $aud, 'exp' => time() + 6 * 3600, 'sub' => 'https://thoani.com/fuel/'], JSON_UNESCAPED_SLASHES));
  if (!openssl_sign($h . '.' . $c, $der, $keys['key'], OPENSSL_ALGO_SHA256)) return null;
  $o = 2; if (ord($der[1]) & 0x80) $o += ord($der[1]) & 0x7f;
  $rl = ord($der[$o + 1]); $r = substr($der, $o + 2, $rl); $o += 2 + $rl;
  $sl = ord($der[$o + 1]); $s = substr($der, $o + 2, $sl);
  $r = str_pad(ltrim($r, "\0"), 32, "\0", STR_PAD_LEFT); $s = str_pad(ltrim($s, "\0"), 32, "\0", STR_PAD_LEFT);
  return $h . '.' . $c . '.' . b64u($r . $s);
}

/* إشعار بلا محتوى: يوقظ التطبيق ليعرض التنبيه من بياناته المحفوظة على الجهاز */
function push_send($keys, $ep){
  $u = parse_url($ep);
  $jwt = push_jwt($keys, 'https://' . $u['host']);
  if (!$jwt) return 0;
  $ch = curl_init($ep);
  curl_setopt_array($ch, [CURLOPT_POST => true, CURLOPT_POSTFIELDS => '', CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 15,
    CURLOPT_FOLLOWLOCATION => false, CURLOPT_PROTOCOLS => CURLPROTO_HTTPS,
    CURLOPT_HTTPHEADER => ['Authorization: vapid t=' . $jwt . ', k=' . $keys['pub'], 'TTL: 14400', 'Urgency: high', 'Content-Length: 0']]);
  curl_exec($ch);
  $code = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
  curl_close($ch);
  return $code;
}
