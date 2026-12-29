/* The phone dashboard: Today, Surf, Bills, Drive and Settings.
   bills.js holds the bills, surf.js the forecast. Personal details live only in this phone's storage. */
(() => {
const $ = q => document.querySelector(q);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const get = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d } catch { return d } };
const set = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true } catch { Bills.toast('Not saved. This phone is blocking storage.'); return false } };
const okUrl = u => { try { return ['http:', 'https:'].includes(new URL(u).protocol) } catch { return false } };

/* used by surf.js too */
window.weatherSymbol = (code, day = 1) => {
  const p = code <= 1 ? day ? '<circle cx="12" cy="12" r="5"/><path d="M12 1v3M12 20v3M1 12h3M20 12h3M4 4l2 2M18 18l2 2M20 4l-2 2M4 20l2-2"/>' : '<path d="M20 16A10 10 0 0 1 8 3a10 10 0 1 0 12 13Z"/>' : '<path d="M6 16a5 5 0 1 1 1-10 7 7 0 0 1 13 4 3 3 0 0 1-1 6Z"/>' + (code > 48 ? '<path d="M7 19l-1 3M13 19l-1 3M19 19l-1 3"/>' : '');
  return `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="${code <= 1 ? 'var(--due)' : 'var(--s2)'}" stroke-width="1.8" stroke-linecap="round">${p}</svg>`;
};

const TABS = [
  ['today', 'Today', '<path d="M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>'],
  ['surf', 'Surf', '<path d="M2 17c4 0 4-3 6-7s6-6 10-4c3 2 3 6 0 7-2 0-3-2-1-3-5-1-6 6 5 7M2 21c3 0 3-1 6-1s3 1 6 1 3-1 6-1"/>'],
  ['bills', 'Bills', '<rect x="3" y="5" width="18" height="15" rx="2"/><path d="M3 10h18M8 2v5M16 2v5"/>'],
  ['drive', 'Drive', '<path d="M12 21s7-6 7-12a7 7 0 0 0-14 0c0 6 7 12 7 12z"/><circle cx="12" cy="9" r="2.5"/>'],
  ['settings', 'Settings', '<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="3"/><circle cx="8" cy="17" r="3"/>']];
const SKINS = [['Dawn', 'Dawn Patrol'], ['Pacific', 'Pacific ’76'], ['Radar', 'Swell Radar'], ['Glasshouse', 'Glasshouse'], ['Salt', 'Salt n Sk8']];
const NEWS = ['Ipswich', 'Logan', 'Gold Coast', 'Brisbane', 'Ballina', 'Brunswick Heads', 'Technology', 'Gadgets', 'Sharks'];
const LINKS = [['YouTube', 'https://youtube.com'], ['Gmail', 'https://mail.google.com'], ['Reddit', 'https://reddit.com'], ['Claude', 'https://claude.ai'], ['News', 'https://news.google.com']].map(([name, url], id) => ({ id, name, url }));
const out = (u, t) => `<a target="_blank" rel="noopener noreferrer" href="${esc(u)}">${t}</a>`;
let tab = 'today', month = null, filter = 'due', placing = null;

/* ---- weather at home, last copy kept for when there is no signal ---- */
const home = () => get('dash.home', null);
let wx = get('dash.wx', null), wxBad = false;
async function weather() {
  const h = home(); if (!h) return;
  const key = h.lat + ',' + h.lon;
  if (wx && wx.key === key && Date.now() - wx.t < 18e5) return;
  try {
    const q = new URLSearchParams({ latitude: h.lat, longitude: h.lon, timezone: 'auto', forecast_days: 7, current: 'temperature_2m,weather_code,wind_speed_10m,relative_humidity_2m,is_day', daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max' });
    const r = await fetch('https://api.open-meteo.com/v1/forecast?' + q, { signal: AbortSignal.timeout(12000) }); if (!r.ok) throw Error();
    const d = await r.json(); wx = { key, t: Date.now(), c: d.current, d: d.daily }; wxBad = false; set('dash.wx', wx);
  } catch { wxBad = true }
  if (tab === 'today') paintWx();
}
const wxOk = () => { const h = home(); return h && wx && wx.key === h.lat + ',' + h.lon ? wx : null };
function paintWx() {
  const w = wxOk(), h = home(), a = $('#wxnow'), b = $('#wxweek'); if (!a) return;
  a.innerHTML = w ? `<span>${weatherSymbol(w.c.weather_code, w.c.is_day)}${Math.round(w.c.temperature_2m)}°</span><small>${esc(h.name)}</small>` : h ? `<small>${esc(h.name)}<br>${wxBad ? 'No weather yet' : 'Loading weather'}</small>` : '<small>Set your<br>home town</small>';
  b.hidden = !w; if (!w) return;
  const old = Date.now() - w.t > 108e5 ? ', from ' + new Date(w.t).toLocaleString('en-AU', { weekday: 'short', hour: 'numeric', minute: '2-digit' }) : '';
  b.innerHTML = `<div class="between" style="margin-bottom:12px"><h2>Weather</h2><small>${Surf.SKY(w.c.weather_code)}, wind ${Math.round(w.c.wind_speed_10m)} km/h${old}</small></div><div class="days">` + w.d.time.map((t, i) => `<div><small>${i ? new Date(t + 'T12:00').toLocaleDateString('en-AU', { weekday: 'short' }) : 'Today'}</small>${weatherSymbol(w.d.weather_code[i])}<b>${Math.round(w.d.temperature_2m_max[i])}°</b><small>${Math.round(w.d.temperature_2m_min[i])}°</small><small>${w.d.precipitation_probability_max[i] ?? '–'}%</small></div>`).join('') + '</div>';
}

/* ---- today ---- */
function clock() {
  const t = $('#time'); if (!t) return;
  const d = new Date(), [a, b] = d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }).split(/\s/);
  t.innerHTML = a + ' <small>' + b + '</small>'; $('#date').textContent = d.toLocaleDateString('en-AU', { weekday: 'long', day: 'numeric', month: 'long' });
}
const greet = () => { const h = new Date().getHours(), n = Bills.ME === 'Me' ? '' : ', ' + esc(Bills.ME); return (h < 5 ? 'Up late' : h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening') + n };
function wave(s, i) {
  const v = Surf.view(s), w = v && v.wave, a = v && v.air;
  return `<button type="button" class="wave" data-wave="${i}" aria-label="${s.name}, see the week">${Surf.scene(v)}<h2>${s.name}<small>${v && v.water != null ? 'Water ' + Math.round(v.water) + '°' : 'See the week'}</small></h2>
  <dl><div><dt>Swell</dt><dd>${w ? Surf.num(w.h) + ' m' : '–'}<small>${w ? Surf.from(w.d) + ', ' + Surf.num(w.p, 0) + ' s' : ''}</small></dd></div><div><dt>Wind</dt><dd>${a ? Math.round(a.w) + ' km/h' : '–'}<small>${a ? Surf.from(a.d) : ''}</small></dd></div><div><dt>Tide</dt><dd>${tide(v)}</dd></div></dl></button>`;
}
const tide = v => { const t = v ? Surf.tideLine(v) : ''; if (!t) return '–'; const [a, b] = t.split(', '); return a + '<small>' + b.replace(/^./, c => c.toUpperCase()) + '</small>' };
const paintWaves = () => { const r = $('#reel'); if (r) { const x = r.scrollLeft; r.innerHTML = Surf.five.map(wave).join(''); r.scrollLeft = x } };
const line = e => `<button type="button" class="line" data-bill="${esc(e.key)}"><b>${esc(e.name)}</b><b>${Bills.cash(e.amt)}</b><small>${Bills.nice(e.date)}${e.auto ? ', automatic' : ''}${e.who === Bills.HER ? ', ' + esc(Bills.HER) : ''}</small><small class="${Bills.isLate(e) ? 'late' : e.paid ? 'ok' : e.n < 3 && e.n >= 0 ? 'soon' : ''}">${Bills.when(e)}</small></button>`;
const owing = () => Bills.events().filter(e => Bills.isOpen(e) && e.n >= -365 && e.n < 60).sort((a, b) => a.date < b.date ? -1 : 1);
function billsToday() {
  const list = owing(), late = list.filter(e => Bills.isLate(e)), next = list.find(e => !Bills.isLate(e));
  if (!Bills.book().bills.length) return `<section class="card pad"><h2>Bring in your bills</h2><p class="empty" style="padding:6px 0 12px">Load your set-up file to add your bills, home town, drive times and shortcuts.</p><button type="button" class="cta" style="width:100%" data-tab="settings">Load set-up file</button></section>`;
  return (next ? `<button type="button" class="pay" data-bill="${esc(next.key)}"><small>Next payment</small><strong>${Bills.cash(next.amt)}</strong><span class="between"><span>${esc(next.name)}</span><span>${Bills.nice(next.date)}</span></span></button>` : '') +
    `<section class="card rows"><div class="between"><h2>${late.length ? late.length + ' late' : 'Coming up'}</h2><button type="button" class="more" data-tab="bills">All bills</button></div>${(late.length ? late.concat(list.filter(e => !Bills.isLate(e) && e !== next)) : list.filter(e => e !== next)).slice(0, 5).map(line).join('') || '<p class="empty">Nothing else due.</p>'}</section>`;
}
const links = () => get('newtab.links', LINKS).filter(l => l && okUrl(l.url));
const ICON = { search: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="7"/><path d="M16 16l5 5"/></svg>' };
const view = {
  today: () => `<header class="top"><div><small>${greet()}</small><div id="time"></div><span id="date"></span></div><button type="button" class="wxnow" id="wxnow" data-do="weather"></button></header>
  <form class="go" id="go" role="search">${ICON.search}<input name="q" type="search" enterkeyhint="search" aria-label="Search Google" placeholder="Search Google" autocomplete="off"></form>
  <div class="reel" id="reel" aria-label="Surf today">${Surf.five.map(wave).join('')}</div>${billsToday()}
  <section class="card pad" id="wxweek" hidden></section>
  <section class="card pad"><div class="between" style="margin-bottom:10px"><h2>Shortcuts</h2><button type="button" class="more" data-do="links">Edit</button></div><div class="links">${links().map(l => `<a target="_blank" rel="noopener noreferrer" href="${esc(l.url)}"><i>${esc([...String(l.name)][0]?.toUpperCase())}</i>${esc(l.name)}</a>`).join('')}</div></section>`,
  surf: () => '<h1>Surf</h1>' + Surf.panel(),
  bills: () => {
    const ev = Bills.events(), p = Bills.pay(), sum = a => Bills.cash(a.reduce((t, e) => t + e.amt, 0)), late = ev.filter(Bills.isLate).filter(e => e.n >= -365);
    const mine = ev.filter(e => Bills.isOpen(e) && e.who !== Bills.HER && e.n >= 0 && e.date < p.next);
    const list = { due: owing(), paid: ev.filter(e => (e.paid || e.assumed) && e.n > -120).reverse().slice(0, 40), me: owing().filter(e => e.who !== Bills.HER), her: owing().filter(e => e.who === Bills.HER) }[filter];
    return `<h1>Bills</h1><div class="sum"><button type="button" class="card" data-do="pay"><small>Due before payday</small><strong>${sum(mine)}</strong><small>${Bills.nice(p.next)}</small></button><button type="button" class="card" data-do="late"><small>Late</small><strong class="${late.length ? 'late' : ''}">${late.length ? sum(late) : 'None'}</strong><small>${late.length ? late.length + (late.length > 1 ? ' bills' : ' bill') : 'All caught up'}</small></button></div>
    <div class="pair"><button type="button" class="cta" data-do="add">Add a bill</button><button type="button" class="alt" data-do="paste">Paste in a bill</button></div>
    <section class="card pad">${calendar(ev)}</section>
    <section class="card rows"><div class="pick">${[['due', 'Coming up'], ['paid', 'Paid'], ['me', esc(Bills.ME)], ['her', esc(Bills.HER)]].map(([k, t]) => `<button type="button" data-filter="${k}" aria-pressed="${k === filter}">${t}</button>`).join('')}</div>${list.map(line).join('') || '<p class="empty" style="padding-top:10px">Nothing here.</p>'}</section>
    <div class="pair"><button type="button" class="alt" data-do="summary">Where it goes</button><button type="button" class="alt" data-do="data">Backup, reminders</button></div>`;
  },
  drive: () => {
    const h = home(), d = get('dash.drives', []), go = to => 'https://www.google.com/maps/dir/?api=1&travelmode=driving&destination=' + encodeURIComponent(to);
    return `<h1>Drive</h1><section class="card rows">${d.map(x => `<a class="line" target="_blank" rel="noopener noreferrer" href="${esc(go(x.to || x.name))}"><b>${esc(x.name)}</b><b>~${esc(x.time)}</b><small>${esc(x.km)} km${h ? ' from ' + esc(h.name) : ''}</small><small class="ok">Directions</small></a>`).join('') || '<p class="empty">Your drive times come in with the set-up file.</p>'}</section>
    <p class="fine">Times are estimates from home. Directions open in Google Maps from where you are, with live traffic.</p>
    <section class="card pad"><h2 style="margin-bottom:12px">Latest news</h2><div class="chips">${NEWS.map(n => out('https://news.google.com/search?hl=en-AU&gl=AU&ceid=AU:en&q=' + encodeURIComponent(n === 'Sharks' ? 'Gold Coast shark alerts' : n), n)).join('')}</div></section>`;
  },
  settings: () => {
    const now = document.documentElement.dataset.skin, h = home(), n = Bills.book().bills.length;
    const load = `<section class="card pad"><h2>${n ? 'Load a newer file' : 'Load your set-up file'}</h2><p class="fine" style="margin-top:6px">${n ? 'A backup saved from the desktop dashboard works here too. It replaces the ' + n + ' bills on this phone.' : 'Choose the file from your Files app, or paste its text. It stays on this phone.'}</p><div class="stack"><button type="button" class="${n ? 'alt' : 'cta'}" data-do="file">Choose file</button><textarea id="paste" aria-label="Paste the text of the file" placeholder="Or paste its text here"></textarea><button type="button" class="alt" data-do="load">Load pasted text</button></div><input type="file" id="file" accept=".json,application/json,text/plain" hidden></section>`;
    const add = navigator.standalone || matchMedia('(display-mode:standalone)').matches ? '' : `<section class="card pad"><h2>Put it on your Home Screen first</h2><ol class="steps"><li>Open this page in Safari.</li><li>Tap Share, then Add to Home Screen.</li><li>Open it from the new icon and load your file there. Safari and the icon keep separate data.</li></ol></section>`;
    const skins = `<section class="card pad"><h2>Theme</h2><div class="skins">${SKINS.map(([k, t]) => `<button type="button" data-skin-pick="${k}" aria-pressed="${k === now}"><img src="${k.toLowerCase()}-preview.jpg" alt="" loading="lazy">${t}</button>`).join('')}</div></section>`;
    const town = `<section class="card pad"><h2>Home town</h2><p class="fine" style="margin-top:4px">${h ? 'Weather is for ' + esc(h.name) + '.' : 'Used for the weather.'}</p><form id="town" class="stack"><input name="q" enterkeyhint="search" aria-label="Find a town" placeholder="Find a town" autocomplete="off" required><button class="alt">Search</button></form><div id="towns"></div></section>`;
    return '<h1>Settings</h1>' + add + (n ? skins + town + load : load + skins + town) + '<p class="fine">Weather and surf by ' + out('https://open-meteo.com/', 'Open-Meteo') + '. Bills, home town and shortcuts are saved only on this phone.</p>';
  }
};
const p2 = n => String(n).padStart(2, '0'), day = d => d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate());
function calendar(ev) {
  const now = new Date(); month ||= new Date(now.getFullYear(), now.getMonth(), 1);
  const lead = (month.getDay() + 6) % 7, size = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate(), by = {};
  for (const e of ev) (by[e.date] ||= []).push(e);
  const cells = [...Array(Math.ceil((lead + size) / 7) * 7)].map((_, i) => {
    const d = new Date(month.getFullYear(), month.getMonth(), i - lead + 1), k = day(d), a = by[k] || [], c = a.some(Bills.isLate) ? 'late' : a.length && !a.some(Bills.isOpen) ? 'paid' : '';
    return `<button type="button" data-day="${k}" class="${[d.getMonth() !== month.getMonth() && 'out', a.length && 'has', c, k === day(now) && 'now'].filter(Boolean).join(' ')}" aria-label="${d.toLocaleDateString('en-AU', { day: 'numeric', month: 'long' })}${a.length ? ', ' + a.length + (a.length > 1 ? ' bills' : ' bill') + (c ? ', ' + c : '') : ''}">${d.getDate()}${a.length ? '<i></i>' : ''}</button>`;
  }).join('');
  return `<div class="between" style="align-items:center"><h2>${month.toLocaleDateString('en-AU', { month: 'long', year: 'numeric' })}</h2><div class="step"><button type="button" data-month="-1" aria-label="Previous month">‹</button><button type="button" data-month="1" aria-label="Next month">›</button></div></div><div class="cal">${['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(d => `<small>${d}</small>`).join('')}${cells}</div>`;
}

/* ---- drawing and taps ---- */
function nav() {
  const late = Bills.events().filter(e => Bills.isLate(e) && e.n >= -365).length;
  $('#tabs').innerHTML = TABS.map(([k, t, p]) => `<button type="button" data-tab="${k}"${k === tab ? ' aria-current="page"' : ''}><svg viewBox="0 0 24 24" aria-hidden="true">${p}</svg>${t}${k === 'bills' && late ? `<b aria-label="${late} late">${late}</b>` : ''}</button>`).join('');
}
function draw() {
  $('#main').innerHTML = view[tab](); nav();
  if (tab === 'today') { clock(); paintWx(); weather(); Surf.load(Surf.five).then(() => tab === 'today' && paintWaves()) }
  if (tab === 'surf') Surf.start();
}
const show = t => { tab = t; draw(); scrollTo(0, 0) };
function skin(k) {
  try { localStorage.setItem('dash.skin', k) } catch {}
  document.documentElement.dataset.skin = k; document.documentElement.dataset.surf = k === 'Pacific' || k === 'Glasshouse' ? 'light' : 'dark';
  for (const b of document.querySelectorAll('[data-skin-pick]')) b.setAttribute('aria-pressed', b.dataset.skinPick === k);
}
const take = text => { try { Bills.setUp(text) } catch (e) { Bills.toast(e instanceof SyntaxError ? 'That isn’t a complete set-up file.' : e.message) } };
const DO = {
  weather: () => home() ? $('#wxweek').scrollIntoView({ behavior: 'smooth', block: 'center' }) : show('settings'),
  pay: () => Bills.openPay(), late: () => Bills.openLate(), add: () => Bills.openEdit(), paste: () => Bills.openPaste(), summary: () => Bills.openSummary(), data: () => Bills.openData(),
  file: () => $('#file').click(), load: () => take($('#paste').value), links: () => editLinks()
};
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || b.closest('dialog')) return; const d = b.dataset;
  if (d.tab) show(d.tab); else if (d.bill) Bills.openBill(d.bill); else if (d.day) Bills.openDay(d.day); else if (d.wave) Surf.open(Surf.five[+d.wave]);
  else if (d.skinPick) skin(d.skinPick); else if (d.filter) { filter = d.filter; redraw() }
  else if (d.month) { month = new Date(month.getFullYear(), month.getMonth() + +d.month, 1); redraw() }
  else if (d.town) { const t = placing[+d.town]; if (set('dash.home', t)) { wx = null; Bills.toast('Weather set to ' + t.name); draw() } }
  else if (DO[d.do]) DO[d.do]();
});
document.addEventListener('change', async e => { if (e.target.id === 'file' && e.target.files[0]) take(await e.target.files[0].text()) });
document.addEventListener('submit', async e => {
  if (e.target.id === 'go') { e.preventDefault(); const q = new FormData(e.target).get('q').trim(); if (q) location.href = 'https://www.google.com/search?q=' + encodeURIComponent(q) }
  if (e.target.id === 'town') {
    e.preventDefault(); const box = $('#towns'); box.textContent = 'Searching';
    try {
      const r = await fetch('https://geocoding-api.open-meteo.com/v1/search?count=6&language=en&name=' + encodeURIComponent(new FormData(e.target).get('q').trim()), { signal: AbortSignal.timeout(9000) }); if (!r.ok) throw Error();
      placing = ((await r.json()).results || []).map(t => ({ name: t.name, area: [t.admin1, t.country].filter(Boolean).join(', '), lat: +t.latitude.toFixed(2), lon: +t.longitude.toFixed(2) }));
      box.innerHTML = placing.map((t, i) => `<button type="button" class="line" data-town="${i}"><b>${esc(t.name)}</b><b></b><small>${esc(t.area)}</small></button>`).join('') || '<p class="empty">No town by that name.</p>';
    } catch { box.textContent = 'Search did not load. Check your connection.' }
  }
});
/* keeps the page where it was after a bill changes */
function redraw() { const y = scrollY; $('#main').innerHTML = view[tab](); nav(); if (tab === 'today') { clock(); paintWx() } scrollTo(0, y) }
Bills.onChange(() => { if (tab === 'today' || tab === 'bills') redraw(); else nav() });

/* ---- shortcuts ---- */
const dlg = document.createElement('dialog'); dlg.className = 'bk'; document.body.append(dlg);
function editLinks() {
  const l = links();
  dlg.innerHTML = `<h2>Shortcuts</h2><div style="margin-top:12px">${l.map((x, i) => `<div class="ln" style="align-items:center"><span style="color:inherit">${esc(x.name)}</span><button type="button" class="more" data-del="${i}" aria-label="Remove ${esc(x.name)}">Remove</button></div>`).join('')}</div><form><label>Name<input name="name" maxlength="26" required></label><label>Website<input name="url" type="url" required placeholder="https://"></label><button class="b pri">Add shortcut</button></form><div class="acts"><button type="button" class="b" data-close>Done</button></div>`;
  dlg.querySelector('form').onsubmit = e => { e.preventDefault(); const f = new FormData(e.target), url = f.get('url').trim(); if (!okUrl(url)) return; set('newtab.links', [...l, { id: Date.now().toString(36), name: f.get('name').trim(), url }]); editLinks() };
  if (!dlg.open) dlg.showModal();
}
dlg.addEventListener('click', e => { const d = e.target.closest('[data-del]'); if (d) { set('newtab.links', links().filter((_, i) => i !== +d.dataset.del)); editLinks() } else if (e.target === dlg || e.target.closest('[data-close]')) dlg.close() });
dlg.addEventListener('close', () => { if (tab === 'today') redraw() });

setInterval(clock, 5000);
let lastDay = day(new Date());
const wake = () => { if (document.hidden) return; const t = day(new Date()); if (t !== lastDay) { lastDay = t; month = null; if (tab !== 'settings') draw() } else if (tab === 'today') { clock(); weather(); Surf.load(Surf.five).then(paintWaves) } };
document.addEventListener('visibilitychange', wake); setInterval(wake, 6e5);
draw();
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
