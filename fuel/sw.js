/* دفتر البنزين: تشغيل بدون اتصال. غيّر رقم النسخة عند كل تحديث للملفات. */
var CACHE = "fuel-log-v20", PRE = "fuel-log-";
var SHELL = ["./", "index.html", "standalone.js", "manifest.webmanifest", "icon-192.png", "icon-512.png", "icon-180.png"];

self.addEventListener("install", function(e){
  e.waitUntil(caches.open(CACHE).then(function(c){
    return c.addAll(SHELL.map(function(u){ return new Request(u, {cache:"reload"}); }));
  }).then(function(){ return self.skipWaiting(); }));
});
self.addEventListener("activate", function(e){
  e.waitUntil(caches.keys().then(function(keys){
    return Promise.all(keys.filter(function(k){ return k !== CACHE && k.indexOf(PRE) === 0; }).map(function(k){ return caches.delete(k); }));
  }).then(function(){ return self.clients.claim(); }));
});
self.addEventListener("fetch", function(e){
  var url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return;
  /* الشبكة أولاً مع تجاوز ذاكرة المتصفح حتى تصل التحديثات فوراً، ثم النسخة المخزنة عند انقطاع الاتصال */
  var nav = e.request.mode === "navigate", bare = !url.search;
  function kept(){ return caches.match(e.request, {ignoreSearch:true, ignoreVary:true}).then(function(hit){ return hit || (nav ? caches.match("index.html", {ignoreVary:true}) : undefined); }); }
  var net = fetch(e.request.url, {cache:"no-cache", credentials:"same-origin"}).then(function(res){
    if (res.ok){ if (bare){ var copy = res.clone(); caches.open(CACHE).then(function(c){ return c.put(e.request, copy); }).catch(function(){}); } return res; }
    return kept().then(function(hit){ return hit || res; });
  }).catch(function(){ return kept().then(function(hit){ return hit || Response.error(); }); });
  /* اتصال بطيء: بعد 5 ثوانٍ تُفتح النسخة المخزنة إن وُجدت بدل الانتظار */
  var slow = new Promise(function(ok){ setTimeout(function(){ kept().then(function(hit){ if (hit) ok(hit); }).catch(function(){}); }, 5000); });
  e.respondWith(Promise.race([net, slow]));
});

/* تنبيه العداد: الخادم يرسل إشعاراً بلا محتوى، والنص يُحدَّد هنا من الحالة المحفوظة على الجهاز.
   الأولوية: عند 50 كم فأقل تنبيه البنزين ورقمه على الأيقونة، وفيما عدا ذلك تنبيه تسجيل العداد. */
self.addEventListener("push", function(e){
  e.waitUntil(caches.open("fuelstate-v1").then(function(c){ return c.match("./__state"); }).then(function(r){ return r ? r.json() : null; }).catch(function(){ return null; }).then(function(st){
    /* الباقي التقديري وقت وصول الإشعار: ينقص منه نصف ممشى اليوم (أيام العمل، أو الجمعة والسبت) عند كل موعد (8:15 ص و5:30 م) مرّ منذ آخر قراءة حقيقية (حتى 7 أيام) */
    if (st && st.est && st.est.rem0 != null && st.est.per > 0 && st.est.baseMs > 0 && st.est.slots){
      var k = 0, gone = 0, d = new Date(st.est.baseMs), now = Date.now(), max = st.est.max || 14; d.setHours(0, 0, 0, 0);
      for (var i = 0; i < 9; i++){ st.est.slots.forEach(function(m){ var t = new Date(d.getFullYear(), d.getMonth(), d.getDate(), Math.floor(m / 60), m % 60).getTime(); if (t > st.est.baseMs && t <= now && k < max){ var g = new Date(t).getDay(); k++; gone += st.est.km ? st.est.km[g === 5 || g === 6 ? 1 : 0] / st.est.slots.length : st.est.per; } }); d.setDate(d.getDate() + 1); }
      st.rem = Math.max(0, st.est.rem0 - gone);
    }
    var low = st && st.rem != null && st.rem <= 50;
    var title = low ? "البنزين: باقي " + Math.round(st.rem) + " كم" : "سجّل قراءة العداد";
    var body = low ? "اقترب موعد التعبئة، وسجّل قراءة العداد." : "مرّت أكثر من 6 ساعات على آخر قراءة للعداد.";
    var jobs = [self.registration.showNotification(title, {body:body, tag:"fuel-odo", icon:"icon-192.png", dir:"rtl", lang:"ar"})];
    try { if (self.navigator && self.navigator.setAppBadge) jobs.push(self.navigator.setAppBadge(low ? Math.max(1, Math.round(st.rem)) : 1)); } catch(x){}
    return Promise.all(jobs.map(function(p){ return Promise.resolve(p).catch(function(){}); }));
  }));
});
self.addEventListener("notificationclick", function(e){
  e.notification.close();
  e.waitUntil(self.clients.matchAll({type:"window", includeUncontrolled:true}).then(function(list){
    for (var i = 0; i < list.length; i++) if ("focus" in list[i]) return list[i].focus();
    return self.clients.openWindow ? self.clients.openWindow("./") : null;
  }));
});
