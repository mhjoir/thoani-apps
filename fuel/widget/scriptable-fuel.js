// دفتر البنزين — ودجت Scriptable (صغير، وسط، وشاشة القفل)
// أول تشغيل: افتح السكربت داخل Scriptable واكتب رمز المزامنة نفسه اللي في التطبيق. يُحفظ في Keychain الجوال فقط.
const API = "https://thoani.com/fuel/widget.php";
const APP = "https://thoani.com/fuel/";
const KC = "fuel-sync-code";
const CACHE = FileManager.local().joinPath(FileManager.local().documentsDirectory(), "fuel-widget.json");

const C = {
  bg: Color.dynamic(new Color("#FFFFFF"), new Color("#1B1F27")),
  ink: Color.dynamic(new Color("#14213D"), new Color("#EEF1F6")),
  mut: Color.dynamic(new Color("#5B6577"), new Color("#A3ACBB")),
  line: Color.dynamic(new Color("#DDE2EA"), new Color("#2C323D")),
  g: Color.dynamic(new Color("#1E8E4E"), new Color("#5FD08A")),
  y: Color.dynamic(new Color("#C99700"), new Color("#F2C94C")),
  r: Color.dynamic(new Color("#D0312D"), new Color("#FF6B66")),
};
const n0 = v => Number(v).toLocaleString("en-US", { maximumFractionDigits: 0 });
const lv = rem => rem <= 50 ? C.r : rem < 150 ? C.y : C.g;

async function getCode() {
  if (Keychain.contains(KC)) return Keychain.get(KC);
  if (!config.runsInApp) return null;
  const a = new Alert();
  a.title = "رمز المزامنة";
  a.message = "اكتب رمز المزامنة نفسه المستخدم في دفتر البنزين";
  a.addSecureTextField("رمز المزامنة", "");
  a.addAction("حفظ"); a.addCancelAction("إلغاء");
  if (await a.presentAlert() !== 0) return null;
  const c = a.textFieldValue(0).trim();
  if (c.length < 8) return null;
  Keychain.set(KC, c);
  return c;
}

async function load(code) {
  const fm = FileManager.local();
  try {
    const q = new Request(API);
    q.headers = { "X-Sync-Code": encodeURIComponent(code) };
    q.timeoutInterval = 15;
    const j = await q.loadJSON();
    const st = q.response.statusCode;
    if (st === 200 && j && j.w) { fm.writeString(CACHE, JSON.stringify(j.w)); return { w: j.w, live: true }; }
    if (st === 401 || (st === 404 && j && j.error === "account")) { if (config.runsInApp) Keychain.remove(KC); return { err: "رمز المزامنة غير صحيح" }; }
    if (st === 404) return { err: "افتح دفتر البنزين مرة ليتجهّز الودجت" };
  } catch (e) {}
  if (fm.fileExists(CACHE)) return { w: JSON.parse(fm.readString(CACHE)), live: false };
  return { err: "تعذّر الاتصال" };
}

// التقدير مرتين يومياً (8:15 ص و5:30 م) بعد آخر قراءة حقيقية، بنفس حساب التطبيق
function slotTimes(baseMs, max, slots) {
  const out = [], d = new Date(baseMs); d.setHours(0, 0, 0, 0);
  for (let i = 0; i < 10; i++) { for (const m of slots) { const t = new Date(d.getFullYear(), d.getMonth(), d.getDate(), Math.floor(m / 60), m % 60).getTime(); if (t > baseMs && out.length < max + 1) out.push(t); } d.setDate(d.getDate() + 1); }
  return out;
}
function calc(w) {
  const slots = w.slots || [495, 1050], max = w.max || 14, per = w.daily ? w.daily / slots.length : 0;
  const all = w.baseMs && per ? slotTimes(w.baseMs, max, slots) : [], now = Date.now();
  const past = all.filter(t => t <= now).slice(0, max), steps = past.length;
  const kmAt = t => { const g = new Date(t).getDay(); return w.km ? w.km[g === 5 || g === 6 ? 1 : 0] / slots.length : per; };
  const add = past.reduce((a, t) => a + kmAt(t), 0), o = {};
  o.odo = w.base != null ? Math.round(w.base + add) : null;
  o.est = steps > 0;
  if (w.remBase != null) { const r = w.remBase - add; o.rem = Math.max(0, Math.round(r)); o.over = r <= 0; o.pct = w.range ? Math.max(0, Math.min(1, r / w.range)) : null; }
  if (w.oil && w.oil.remBase != null) o.oil = Math.round(w.oil.remBase - add);
  if (w.oil && w.oil.due) o.oilDays = Math.round((new Date(w.oil.due + "T12:00") - Date.now()) / 864e5);
  o.next = steps < max && all[steps] ? new Date(all[steps] + 60e3) : null;
  return o;
}
function oilText(o) {
  if (o.oil == null && o.oilDays == null) return "—";
  if ((o.oil != null && o.oil <= 0) || (o.oilDays != null && o.oilDays <= 0)) return "حان";
  return o.oil != null ? n0(o.oil) + " كم" : o.oilDays + " يوم";
}
function oilColor(o) {
  if ((o.oil != null && o.oil <= 0) || (o.oilDays != null && o.oilDays <= 0)) return C.r;
  if ((o.oil != null && o.oil <= 1000) || (o.oilDays != null && o.oilDays <= 30)) return C.y;
  return C.g;
}
function txt(s, t, size, color, bold) {
  const x = s.addText(t);
  x.font = bold ? Font.boldSystemFont(size) : Font.systemFont(size);
  x.textColor = color; x.lineLimit = 1; x.minimumScaleFactor = 0.6;
  return x;
}
function bar(s, pct, color, width) {
  const d = new DrawContext(); d.size = new Size(width, 6); d.opaque = false; d.respectScreenScale = true;
  const p = new Path(); p.addRoundedRect(new Rect(0, 0, width, 6), 3, 3); d.addPath(p); d.setFillColor(C.line); d.fillPath();
  const f = Math.max(0, Math.min(1, pct || 0)) * width;
  if (f > 0) { const q = new Path(); q.addRoundedRect(new Rect(width - f, 0, f, 6), 3, 3); d.addPath(q); d.setFillColor(color); d.fillPath(); }
  s.addImage(d.getImage()).imageSize = new Size(width, 6);
}

function homeWidget(res, fam) {
  const w = new ListWidget(); w.url = APP; w.backgroundColor = C.bg; w.setPadding(12, 14, 12, 14);
  if (res.err) { txt(w, "دفتر البنزين", 13, C.mut, true); w.addSpacer(6); const t = txt(w, res.err, 14, C.ink, true); t.lineLimit = 3; return w; }
  const v = res.w, o = calc(v);
  if (o.next) w.refreshAfterDate = o.next;
  const head = w.addStack(); head.centerAlignContent();
  txt(head, "⛽ دفتر البنزين", 12, C.mut, true); head.addSpacer();
  if (!res.live) txt(head, "بدون اتصال", 10, C.mut, false);
  w.addSpacer(4);
  const color = o.rem != null ? lv(o.rem) : C.mut;
  if (fam === "medium") {
    const row = w.addStack(); row.layoutHorizontally(); row.topAlignContent();
    const a = row.addStack(); a.layoutVertically();
    txt(a, "الباقي للتعبئة", 12, C.mut, false);
    const big = a.addStack(); big.bottomAlignContent();
    txt(big, o.rem != null ? n0(o.rem) : "—", 34, color, true); big.addSpacer(3); txt(big, "كم", 13, C.mut, false);
    if (o.pct != null) { a.addSpacer(3); bar(a, o.pct, color, 130); }
    if (o.over) txt(a, "من الاحتياطي", 11, C.r, true);
    row.addSpacer();
    const b = row.addStack(); b.layoutVertically();
    txt(b, "تغيير الزيت", 12, C.mut, false);
    txt(b, oilText(o), 22, oilColor(o), true);
    b.addSpacer(6);
    txt(b, "العداد" + (o.est ? " ≈" : ""), 12, C.mut, false);
    txt(b, o.odo != null ? n0(o.odo) + " كم" : "—", 17, C.ink, true);
    w.addSpacer();
    txt(w, (v.car ? v.car + " · " : "") + (o.est ? "العداد تقديري ويتحدّث 8:15 ص و5:30 م" : "آخر قراءة حقيقية"), 10, C.mut, false);
  } else {
    txt(w, "الباقي للتعبئة", 11, C.mut, false);
    const big = w.addStack(); big.bottomAlignContent();
    txt(big, o.rem != null ? n0(o.rem) : "—", 30, color, true); big.addSpacer(3); txt(big, "كم", 12, C.mut, false);
    if (o.pct != null) { w.addSpacer(2); bar(w, o.pct, color, 120); }
    w.addSpacer();
    const r1 = w.addStack(); txt(r1, "الزيت", 11, C.mut, false); r1.addSpacer(); txt(r1, oilText(o), 12, oilColor(o), true);
    const r2 = w.addStack(); txt(r2, "العداد" + (o.est ? " ≈" : ""), 11, C.mut, false); r2.addSpacer(); txt(r2, o.odo != null ? n0(o.odo) : "—", 12, C.ink, true);
  }
  return w;
}

function lockWidget(res, fam) {
  const w = new ListWidget(); w.url = APP;
  if (res.err) { txt(w, fam === "accessoryInline" ? "⛽ افتح Scriptable" : "⛽ " + res.err, 12, Color.white(), true); return w; }
  const o = calc(res.w);
  if (o.next) w.refreshAfterDate = o.next;
  const rem = o.rem != null ? n0(o.rem) : "—";
  if (fam === "accessoryInline") { txt(w, "⛽ " + rem + " كم · الزيت " + oilText(o), 12, Color.white(), true); return w; }
  if (fam === "accessoryCircular") {
    w.addAccessoryWidgetBackground = true;
    const s = w.addStack(); s.layoutVertically(); s.centerAlignContent();
    const a = s.addStack(); a.addSpacer(); txt(a, "⛽", 11, Color.white(), false); a.addSpacer();
    const b = s.addStack(); b.addSpacer(); txt(b, rem, 16, Color.white(), true); b.addSpacer();
    const c = s.addStack(); c.addSpacer(); txt(c, "كم", 9, Color.white(), false); c.addSpacer();
    return w;
  }
  txt(w, "⛽ الباقي " + rem + " كم" + (o.over ? " · احتياطي" : ""), 13, Color.white(), true);
  txt(w, "الزيت: " + oilText(o), 12, Color.white(), false);
  txt(w, "العداد " + (o.est ? "≈ " : "") + (o.odo != null ? n0(o.odo) : "—"), 12, Color.white(), false);
  return w;
}

const code = await getCode();
const res = code ? await load(code) : { err: "افتح السكربت في Scriptable واكتب رمز المزامنة" };
const fam = config.widgetFamily || "medium";
const widget = fam.indexOf("accessory") === 0 ? lockWidget(res, fam) : homeWidget(res, fam === "small" ? "small" : "medium");
if (config.runsInWidget) Script.setWidget(widget);
else await widget.presentMedium();
Script.complete();
