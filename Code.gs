/**
 * Bills: the private back end. Runs in your own Google account, bound to your Bills sheet.
 * Nothing is returned without the app password or a signed-in session.
 * @OnlyCurrentDoc
 */
const TABS = {
  Bills: ['id', 'name', 'amt', 'freq', 'start', 'acct', 'who', 'note', 'chk', 'dd', 'url'],
  Paid: ['key', 'bill', 'date', 'at', 'amt', 'via'],
  Settings: ['key', 'value'],
  FromEmail: ['date', 'bill', 'name', 'amt', 'auto', 'source'],
  Payments: ['id', 'date', 'bill', 'name', 'amt', 'result', 'source', 'used']
};
const DAYS_IN = 30, TRIES = 5, LOCK_MIN = 15, ROUNDS = 1000;
const props = () => PropertiesService.getScriptProperties();

function onOpen() {
  SpreadsheetApp.getUi().createMenu('Bills app')
    .addItem('Set up tabs', 'setup')
    .addItem('Sign out all devices', 'signOutAll')
    .addItem('Forget the app password', 'forgetPassword').addToUi();
}
function setup() {
  const ss = SpreadsheetApp.getActive();
  Object.keys(TABS).forEach(n => {
    const s = ss.getSheetByName(n) || ss.insertSheet(n), h = TABS[n];
    s.getRange(1, 1, s.getMaxRows(), h.length).setNumberFormat('@');
    s.getRange(1, 1, 1, h.length).setValues([h]).setFontWeight('bold');
    s.setFrozenRows(1);
  });
}
function signOutAll() { props().deleteProperty('sessions'); }
function forgetPassword() { ['pw', 'salt', 'sessions', 'fails', 'until'].forEach(k => props().deleteProperty(k)); }

function doGet(e) {
  const q = (e && e.parameter && e.parameter.q) || '';
  if (q === 'paid') {
    const paid = {};
    rows('Paid').forEach(r => { if (r.key) paid[r.key] = { b: r.bill, d: r.date }; });
    return ContentService.createTextOutput(JSON.stringify({ ok: true, paid }))
      .setMimeType(ContentService.MimeType.JSON);
  }
  return ContentService.createTextOutput('Bills is running.');
}
function doPost(e) {
  let out;
  const lock = LockService.getScriptLock();
  try {
    if (!lock.tryLock(20000)) out = { error: 'busy' };
    else out = handle(JSON.parse(e.postData.contents));
  } catch (x) { out = { error: 'bad' }; } finally { try { lock.releaseLock(); } catch (x) {} }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

function handle(q) {
  const a = q && q.action;
  if (a === 'status') return { ok: true, hasPassword: !!props().getProperty('pw') };
  if (a === 'widgetPaid') {
    const paid = {};
    rows('Paid').forEach(r => { if (r.key) paid[r.key] = { b: r.bill, d: r.date }; });
    return { ok: true, paid };
  }
  if (a === 'create') {
    if (props().getProperty('pw')) return { error: 'exists' };
    if (!goodPw(q.password)) return { error: 'short' };
    setPw(q.password);
    return { ok: true, token: newSession() };
  }
  if (a === 'login') { const bad = checkPw(q.password); return bad || { ok: true, token: newSession() }; }
  if (!signedIn(q.token)) return { error: 'auth' };
  switch (a) {
    case 'logout': dropSession(q.token); return { ok: true };
    case 'changePassword': {
      const bad = checkPw(q.old); if (bad) return bad;
      if (!goodPw(q.password)) return { error: 'short' };
      signOutAll(); setPw(q.password);
      return { ok: true, token: newSession() };
    }
    case 'getAll': return getAll();
    case 'saveBill': upsert('Bills', 'id', cleanBill(q.bill)); return { ok: true };
    case 'deleteBill': remove('Bills', 'id', String(q.id)); return { ok: true };
    case 'setPaid': {
      const r = q.rec || {};
      upsert('Paid', 'key', { key: okId(q.key), bill: r.bill, date: r.date, at: r.at, amt: num(r.amt), via: r.via || '' });
      if (r.pay) markUsed(String(r.pay));
      return { ok: true };
    }
    case 'unsetPaid': remove('Paid', 'key', String(q.key)); return { ok: true };
    case 'saveSettings': putSettings(q.settings); return { ok: true };
    case 'importAll': {
      if (!Array.isArray(q.bills) || q.bills.length > 500) return { error: 'bad' };
      const rows = q.bills.map(cleanBill);
      replaceAll('Bills', rows);
      Object.keys(q.paid || {}).forEach(k => { const r = q.paid[k]; upsert('Paid', 'key', { key: okId(k), bill: r.bill, date: r.date, at: r.at, amt: num(r.amt), via: r.via || '' }); });
      putSettings(q.settings);
      return { ok: true };
    }
  }
  return { error: 'bad' };
}

/* ---- password and sessions: kept in script properties, never in the sheet ---- */
const goodPw = p => typeof p === 'string' && p.length >= 8 && p.length <= 200;
const hex = b => b.map(x => ('0' + (x & 255).toString(16)).slice(-2)).join('');
const sha = s => hex(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, s, Utilities.Charset.UTF_8));
const rand = () => Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '');
function stretch(p, salt) { let h = sha(salt + ':' + p); for (let i = 0; i < ROUNDS; i++) h = sha(h + salt + p); return h; }
function setPw(p) { const salt = rand(); props().setProperties({ salt: salt, pw: stretch(p, salt) }); props().deleteProperty('fails'); props().deleteProperty('until'); }
function same(a, b) { let d = a.length ^ b.length; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i % (b.length || 1)); return d === 0; }
function checkPw(p) {
  const P = props(), until = +P.getProperty('until') || 0, now = Date.now();
  if (until > now) return { error: 'locked', minutes: Math.ceil((until - now) / 6e4) };
  const pw = P.getProperty('pw'); if (!pw) return { error: 'bad' };
  if (typeof p === 'string' && p.length <= 200 && same(stretch(p, P.getProperty('salt')), pw)) { P.deleteProperty('fails'); P.deleteProperty('until'); return null; }
  const f = (+P.getProperty('fails') || 0) + 1;
  if (f >= TRIES) { P.setProperty('until', String(now + LOCK_MIN * 6e4)); P.deleteProperty('fails'); return { error: 'locked', minutes: LOCK_MIN }; }
  P.setProperty('fails', String(f));
  return { error: 'wrong', left: TRIES - f };
}
function sessions() { const s = JSON.parse(props().getProperty('sessions') || '{}'), n = Date.now(); Object.keys(s).forEach(k => { if (s[k] < n) delete s[k]; }); return s; }
function newSession() {
  const t = rand(), s = sessions(), ks = Object.keys(s).sort((a, b) => s[a] - s[b]);
  while (ks.length >= 20) delete s[ks.shift()];
  s[sha(t)] = Date.now() + DAYS_IN * 864e5;
  props().setProperty('sessions', JSON.stringify(s)); return t;
}
function signedIn(t) { return typeof t === 'string' && t.length === 64 && !!sessions()[sha(t)]; }
function dropSession(t) { const s = sessions(); delete s[sha(t)]; props().setProperty('sessions', JSON.stringify(s)); }

/* ---- the sheet ---- */
const num = v => { const n = Number(String(v == null ? '' : v).replace(/[$,\s]/g, '')); return isFinite(n) ? Math.round(n * 100) / 100 : 0; };
const yes = v => v === true || /^(true|yes|1)$/i.test(String(v));
const okDate = v => /^\d{4}-\d\d-\d\d$/.test(String(v));
const okId = v => { if (!/^[\w.~:@+-]{1,90}$/.test(String(v))) throw new Error('id'); return String(v); };
const safe = v => { const s = typeof v === 'boolean' ? (v ? 'TRUE' : 'FALSE') : String(v == null ? '' : v).slice(0, 300); return /^[=+@]/.test(s) ? "'" + s : s; };
const tab = n => SpreadsheetApp.getActive().getSheetByName(n);
function rows(n) {
  const s = tab(n), last = s ? s.getLastRow() : 0; if (last < 2) return [];
  const w = TABS[n].length;
  return s.getRange(2, 1, last - 1, w).getDisplayValues().map((r, i) => { const o = { _r: i + 2 }; TABS[n].forEach((h, c) => { o[h] = r[c]; }); return o; });
}
function put(n, r, o) {
  const s = tab(n), g = s.getRange(r, 1, 1, TABS[n].length);
  g.setNumberFormat('@'); g.setValues([TABS[n].map(h => safe(o[h]))]);
}
function upsert(n, k, o) { const f = rows(n).find(r => r[k] === String(o[k])); put(n, f ? f._r : tab(n).getLastRow() + 1, o); }
function remove(n, k, v) { const f = rows(n).filter(r => r[k] === v).reverse(); f.forEach(r => tab(n).deleteRow(r._r)); }
function replaceAll(n, list) {
  const s = tab(n), w = TABS[n].length, last = s.getLastRow();
  if (last > 1) s.getRange(2, 1, last - 1, w).clearContent();
  if (list.length) { const g = s.getRange(2, 1, list.length, w); g.setNumberFormat('@'); g.setValues(list.map(o => TABS[n].map(h => safe(o[h])))); }
}
function cleanBill(b) {
  if (!b || !okDate(b.start) || !/^[wfmqyo]$/.test(b.freq)) throw new Error('bill');
  return { id: okId(b.id), name: String(b.name).slice(0, 40), amt: num(b.amt), freq: b.freq, start: b.start, acct: String(b.acct || 'Primary').slice(0, 20),
    who: b.who === 'Partner' ? 'Partner' : 'Me', note: String(b.note || '').slice(0, 80), chk: !!b.chk, dd: !!b.dd, url: /^https:\/\/\S+$/i.test(b.url || '') ? String(b.url).slice(0, 300) : '' };
}
function putSettings(o) {
  ['income', 'payday', 'remind', 'lastSync'].forEach(k => { if (o && o[k] !== undefined) upsert('Settings', 'key', { key: k, value: o[k] }); });
}
function markUsed(id) { const f = rows('Payments').find(r => r.id === id); if (f) { f.used = 'TRUE'; put('Payments', f._r, f); } }
function getAll() {
  const paid = {}, set = {};
  rows('Paid').forEach(r => { if (r.key) paid[r.key] = { bill: r.bill, date: r.date, at: r.at, amt: num(r.amt), via: r.via }; });
  rows('Settings').forEach(r => { if (r.key) set[r.key] = /^(income|payday|remind)$/.test(r.key) ? num(r.value) : r.value; });
  return { ok: true, paid: paid, settings: set,
    bills: rows('Bills').filter(r => r.id && okDate(r.start)).map(r => ({ id: r.id, name: r.name, amt: num(r.amt), freq: r.freq, start: r.start, acct: r.acct, who: r.who === 'Partner' ? 'Partner' : 'Me', note: r.note, chk: yes(r.chk), dd: yes(r.dd), url: r.url })),
    mail: rows('FromEmail').filter(r => okDate(r.date) && r.name).map(r => ({ date: r.date, bill: r.bill, name: r.name, amt: num(r.amt), auto: yes(r.auto) })),
    payments: rows('Payments').filter(r => okDate(r.date) && r.bill && !yes(r.used)).map(r => ({ id: r.id, date: r.date, bill: r.bill, amt: num(r.amt), result: r.result })) };
}
