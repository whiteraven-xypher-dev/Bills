/* The bills book: every screen reads and changes bills through window.Bills.
   Everything is saved on this phone as newtab.book. Names and payment pages come from the set-up file, never from this code. */
{
const KEY = 'newtab.book', DAYS_KEY = 'newtab.book.days', APP = '';
const PEOPLE = (() => {try {return JSON.parse(localStorage.getItem('dash.you')) || {}} catch {return {}}})(), ME = String(PEOPLE.me || 'Me'), HER = String(PEOPLE.partner || 'Partner');
const FREQ = {w:'Weekly', f:'Fortnightly', m:'Monthly', q:'Quarterly', y:'Yearly', o:'One-off'};
const PER_WK = {w:1, f:.5, m:12/52, q:4/52, y:1/52, o:0}, ACCTS = ['Primary','Cars','Bills','Home',HER];
const WEEK = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
const esc = s => String(s ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
const today = () => new Date().toLocaleDateString('sv-SE', {timeZone:'Australia/Brisbane'});
const at = s => {const [y,m,d] = s.split('-').map(Number); return new Date(y, m-1, d, 12)};
const iso = d => d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0');
const add = (s, n) => {const d = at(s); d.setDate(d.getDate()+n); return iso(d)};
const gap = (a, b) => Math.round((at(b) - at(a)) / 864e5);
const isDate = s => typeof s === 'string' && /^\d{4}-\d\d-\d\d$/.test(s) && !isNaN(at(s)) && iso(at(s)) === s;
const nice = s => at(s).toLocaleDateString('en-AU', {weekday:'short', day:'numeric', month:'short'});
const cash = n => (+n || 0).toLocaleString('en-AU', {style:'currency', currency:'AUD'});
const cents = n => Math.round((parseFloat(n) || 0) * 100) / 100;
const total = a => a.reduce((t, e) => t + Math.round(e.amt * 100), 0) / 100;
const okUrl = u => {try {const x = new URL(String(u || '').trim()); return /^https?:$/.test(x.protocol) ? x.href.slice(0, 300) : ''} catch {return ''}};
const read = (k, d) => {try {return JSON.parse(localStorage.getItem(k)) ?? d} catch {return d}};
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/* ---- one bill, cleaned up ---- */
const okBill = b => !!(b && typeof b.id === 'string' && b.id && b.name && FREQ[b.freq] && isDate(b.start));
const tidy = b => ({id:b.id, name:String(b.name).trim().slice(0,40), amt:cents(b.amt), freq:b.freq, start:b.start, acct:ACCTS.includes(b.acct) ? b.acct : 'Primary',
  who:b.who === HER ? HER : ME, note:String(b.note || '').trim().slice(0,80), dd:!!b.dd, url:okUrl(b.url), chk:!!b.chk});
const tidyPaid = p => Object.fromEntries(Object.entries(p || {}).filter(([k, v]) => v && isDate(v.date)).map(([k, v]) => [k, {bill:String(v.bill || ''), date:v.date, at:String(v.at || ''), amt:cents(v.amt), via:String(v.via || '')}]));
const tidySet = s => ({income:cents(s?.income), payday:+s?.payday >= 0 && +s?.payday < 7 ? +s.payday : 2, remind:[0,1,2,3].includes(+s?.remind) ? +s.remind : 2});
const tidyChanges = c => Object.fromEntries(Object.entries(c || {}).filter(([, v]) => v && typeof v === 'object').map(([k, v]) => [k, {...(v.amt != null ? {amt:cents(v.amt)} : {}), ...(isDate(v.date) ? {date:v.date} : {}), ...(v.skip ? {skip:true} : {}), ...(v.failed ? {failed:true} : {})}]));

/* ---- the book ---- */
/* bills, paid (ticks by billId_date), changes (one payment only, by the same key), mail (bills found in email), base (what the feed said last time) */
function getBook(){
  const b = read(KEY, null);
  if(b && Array.isArray(b.bills)) return b;
  return {v:1, bills:read('newtab.bills', []).filter(okBill).map(tidy), paid:tidyPaid(read('newtab.paid', {})), changes:{}, settings:tidySet(read('newtab.settings', {})), mail:[], failed:[], base:null, stamp:'', saved:'', backup:''};
}
let undoText = null, watchers = [], broken = false;
function put(book, quiet){
  try{
    const old = localStorage.getItem(KEY), day = today(), days = read(DAYS_KEY, {});
    /* the first change of each day keeps a copy of how things stood, for the last 7 such days */
    if(old && !days[day]){days[day] = old; for(const k of Object.keys(days).sort().slice(0, -7)) delete days[k]; localStorage.setItem(DAYS_KEY, JSON.stringify(days))}
    localStorage.setItem(KEY, JSON.stringify(book)); broken = false;
  }catch{broken = true; toast('Not saved. This phone is blocking storage for the app.')}
  cache = null; if(!quiet) tell();
}
const tell = () => watchers.forEach(f => f());
function change(fn, text){
  const book = getBook(), before = JSON.stringify(book);
  fn(book); book.saved = new Date().toISOString(); put(book);
  if(text && !broken){undoText = before; toast(text, true)}
}
function undo(){if(undoText){const b = JSON.parse(undoText); undoText = null; put(b); toast('Undone')}}

/* ---- merge the feed: take what changed there since last time, keep what was changed here ---- */
function absorb(){
  const D = window.BILLS_DATA; if(!D || !Array.isArray(D.bills)) return false;
  const book = getBook(); if(book.stamp === String(D.stamp) && book.base) return false;
  const inBills = D.bills.filter(okBill).map(tidy), inPaid = tidyPaid(D.paid), inSet = tidySet(D.settings || {});
  if(!book.base){
    /* first time: the Bills app has the most complete copy */
    if(inBills.length) book.bills = inBills;
    book.paid = {...book.paid, ...inPaid}; if(D.settings) book.settings = inSet;
  }else{
    const was = book.base.bills || {}, here = new Map(book.bills.map(b => [b.id, b]));
    for(const f of inBills){
      const o = was[f.id], l = here.get(f.id);
      if(!o){if(!l) here.set(f.id, f); continue}
      if(!l || same(o, f)) continue;
      const n = {...l}; for(const k of Object.keys(f)) if(!same(f[k], o[k]) && same(l[k], o[k])) n[k] = f[k];
      here.set(f.id, n);
    }
    if(inBills.length) for(const id of Object.keys(was)) if(!inBills.some(f => f.id === id) && here.has(id) && same(here.get(id), was[id])) here.delete(id);
    book.bills = [...here.values()];
    const wp = book.base.paid || {};
    for(const k of Object.keys(inPaid)) if(!wp[k] && !book.paid[k]) book.paid[k] = inPaid[k];
    for(const k of Object.keys(wp)) if(!inPaid[k] && book.paid[k] && same(book.paid[k], wp[k])) delete book.paid[k];
    if(D.settings) for(const k of Object.keys(inSet)) if(!same(inSet[k], book.base.settings?.[k]) && same(book.settings[k], book.base.settings?.[k])) book.settings[k] = inSet[k];
  }
  const ev = Array.isArray(D.events) ? D.events.filter(e => e && isDate(e.date)) : null;
  if(ev){
    const m = ev.filter(e => e.cal).map(e => ({id:String(e.id), name:String(e.name).slice(0,60), amt:cents(e.amt), date:e.date, auto:!!e.auto, mail:String(e.mail || ''), who:e.who === HER ? HER : ME, acct:ACCTS.includes(e.acct) ? e.acct : 'Bills', paid:!!e.paid && !inPaid[e.key] && !e.auto}));
    if(m.length) book.mail = m;
    book.failed = ev.filter(e => e.failed).map(e => String(e.key));
  }
  book.base = {bills:Object.fromEntries(inBills.map(b => [b.id, b])), paid:inPaid, settings:inSet};
  book.stamp = String(D.stamp); put(book, true); return true;
}

/* ---- bills as dated payments ---- */
const NEAR = {w:3, f:6, m:14, q:40, y:170, o:400};
function dates(b, from, to){
  const out = [], step = {w:7, f:14}[b.freq], mon = {m:1, q:3, y:12}[b.freq], s = at(b.start);
  if(!step && !mon) return b.start >= from && b.start <= to ? [b.start] : out;
  for(let i = step ? Math.max(0, Math.ceil(gap(b.start, from) / step)) : 0; i < 5000; i++){
    let d;
    if(step) d = add(b.start, i * step);
    else{const m = s.getMonth() + i * mon, y = s.getFullYear(); d = iso(new Date(y, m, Math.min(s.getDate(), new Date(y, m+1, 0).getDate()), 12))}
    if(d > to) break;
    if(d >= from) out.push(d);
  }
  return out;
}
let cache = null;
function events(){
  const raw = localStorage.getItem(KEY), t = today();
  if(cache && cache.raw === raw && cache.t === t) return cache.list;
  const book = getBook(), from = add(t, -365), to = add(t, 370), list = [], seen = new Set(), bad = new Set(book.failed || []);
  const mail = (book.mail || []).map(m => ({...m, key:m.id + '_' + m.date, near:[]}));
  const push = (b, key, date, x = {}) => {
    const ch = {...(book.changes[key] || {}), ...(x.change || {})}; if(ch.skip) return;
    const tick = book.paid[key] || x.tick || null, d = ch.date || date, auto = x.auto ?? !!b.dd;
    const failed = !tick && (!!ch.failed || (auto && bad.has(key))), assumed = !tick && auto && !failed && d < t;
    seen.add(key);
    list.push({key, id:b.id, name:b.name, amt:tick && tick.amt ? tick.amt : ch.amt ?? x.amt ?? b.amt, date:d, n:gap(t, d), freq:b.freq || 'o', acct:b.acct || 'Bills', who:b.who === HER ? HER : ME, note:b.note || '', url:b.url || '', chk:!!b.chk && !x.cal,
      mail:x.mail || '', cal:!!x.cal, auto, failed, assumed, paid:!!tick || !!x.paid, tick, changed:!!(ch.amt != null || ch.date), known:book.bills.some(z => z.id === b.id)});
  };
  for(const b of book.bills){
    const mine = mail.filter(m => m.id === b.id);
    for(const d of dates(b, from, to)){
      /* an emailed bill replaces the expected one near the same date, and keeps its tick */
      const m = mine.find(m => Math.abs(gap(d, m.date)) <= NEAR[b.freq]);
      if(m){m.near.push(b.id + '_' + d); continue}
      push(b, b.id + '_' + d, d);
    }
  }
  for(const m of mail){
    const b = book.bills.find(x => x.id === m.id);
    if(!b && book.base?.bills?.[m.id]) continue; /* its bill was deleted here */
    const old = m.near.find(k => k !== m.key && (book.paid[k] || book.changes[k])), keep = old && book.changes[old];
    m.near.forEach(k => seen.add(k));
    push(b || {id:m.id, name:m.name, freq:'o', acct:m.acct, who:m.who, note:'From your email'}, m.key, m.date, {amt:m.amt, auto:m.auto || !!b?.dd, mail:m.mail, cal:true, paid:m.paid, tick:old && book.paid[old], change:keep && !book.changes[m.key] ? keep : null});
  }
  /* payments ticked off before a bill was changed or deleted stay in the history */
  for(const [key, p] of Object.entries(book.paid)){
    if(seen.has(key)) continue;
    const b = book.bills.find(x => x.id === p.bill) || book.base?.bills?.[p.bill] || {name:p.name || p.bill.replace(/^mail-/, '').replace(/-/g, ' ') || 'Bill'};
    list.push({key, id:p.bill, name:b.name, amt:p.amt || b.amt || 0, date:p.date, n:gap(t, p.date), freq:b.freq || 'o', acct:b.acct || 'Bills', who:b.who === HER ? HER : ME, note:'', url:'', mail:'', auto:false, failed:false, assumed:false, paid:true, tick:p, gone:true, known:false});
  }
  list.sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : b.amt - a.amt);
  cache = {raw, t, list}; return list;
}
const isLate = e => !e.paid && !e.assumed && (e.failed || e.n < 0);
const isOpen = e => !e.paid && !e.assumed;
const find = key => events().find(e => e.key === key);
function pay(){
  const s = getBook().settings; let next = today(); do next = add(next, 1); while(at(next).getDay() !== s.payday);
  return {pay:s.income, next, payday:s.payday, remind:s.remind};
}

/* ---- changing things ---- */
function tick(key){
  const e = find(key); if(!e) return;
  if(e.tick) change(b => {for(const [k, p] of Object.entries(b.paid)) if(k === key || p === e.tick || (p.bill === e.id && p.at === e.tick.at && p.date === e.tick.date)) delete b.paid[k]}, e.name + ' marked not paid');
  else change(b => {b.paid[key] = {bill:e.id, date:e.date, at:new Date().toISOString(), amt:e.amt, via:'', name:e.name}; if(b.changes[key]) delete b.changes[key].failed}, e.name + ' marked paid');
}
const setChange = (key, c, text) => change(b => {b.changes[key] = {...b.changes[key], ...c}}, text);
const newId = () => 'b' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
function saveBill(n){
  if(!okBill(n)) return false;
  const c = tidy(n); change(b => {const i = b.bills.findIndex(x => x.id === c.id); if(i < 0) b.bills.push(c); else b.bills[i] = c}, c.name + (getBook().bills.some(b => b.id === c.id) ? ' updated' : ' added')); return true;
}
const delBill = id => {const n = getBook().bills.find(b => b.id === id)?.name || 'Bill'; change(b => {b.bills = b.bills.filter(x => x.id !== id)}, n + ' deleted')};

/* ---- where to pay ---- */
const PAY = (() => {try {return JSON.parse(localStorage.getItem('dash.pay')).map(([r, u, n]) => [new RegExp(r, 'i'), u, n])} catch {return []}})();
function payLink(e){
  const p = PAY.find(x => x[0].test(e.name)), u = okUrl(e.url) || (p ? p[1] : ''); if(!u) return null;
  const x = new URL(u), host = x.hostname.replace(/^www\./, '');
  if(host === 'bpoint.com.au' && e.cal) x.searchParams.set('Amount', e.amt.toFixed(2));
  return {u:x.href, n:p && p[2] || host};
}
const mailUrl = e => /^[\w=-]{40,400}$/.test(e.mail || '') ? 'https://outlook.live.com/owa/?ItemID=' + encodeURIComponent(e.mail.replace(/-/g,'/').replace(/_/g,'+')) + '&exvsurl=1&viewmodel=ReadMessageItem' : '';

/* ---- reading a pasted bill or email ---- */
const RULES = PAY.map(p => p[0]);
const MON = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ');
function readText(text){
  const s = String(text).replace(/\r/g, '').replace(/[ \t\u00a0]+/g, ' '), t = today();
  /* amounts: one that follows a "please pay" style label wins over the rest */
  const sums = [...s.matchAll(/\$ ?(\d[\d,]*(?:\.\d{2})?)(?!\d)/g)].map(m => ({v:cents(m[1].replace(/,/g, '')), before:s.slice(Math.max(0, m.index - 60), m.index).toLowerCase()})).filter(x => x.v > 0);
  const rank = x => /(total (amount )?(due|payable)|amount (due|payable|owing|to pay)|balance due|please pay|pay this amount|new charges|will be (debited|charged))[^$]*$/.test(x.before) ? 3 : /(total|due|payment of|premium|instalment)[^$]*$/.test(x.before) ? 2 : /(credit|discount|save|previous|last bill|received|gst)[^$]*$/.test(x.before) ? 0 : 1;
  const amt = sums.map(x => ({...x, r:rank(x)})).sort((a, b) => b.r - a.r || b.v - a.v)[0]?.v || 0;
  const found = [], put = (y, m, d, i) => {
    if(y != null && y < 100) y += 2000;
    if(y == null){y = +t.slice(0, 4); const x = iso(new Date(y, m-1, d, 12)); if(gap(x, t) > 60) y++}
    const x = y + '-' + String(m).padStart(2,'0') + '-' + String(d).padStart(2,'0');
    if(isDate(x)) found.push({x, before:s.slice(Math.max(0, i - 50), i).toLowerCase()})};
  for(const m of s.matchAll(/\b(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4}|\d{2})\b/g)) put(+m[3], +m[2], +m[1], m.index);
  for(const m of s.matchAll(/\b(\d{4})-(\d\d)-(\d\d)\b/g)) put(+m[1], +m[2], +m[3], m.index);
  for(const m of s.matchAll(/\b(\d{1,2})(?:st|nd|rd|th)?(?: of)? (jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?,?(?: (20\d\d))?/gi)) put(m[3] ? +m[3] : null, MON.indexOf(m[2].toLowerCase()) + 1, +m[1], m.index);
  const dr = x => /(due|pay by|payable by|payment date|before|debited|direct debit)[^$]*$/.test(x.before) ? 2 : /(issue|issued|statement|invoice date|bill date|period|from|sent|received)[^$]*$/.test(x.before) ? 0 : 1;
  const date = found.map(x => ({...x, r:dr(x) + (x.x >= t ? .5 : 0)})).sort((a, b) => b.r - a.r || (a.x < b.x ? -1 : 1))[0]?.x || '';
  const bills = getBook().bills, low = s.toLowerCase(), rule = RULES.filter(r => r.test(s)).map(r => bills.find(b => r.test(b.name))).find(Boolean);
  const hit = bills.find(b => b.name.length > 3 && low.includes(b.name.toLowerCase())) || rule;
  const subject = (s.match(/^subject: ?(.+)$/im)?.[1] || s.split('\n').map(l => l.trim()).find(l => l.length > 2 && !/^(from|to|date|sent|hi|hello|dear)\b/i.test(l)) || '').slice(0, 40);
  return {amt, date, bill:hit?.id || '', name:subject, auto:/direct debit|automatically|will be (debited|charged)|auto ?pay/i.test(s) && !/set up (a )?direct debit/i.test(s)};
}

/* ---- pop-ups ---- */
const css = document.createElement('style');
css.textContent = `
.bk{--g:var(--mint,#62eeab);width:min(500px,94vw);max-width:none;margin:auto;padding:24px;border:1px solid var(--line,#ffffff24);border-radius:20px;background:var(--panel,#0d1613);color:#eef5f0;font:400 16px/1.45 'Inter Tight','Segoe UI',Arial,sans-serif;max-height:88vh;overflow:auto;scrollbar-width:thin}
.bk-in{--g:var(--mint,#62eeab)}
.bk::backdrop{background:#000b;backdrop-filter:blur(6px)}
.bk *{box-sizing:border-box;letter-spacing:0}
.bk h2{font:600 23px/1.2 'Inter Tight','Segoe UI',Arial,sans-serif;margin:2px 0 0;overflow-wrap:anywhere}
.bk p{margin:10px 0 0;color:#b4c6bc;font-size:15px;line-height:1.45}
.bk .k{font-size:14px;color:#a5b8ae}
.bk .big{font-size:42px;font-weight:600;line-height:1.1;margin:12px 0 10px;font-variant-numeric:tabular-nums}
:is(.bk,.bk-in) .ln{display:flex;justify-content:space-between;gap:20px;padding:9px 0;border-top:1px solid #ffffff14;font-size:15px}
:is(.bk,.bk-in) .ln>span:first-child{color:#a5b8ae}:is(.bk,.bk-in) .ln>span:last-child{text-align:right;overflow-wrap:anywhere;font-variant-numeric:tabular-nums}
:is(.bk,.bk-in) .gd{color:var(--g)}:is(.bk,.bk-in) .rd{color:#ff9a8c}:is(.bk,.bk-in) .am{color:#ffd08a}
.bk .acts{display:grid;gap:9px;margin-top:16px}.bk .two{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.bk .b{display:flex;width:100%;align-items:center;justify-content:center;min-height:46px;padding:11px 14px;border-radius:11px;border:1px solid #ffffff29;background:#ffffff0a;color:#eef5f0;font:600 15px/1.2 'Inter Tight','Segoe UI',Arial,sans-serif;text-align:center;text-decoration:none;cursor:pointer}
.bk .b:hover{background:#ffffff1a;color:#eef5f0;text-decoration:none}
.bk .b.pri{background:var(--g);border-color:var(--g);color:#04150e}.bk .b.pri:hover{filter:brightness(1.12);color:#04150e}
.bk .b.del{color:#ff9a8c}
.bk .it{display:grid;grid-template-columns:1fr auto;gap:0 14px;width:100%;padding:11px 8px;border:0;border-top:1px solid #ffffff14;border-radius:0;background:none;color:inherit;font:inherit;text-align:left;cursor:pointer}
.bk .it:hover{background:#ffffff0f;color:inherit}.bk .it b{font-weight:600}.bk .it small{font-size:14px;color:#a5b8ae;margin:0}.bk .it small:last-child,.bk .it b+b{text-align:right}.bk .it .rd{color:#ff9a8c}.bk .it .gd{color:var(--g)}
.bk form{display:grid;gap:13px;margin:16px 0 0}
.bk label{display:grid;gap:5px;font-size:14px;color:#a5b8ae;margin:0}
.bk input,.bk select,.bk textarea{width:100%;min-height:46px;padding:10px 12px;border:1px solid #ffffff29;border-radius:10px;background-color:#ffffff0d;color:#fff;font:400 16px/1.4 'Inter Tight','Segoe UI',Arial,sans-serif;color-scheme:dark}
.bk select option{background:#0d1613;color:#fff}.bk textarea{min-height:170px;resize:vertical}
:is(.bk,.bk-in) .bk-bar{height:8px;border-radius:5px;background:#ffffff14;overflow:hidden;margin:4px 0 10px}:is(.bk,.bk-in) .bk-bar i{display:block;height:100%;background:var(--g)}
.bk .err{color:#ff9a8c;font-size:15px;margin:0}.bk .err:empty{display:none}
.bk :focus-visible{outline:2px solid var(--g);outline-offset:2px}
.bk-toast{position:fixed;inset:auto auto 26px 50%;transform:translateX(-50%);margin:0;z-index:99;display:flex;align-items:center;gap:16px;padding:13px 18px;border:1px solid #ffffff33;border-radius:12px;background:#15211c;color:#eef5f0;font:500 15px/1.3 'Inter Tight','Segoe UI',Arial,sans-serif;box-shadow:0 10px 40px #000a}
.bk-toast:not(:popover-open){display:none}
.bk-toast button{border:0;background:none;padding:4px 2px;color:var(--mint,#62eeab);font:600 15px/1 'Inter Tight','Segoe UI',Arial,sans-serif;cursor:pointer}`;
document.head.append(css);
const box = document.createElement('dialog'); box.className = 'bk';
const note = document.createElement('div'); note.className = 'bk-toast'; note.setAttribute('popover', 'manual'); note.setAttribute('role', 'status');
document.body.append(box, note);
let noteT = 0;
function toast(text, canUndo){
  note.replaceChildren(document.createTextNode(text));
  if(canUndo){const b = document.createElement('button'); b.type = 'button'; b.textContent = 'Undo'; b.onclick = () => {if(box.open) box.close(); undo()}; note.append(b)}
  if(note.matches(':popover-open')) note.hidePopover(); note.showPopover();
  clearTimeout(noteT); noteT = setTimeout(() => {if(note.matches(':popover-open')) note.hidePopover()}, canUndo ? 9000 : 4500);
}
let acts = {};
function show(html, on = {}){acts = {close:() => box.close(), ...on}; box.innerHTML = html; if(!box.open) box.showModal(); box.scrollTop = 0}
box.addEventListener('click', e => {if(e.target === box) return box.close(); const b = e.target.closest('[data-do]'); if(b) acts[b.dataset.do]?.(b)});
const ln = (k, v, c = '') => v === '' || v == null ? '' : `<div class="ln"><span>${k}</span><span class="${c}">${v}</span></div>`;
const b = (act, text, c = '') => `<button type="button" class="b ${c}" data-do="${act}">${text}</button>`;
const a = (url, text, c = '') => `<a class="b ${c}" target="_blank" rel="noopener noreferrer" href="${esc(url)}">${text}</a>`;
const opts = (o, v) => Object.entries(o).map(([k, t]) => `<option value="${esc(k)}"${k === String(v) ? ' selected' : ''}>${esc(t)}</option>`).join('');
const when = e => e.paid ? 'Paid' : e.failed ? 'Payment failed' : e.assumed ? 'Automatic' : e.n < 0 ? -e.n + (e.n === -1 ? ' day late' : ' days late') : e.n === 0 ? 'Today' : e.n === 1 ? 'Tomorrow' : 'In ' + e.n + ' days';
const row = e => `<button type="button" class="it" data-do="open" data-key="${esc(e.key)}"><b>${esc(e.name)}</b><b>${cash(e.amt)}</b><small>${nice(e.date)}${e.auto ? ' · Auto' : ''}${e.who === HER ? ' · ' + esc(HER) : ''}</small><small class="${e.paid || e.assumed ? 'gd' : isLate(e) ? 'rd' : ''}">${when(e)}</small></button>`;

function openBill(key, back){
  const e = find(key); if(!e) return;
  const next = events().find(x => x.id === e.id && x.date > e.date), l = payLink(e), m = mailUrl(e), when2 = e.tick?.at ? new Date(e.tick.at) : null;
  const st = e.paid ? 'Paid' + (when2 && !isNaN(when2) ? ' ' + when2.toLocaleDateString('en-AU', {day:'numeric', month:'short'}) : '') + (e.tick?.via ? ', from receipt' : '') : e.assumed ? 'Automatic, not confirmed' : e.failed ? 'Payment failed' : e.n < 0 ? 'Not paid, ' + when(e) : e.auto ? 'Automatic payment' : 'Not paid';
  show(`<div class="k">${[FREQ[e.freq], 'from ' + esc(e.acct), e.who === HER ? esc(HER) + ' pays' : ''].filter(Boolean).join(', ')}</div><h2>${esc(e.name)}</h2><div class="big ${e.paid || e.assumed ? 'gd' : isLate(e) ? 'rd' : ''}">${cash(e.amt)}</div>
  ${ln('Due', nice(e.date))}${ln('Status', st, e.paid ? 'gd' : isLate(e) ? 'rd' : '')}${ln('After that', next ? nice(next.date) + ', ' + cash(next.amt) : '')}${ln('Note', esc(e.note))}
  ${e.changed ? '<p>This payment was changed by hand.</p>' : ''}${e.chk ? '<p>The date and amount are a guess. Edit the bill to set the real ones.</p>' : ''}
  <div class="acts">${m ? a(m, 'Open the bill email', '') : ''}${!e.paid && l ? a(l.u, e.auto && !e.failed ? 'View ' + esc(l.n) + ' account' : 'Pay at ' + esc(l.n), e.auto && !e.failed ? '' : 'pri') : ''}
  ${b('tick', e.paid ? 'Mark as not paid' : 'Mark as paid', !e.paid && !(l && !e.auto) ? 'pri' : '')}
  ${e.gone ? '' : `<div class="two">${b('one', 'Change this one')}${e.known ? b('edit', 'Edit bill') : b('skip', 'Remove', 'del')}</div>`}
  ${e.assumed ? b('fail', 'It didn’t go through') : ''}${b('back', back ? 'Back' : 'Close')}</div>`,
  {tick:() => {box.close(); tick(key)}, one:() => openOne(key, back), edit:() => openEdit(e.id), skip:() => {setChange(key, {skip:true}, e.name + ' removed'); box.close()}, fail:() => {box.close(); setChange(key, {failed:true}, e.name + ' marked as failed')}, back:() => back ? openDay(back) : box.close()});
}
/* one payment only: a different amount or date, or not needed */
function openOne(key, back){
  const e = find(key); if(!e) return;
  show(`<div class="k">Just this payment</div><h2>${esc(e.name)}, ${nice(e.date)}</h2><form><div class="two"><label>Amount ($)<input name="amt" type="number" step="0.01" min="0" required value="${e.amt}"></label><label>Due date<input name="date" type="date" required value="${e.date}"></label></div><button class="b pri">Save this payment</button></form>
  <div class="acts">${b('skip', 'Not needed this time', 'del')}${b('back', 'Back')}</div>`,
  {skip:() => {setChange(key, {skip:true}, e.name + ' skipped on ' + nice(e.date)); box.close()}, back:() => openBill(key, back)});
  box.querySelector('form').onsubmit = v => {v.preventDefault(); const f = new FormData(v.target), amt = cents(f.get('amt')), date = f.get('date'); if(!isDate(date)) return;
    change(k => {k.changes[key] = {...k.changes[key], amt, date}; if(k.paid[key]) k.paid[key].amt = amt}, e.name + ' changed for this payment'); box.close()};
}
function openDay(date){
  const list = events().filter(e => e.date === date), d = at(date);
  show(`<div class="k">${WEEK[d.getDay()]}</div><h2>${d.toLocaleDateString('en-AU', {day:'numeric', month:'long', year:'numeric'})}</h2><div style="margin-top:14px">${list.map(row).join('') || '<p>No bills this day.</p>'}</div><div class="acts">${b('add', 'Add a bill on this day', 'pri')}${b('close', 'Close')}</div>`,
  {open:x => openBill(x.dataset.key, date), add:() => openEdit(null, date)});
}
function openLate(){
  const late = events().filter(e => isLate(e) && e.n >= -365), soon = events().filter(e => isOpen(e) && e.n >= 0 && e.n < 7 && !isLate(e));
  show(`<h2>Needs attention</h2>${late.length ? `<p class="rd">${late.length} not paid, ${cash(total(late))}</p>${late.map(row).join('')}` : ''}<p>Next 7 days${soon.length ? ', ' + cash(total(soon)) : ''}</p>${soon.map(row).join('') || '<p>Nothing due.</p>'}<div class="acts">${b('close', 'Close')}</div>`, {open:x => openBill(x.dataset.key)});
}
function openEdit(id, date, pre = {}){
  const bill = id ? getBook().bills.find(x => x.id === id) : null; if(id && !bill) return;
  const v = bill || {name:'', amt:'', freq:'m', start:date || today(), acct:'Primary', who:ME, note:'', dd:false, url:'', ...pre};
  const next = bill ? dates(bill, today(), add(today(), 800))[0] || bill.start : v.start;
  show(`<div class="k">${bill ? 'Edit bill' : 'New bill'}</div><h2>${bill ? esc(bill.name) : 'Add a bill'}</h2><form>
  <label>Name<input name="name" required maxlength="40" pattern=".*\\S.*" value="${esc(v.name)}"></label>
  <div class="two"><label>Amount ($)<input name="amt" type="number" step="0.01" min="0" required value="${esc(v.amt)}"></label><label>How often<select name="freq">${opts(FREQ, v.freq)}</select></label></div>
  <div class="two"><label>Next due date<input name="start" type="date" required value="${esc(next)}"></label><label>How it’s paid<select name="dd">${opts({n:'I pay it myself', y:'Automatically'}, v.dd ? 'y' : 'n')}</select></label></div>
  <div class="two"><label>Paid from<select name="acct">${opts(Object.fromEntries(ACCTS.map(x => [x, x])), v.acct)}</select></label><label>Who pays<select name="who">${opts({[ME]:ME, [HER]:HER}, v.who)}</select></label></div>
  <label>Payment page (optional)<input name="url" type="url" maxlength="300" placeholder="https://" value="${esc(v.url)}"></label>
  <label>Note (optional)<input name="note" maxlength="80" value="${esc(v.note)}"></label>
  <button class="b pri">Save bill</button></form><div class="acts ${bill ? 'two' : ''}">${bill ? b('del', 'Delete bill', 'del') : ''}${b('close', 'Cancel')}</div>`,
  {del:x => {if(!x.dataset.sure){x.dataset.sure = 1; x.textContent = 'Press again to delete'; return} delBill(id); box.close()}});
  box.querySelector('form').onsubmit = ev => {ev.preventDefault(); const f = Object.fromEntries(new FormData(ev.target));
    /* the first date only moves when the date or how often changes, so earlier payments stay put */
    const start = bill && f.start === next && f.freq === bill.freq ? bill.start : f.start;
    const moved = bill && (f.start !== next || f.freq !== bill.freq || cents(f.amt) !== bill.amt);
    if(saveBill({...v, ...f, id:bill ? bill.id : newId(), start, dd:f.dd === 'y', chk:bill && !moved ? bill.chk : false})) box.close()};
}
function openPaste(){
  show(`<h2>Paste in a bill</h2><p>Copy the text of a bill or its email and paste it here. Nothing leaves this page.</p><form><textarea name="t" required aria-label="Bill text"></textarea><button class="b pri">Read it</button></form><div class="acts">${b('close', 'Cancel')}</div>`);
  box.querySelector('form').onsubmit = e => {e.preventDefault(); checkPaste(readText(new FormData(e.target).get('t')))};
}
function checkPaste(r){
  const names = Object.fromEntries(getBook().bills.map(x => [x.id, x.name]).sort((x, y) => x[1].localeCompare(y[1])));
  show(`<h2>Check this bill</h2><p>${r.amt && r.date ? 'Compare these with the bill before you save.' : 'Couldn’t find the ' + [r.amt ? '' : 'amount', r.date ? '' : 'due date'].filter(Boolean).join(' or ') + '. Fill it in below.'}</p><form>
  <label>Which bill is it?<select name="bill">${opts({'':'A new bill', ...names}, r.bill)}</select></label><label data-new>Name<input name="name" maxlength="40" value="${esc(r.name)}"></label>
  <div class="two"><label>Amount ($)<input name="amt" type="number" step="0.01" min="0.01" required value="${r.amt || ''}"></label><label>Due date<input name="date" type="date" required value="${r.date}"></label></div><div class="err"></div>
  <button class="b pri">Save</button></form><div class="acts">${b('again', 'Paste something else')}${b('close', 'Cancel')}</div>`, {again:openPaste});
  const f = box.querySelector('form'), flip = () => {box.querySelector('[data-new]').hidden = !!f.elements.bill.value; box.querySelector('[data-new]').style.display = f.elements.bill.value ? 'none' : ''}; flip(); f.elements.bill.onchange = flip;
  f.onsubmit = e => {e.preventDefault();
    const id = f.elements.bill.value, amt = cents(f.elements.amt.value), date = f.elements.date.value, name = f.elements.name.value.trim();
    if(!id){if(!name){box.querySelector('.err').textContent = 'Give the bill a name.'; return} box.close(); saveBill({id:newId(), name, amt, freq:'o', start:date, acct:'Bills', who:ME, dd:r.auto}); return}
    /* a known bill: set the amount and date of the payment closest to that due date */
    const bill = getBook().bills.find(x => x.id === id), near = events().filter(x => x.id === id && !x.gone && Math.abs(gap(x.date, date)) <= Math.max(NEAR[bill.freq], 3)).sort((x, y) => x.paid - y.paid || Math.abs(gap(x.date, date)) - Math.abs(gap(y.date, date)))[0];
    if(near?.paid){box.querySelector('.err').textContent = 'The payment due ' + nice(near.date) + ' is already marked paid.'; return}
    box.close();
    if(near) setChange(near.key, {amt, date}, bill.name + ' set to ' + cash(amt) + ', ' + nice(date));
    else saveBill({...bill, id:newId(), freq:'o', start:date, amt, note:'', chk:false});
  };
}

/* ---- pay, savings and totals ---- */
function figures(){
  const book = getBook(), p = pay(), t = today(), ev = events(), acc = Object.fromEntries(ACCTS.map(x => [x, 0]));
  for(const x of book.bills) acc[x.acct] += x.amt * PER_WK[x.freq];
  const mine = book.bills.filter(x => x.who !== HER).reduce((s, x) => s + x.amt * PER_WK[x.freq], 0), mo = t.slice(0, 7), month = ev.filter(e => e.date.startsWith(mo));
  return {acc, mine, all:Object.values(acc).reduce((s, v) => s + v, 0), pay:p.pay, next:p.next, before:ev.filter(e => isOpen(e) && e.who !== HER && e.date >= t && e.date < p.next), late:ev.filter(e => isLate(e)), month, monthPaid:month.filter(e => !isOpen(e))};
}
function summaryHTML(){
  const f = figures(), left = f.pay - f.mine;
  return ln('Due before payday, ' + nice(f.next), cash(total(f.before))) + ln('Bills this month', cash(total(f.month))) + ln('Paid this month', cash(total(f.monthPaid)), 'gd') + (f.late.length ? ln('Overdue', cash(total(f.late)), 'rd') : '') +
    ln('Your bills, averaged per week', cash(f.mine)) + (f.pay ? ln('Left from ' + cash(f.pay) + ' weekly pay', cash(left), left < 0 ? 'rd' : 'gd') : '') +
    `<p style="margin:18px 0 8px">Set aside each week, by account</p>` + ACCTS.filter(x => f.acc[x]).map(x => `<div class="ln" style="border:0;padding:3px 0"><span>${x}</span><span>${cash(f.acc[x])}</span></div><div class="bk-bar"><i style="width:${f.all ? f.acc[x] / f.all * 100 : 0}%"></i></div>`).join('');
}
function openSummary(){show(`<h2>Pay and savings</h2><div style="margin-top:14px">${summaryHTML()}</div><div class="acts">${b('pay', 'Change my pay')}${b('close', 'Close')}</div>`, {pay:openPay})}
function openPay(){
  const p = pay();
  show(`<h2>Your pay</h2><form><label>Take-home pay each week ($)<input name="income" type="number" min="0" step="0.01" required value="${p.pay || ''}"></label><label>Payday<select name="payday">${opts(Object.fromEntries(WEEK.map((d, i) => [i, d])), p.payday)}</select></label><button class="b pri">Save</button></form><div class="acts">${b('close', 'Cancel')}</div>`);
  box.querySelector('form').onsubmit = e => {e.preventDefault(); const f = new FormData(e.target); change(k => {k.settings.income = cents(f.get('income')); k.settings.payday = +f.get('payday')}, 'Pay saved'); box.close()};
}

/* ---- backup, restore and phone reminders ---- */
async function download(name, body, type){
  /* the share sheet is the dependable way to save a file from a Home Screen app */
  const file = new File([body], name, {type});
  if(navigator.canShare && navigator.canShare({files:[file]})){try{await navigator.share({files:[file]}); return true}catch(e){if(e.name === 'AbortError') return false}}
  const l = document.createElement('a'); l.href = URL.createObjectURL(file); l.download = name; l.click(); setTimeout(() => URL.revokeObjectURL(l.href), 4000); return true}
const extras = () => Object.fromEntries(['you','home','drives','pay'].map(k => [k, read('dash.' + k, null)]).concat([['links', read('newtab.links', null)]]).filter(x => x[1]));
async function backup(){
  const k = getBook();
  if(!await download('Dashboard-backup-' + today() + '.json', JSON.stringify({app:'bills', v:1, bills:k.bills, paid:k.paid, settings:k.settings, changes:k.changes, phone:extras()}, null, 1), 'application/json')) return;
  const n = getBook(); n.backup = today(); put(n);
}
function restore(d){
  if(!d || !Array.isArray(d.bills) || !d.bills.length || !d.bills.every(okBill)) throw Error('That file isn’t a Bills backup.');
  change(k => {k.bills = d.bills.map(tidy); k.paid = tidyPaid(d.paid); k.changes = tidyChanges(d.changes); if(d.settings) k.settings = tidySet(d.settings)}, 'Restored ' + d.bills.length + ' bills');
}
/* a set-up file or any Bills backup; names have to be in place before the bills are read, so the app restarts in between */
function setUp(text){
  const d = JSON.parse(text), x = d && d.phone || {};
  if(!d || !Array.isArray(d.bills) || !d.bills.length || !d.bills.every(okBill)) throw Error('That file isn’t a set-up or Bills backup file.');
  let you = x.you;
  if(!you && !read('dash.you', null)){
    const n = {}; for(const b of d.bills) if(b.who) n[b.who] = (n[b.who] || 0) + 1;
    const o = Object.keys(n).sort((p, q) => n[q] - n[p]); if(o.length) you = {me:o[0], partner:o[1] || 'Partner'};
  }
  for(const [k, v] of [['dash.you', you], ['dash.home', x.home], ['dash.drives', x.drives], ['dash.pay', x.pay], ['newtab.links', x.links], ['dash.pending', {bills:d.bills, paid:d.paid, changes:d.changes, settings:d.settings}]]) if(v) localStorage.setItem(k, JSON.stringify(v));
  location.reload();
}
function reminders(){
  const p = pay(), t = today(), f = s => s.replaceAll('-', ''), now = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z', x = s => String(s).replace(/[\\,;]/g, '\\$&').replace(/\n/g, ' ');
  const list = events().filter(e => isOpen(e) && e.date >= t && e.date < add(t, 184)), trig = p.remind === 0 ? 'PT9H' : p.remind === 1 ? '-PT15H' : '-P' + (p.remind - 1) + 'DT15H';
  download('Bills.ics', ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//New Tab Bills//AU//EN', ...list.flatMap(e => ['BEGIN:VEVENT','UID:' + e.key.replace(/[^\w-]/g, '') + '@newtab-bills','DTSTAMP:' + now,'DTSTART;VALUE=DATE:' + f(e.date),'DTEND;VALUE=DATE:' + f(add(e.date, 1)),'SUMMARY:' + x(e.name) + ' $' + e.amt.toFixed(2) + (e.auto ? ' (auto)' : ''),'BEGIN:VALARM','ACTION:DISPLAY','DESCRIPTION:' + x(e.name),'TRIGGER:' + trig,'END:VALARM','END:VEVENT']),'END:VCALENDAR',''].join('\r\n'), 'text/calendar');
}
const feedText = () => {const d = new Date(getBook().stamp); return isNaN(d) ? '' : d.toLocaleString('en-AU', {day:'numeric', month:'short', hour:'numeric', minute:'2-digit'})};
const backupDue = () => {const k = getBook(); return !!k.saved && (!k.backup || gap(k.backup, today()) > 30)};
function openData(){
  const k = getBook(), days = Object.keys(read(DAYS_KEY, {})).sort().reverse(), f = feedText();
  show(`<h2>Backup and reminders</h2><p>Your bills are saved on this phone only. Deleting the app erases them, so keep a backup file.</p>
  <div style="margin-top:14px">${ln('Bills', k.bills.length)}${ln('Last backup', k.backup ? nice(k.backup) : 'Never', k.backup ? '' : 'am')}</div>
  <div class="acts"><div class="two">${b('save', 'Save a backup', 'pri')}${b('load', 'Restore a backup')}</div>${days.length ? b('days', 'Go back to an earlier day') : ''}</div>
  <form><label>Remind me<select name="r">${opts({0:'9 am on the day', 1:'9 am the day before', 2:'9 am, 2 days before', 3:'9 am, 3 days before'}, k.settings.remind)}</select></label></form>
  <div class="acts">${b('ics', 'Make a reminders file')}<p style="margin:0">Open the file to add the next 6 months of bills to your calendar.</p>${b('close', 'Close')}</div><input type="file" accept=".json,application/json" hidden>`,
  {save:async () => {await backup(); openData()}, load:() => box.querySelector('[type=file]').click(), days:() => openDays(days), ics:reminders});
  box.querySelector('select').onchange = e => {const v = +e.target.value; change(x => {x.settings.remind = v})};
  box.querySelector('[type=file]').onchange = async e => {try{setUp(await e.target.files[0].text())}catch(x){toast(x instanceof SyntaxError ? 'That file isn’t a Bills backup.' : x.message)}};
}
function openDays(days){
  show(`<h2>Go back to an earlier day</h2><p>Puts your bills back to how they were at the start of that day.</p><div class="acts">${days.map(d => `<button type="button" class="b" data-do="pick" data-day="${d}">${nice(d)}</button>`).join('')}${b('back', 'Back')}</div>`,
  {back:openData, pick:x => {const old = JSON.parse(read(DAYS_KEY, {})[x.dataset.day] || 'null'); if(!old) return; change(k => {const {base, stamp, mail, failed, backup} = k; Object.assign(k, old, {base, stamp, mail, failed, backup})}, 'Bills put back to ' + nice(x.dataset.day)); box.close()}});
}

{const p = read('dash.pending', null); if(p){localStorage.removeItem('dash.pending'); try{restore(p)}catch(e){toast(e.message)}}}
addEventListener('storage', e => {if(e.key === KEY){cache = null; tell()}});
document.addEventListener('visibilitychange', () => {if(!document.hidden) tell()});
window.Bills = {ME, HER, setUp, cash, nice, when, payLink, toast, FREQ, events, find, isLate, isOpen, pay, tick, openBill, openDay, openEdit, openLate, openPaste, openPay, openSummary, openData, summaryHTML, feedText, backupDue, readText, download, undo, onChange:f => watchers.push(f), book:getBook};
}
