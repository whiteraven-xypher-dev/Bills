/* Surf: the cycling beach panel, the beach search and the week popup.
   The same panel as the desktop dashboard; app.js calls Surf.panel() and Surf.start().
   Tides, swell and water temperature: Open-Meteo marine model. Weather: Open-Meteo.
   Display lettering: Shrikhand by Jonny Pinhorn, SIL Open Font License 1.1. */
window.Surf = (() => {
const TZ = { QLD: 'Australia/Brisbane', NSW: 'Australia/Sydney', VIC: 'Australia/Melbourne', TAS: 'Australia/Hobart', SA: 'Australia/Adelaide', WA: 'Australia/Perth', NT: 'Australia/Darwin', NZ: 'Pacific/Auckland' };
/* the five that take turns in the panel */
const CYCLE = [['Noosa', 'QLD', -26.38, 153.10], ['Gold Coast', 'QLD', -28.00, 153.44], ['Coolangatta', 'QLD', -28.165, 153.55], ['Brunswick Heads', 'NSW', -28.54, 153.56], ['Ballina', 'NSW', -28.87, 153.60]];
/* the rest of the search list, north to south within each state */
const MORE = `QLD|Palm Cove,-16.74,145.68|Trinity Beach,-16.79,145.71|Mission Beach,-17.87,146.12|Magnetic Island,-19.13,146.88|Airlie Beach,-20.26,148.73|Yeppoon,-23.13,150.76|Agnes Water,-24.21,151.91|Bargara,-24.82,152.47|Hervey Bay,-25.28,152.88|Rainbow Beach,-25.90,153.10|Peregian Beach,-26.48,153.10|Coolum Beach,-26.53,153.10|Maroochydore,-26.65,153.11|Alexandra Headland,-26.67,153.12|Mooloolaba,-26.68,153.13|Kawana,-26.73,153.14|Caloundra Kings Beach,-26.80,153.15|Bribie Island Woorim,-27.07,153.21|Moreton Island,-27.16,153.43|Cylinder Beach Stradbroke,-27.42,153.54|Point Lookout,-27.43,153.55|South Stradbroke,-27.78,153.45|The Spit,-27.96,153.43|Main Beach,-27.98,153.43|Surfers Paradise,-28.00,153.43|Broadbeach,-28.03,153.44|Mermaid Beach,-28.05,153.44|Miami,-28.07,153.45|Burleigh Heads,-28.09,153.46|Tallebudgera,-28.10,153.46|Palm Beach,-28.11,153.47|Currumbin,-28.13,153.49|Tugun,-28.14,153.50|Kirra,-28.17,153.53|Snapper Rocks,-28.16,153.55
NSW|Duranbah,-28.17,153.55|Fingal Head,-28.20,153.57|Kingscliff,-28.26,153.58|Cabarita Beach,-28.33,153.57|Hastings Point,-28.36,153.58|Pottsville,-28.39,153.57|Byron Bay,-28.64,153.62|The Pass Byron Bay,-28.64,153.63|Tallow Beach,-28.67,153.63|Broken Head,-28.71,153.62|Lennox Head,-28.79,153.60|Shelly Beach Ballina,-28.86,153.60|Evans Head,-29.11,153.44|Yamba,-29.44,153.37|Angourie,-29.48,153.37|Woolgoolga,-30.11,153.21|Coffs Harbour,-30.30,153.14|Sawtell,-30.37,153.10|South West Rocks,-30.88,153.04|Crescent Head,-31.19,152.98|Port Macquarie,-31.43,152.92|Forster,-32.18,152.52|Boomerang Beach,-32.34,152.54|One Mile Beach,-32.78,152.12|Newcastle Nobbys,-32.92,151.79|Merewether,-32.95,151.75|Caves Beach,-33.11,151.65|Terrigal,-33.45,151.45|Avoca Beach,-33.47,151.44|Palm Beach Sydney,-33.60,151.33|Dee Why,-33.75,151.30|Manly,-33.80,151.29|Bondi,-33.89,151.28|Maroubra,-33.95,151.26|Cronulla,-34.05,151.16|Wollongong,-34.42,150.91|Kiama,-34.67,150.86|Mollymook,-35.33,150.48|Batemans Bay,-35.74,150.23|Merimbula,-36.89,149.92
VIC|Lakes Entrance,-37.89,148.00|Woolamai,-38.55,145.34|Portsea,-38.33,144.70|Torquay,-38.34,144.33|Bells Beach,-38.37,144.28|Lorne,-38.54,143.98
TAS|Bicheno,-41.87,148.30|Clifton Beach,-42.99,147.52
SA|Middleton,-35.51,138.71|Glenelg,-34.98,138.51|Cactus Beach,-32.08,132.98
WA|Esperance,-33.89,121.88|Margaret River,-33.97,114.98|Yallingup,-33.64,115.02|Cottesloe,-31.99,115.75|Scarborough,-31.89,115.75|Trigg,-31.88,115.75|Geraldton,-28.77,114.60|Broome Cable Beach,-17.93,122.20
NZ|Ahipara,-35.17,173.13|Piha,-36.95,174.46|Karioitahi Beach,-37.28,174.65|Raglan,-37.82,174.80|Mount Maunganui,-37.63,176.18|Gisborne,-38.68,178.02|New Plymouth,-39.05,174.06|Christchurch Sumner,-43.57,172.77|Dunedin St Clair,-45.91,170.49`;
const spot = (name, area, lat, lon, tz) => ({ name, area, lat, lon, tz: tz || TZ[area] || 'auto', key: (+lat).toFixed(2) + ',' + (+lon).toFixed(2) });
const FIVE = CYCLE.map(a => spot(...a));
const ALL = FIVE.concat(MORE.split('\n').flatMap(l => { const [area, ...b] = l.split('|'); return b.map(x => { const [n, la, lo] = x.split(','); return spot(n, area, +la, +lo) }) }));

/* the week popup of the surf themes has a tab for each of these */
const EIGHT = ['Noosa', 'Gold Coast', 'Coolangatta', 'Snapper Rocks', 'Kirra', 'Hastings Point', 'Brunswick Heads', 'Ballina'].map(n => ALL.find(s => s.name === n));

/* ---- data, kept in this browser so a new tab opens instantly and rarely needs the network ---- */
const STORE = 'newtab.surf', LOWS = 'newtab.surfLows', HOUR = 36e5;
const read = k => { try { return JSON.parse(localStorage.getItem(k)) || {} } catch { return {} } };
let mem = read(STORE), lows = read(LOWS);
const save = () => {
  const keep = Object.entries(mem).filter(([, v]) => Date.now() - v.t < 5 * 24 * HOUR).sort((a, b) => b[1].t - a[1].t).slice(0, 14);
  mem = Object.fromEntries(keep);
  try { localStorage.setItem(STORE, JSON.stringify(mem)); localStorage.setItem(LOWS, JSON.stringify(lows)) } catch {}
};
async function get(host, spots, params) {
  const q = new URLSearchParams({ latitude: spots.map(s => s.lat), longitude: spots.map(s => s.lon), timezone: spots.map(s => s.tz), ...params });
  const r = await fetch('https://' + host + '?' + q, { signal: AbortSignal.timeout(12000) });
  if (!r.ok) throw Error('HTTP ' + r.status);
  const x = await r.json(), a = Array.isArray(x) ? x : [x];
  if (a.length !== spots.length) throw Error('Incomplete forecast');
  return a;
}
const MARINE = 'marine-api.open-meteo.com/v1/marine', WEATHER = 'api.open-meteo.com/v1/forecast';
const fresh = s => mem[s.key] && mem[s.key].m && mem[s.key].w && Date.now() - mem[s.key].t < HOUR;
let busy = {};
function load(spots) {
  const need = spots.filter(s => !fresh(s));
  if (!need.length) return Promise.resolve();
  const id = need.map(s => s.key).join('|');
  return busy[id] ||= (async () => {
    const noLow = need.filter(s => !lows[s.key] || Date.now() - lows[s.key].t > 21 * 24 * HOUR);
    const [m, w, l] = await Promise.allSettled([
      get(MARINE, need, { hourly: 'sea_level_height_msl,wave_height,wave_period,wave_direction,sea_surface_temperature', past_days: 1, forecast_days: 8 }),
      get(WEATHER, need, { hourly: 'temperature_2m,weather_code,wind_speed_10m,wind_direction_10m', daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,uv_index_max,sunrise,sunset', forecast_days: 8 }),
      noLow.length ? get(MARINE, noLow, { hourly: 'sea_level_height_msl', past_days: 31, forecast_days: 1 }) : []
    ]);
    /* tide tables count from about the lowest tide; the model counts from mean sea level */
    if (l.status === 'fulfilled') l.value.forEach((x, i) => {
      const v = x.hourly.sea_level_height_msl.filter(n => n != null);
      if (v.length) lows[noLow[i].key] = { t: Date.now(), v: Math.min(...v) };
    });
    const ok = { m: m.status === 'fulfilled', w: w.status === 'fulfilled' };
    if (ok.m || ok.w) {
      need.forEach((s, i) => {
        const old = mem[s.key] || {};
        /* a half that failed keeps its last copy, and t stays old so it is asked for again */
        mem[s.key] = { m: ok.m ? { hourly: m.value[i].hourly, tz: m.value[i].timezone } : old.m, w: ok.w ? { hourly: w.value[i].hourly, daily: w.value[i].daily, tz: w.value[i].timezone } : old.w, t: ok.m && ok.w ? Date.now() : old.t || Date.now() - HOUR };
      });
      save();
    }
  })().finally(() => delete busy[id]);
}

/* ---- reading the forecast at the beach's own clock ---- */
const local = tz => new Date().toLocaleString('sv-SE', { timeZone: tz === 'auto' ? 'UTC' : tz });
const mins = t => { const [d, h] = t.split(/[T ]/), [y, mo, da] = d.split('-'), [hh, mm] = h.split(':'); return Date.UTC(y, mo - 1, da, hh, mm) / 6e4 };
const clockText = m => { const d = new Date(Math.round(m) * 6e4), h = d.getUTCHours(); return (h % 12 || 12) + ':' + String(d.getUTCMinutes()).padStart(2, '0') + (h < 12 ? ' am' : ' pm') };
const hm = t => t ? clockText(mins(t)) : '–';
const POINTS = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
const from = d => d == null ? '' : POINTS[Math.round(d / 22.5) % 16];
const arrow = d => d == null ? '' : `<svg class="sf-arrow" viewBox="0 0 16 16" aria-hidden="true" style="transform:rotate(${Math.round(d + 180)}deg)"><path d="M8 1l5 13-5-3-5 3z" fill="currentColor"/></svg>`;
const num = (n, d = 1) => n == null ? '–' : n.toFixed(d).replace(/^-(0\.?0*)$/, '$1');
const SKY = c => c == null ? '' : c === 0 ? 'Clear' : c < 3 ? 'Partly cloudy' : c === 3 ? 'Cloudy' : c < 50 ? 'Fog' : c < 60 ? 'Drizzle' : c < 70 ? 'Rain' : c < 80 ? 'Snow' : c < 85 ? 'Showers' : c < 95 ? 'Snow showers' : 'Storms';

function view(s) {
  const d = mem[s.key]; if (!d) return null;
  const tz = s.tz !== 'auto' ? s.tz : (d.w || d.m || {}).tz || 'UTC', now = mins(local(tz)), v = { s, now, at: d.t, today: local(tz).slice(0, 10) };
  if (d.m) {
    const h = d.m.hourly, low = lows[s.key] ? lows[s.key].v : Math.min(...h.sea_level_height_msl.filter(n => n != null));
    const sea = h.time.map((t, i) => ({ t: mins(t), h: h.sea_level_height_msl[i] })).filter(p => p.h != null).map(p => ({ t: p.t, h: p.h - low }));
    const i = h.time.findIndex(t => now - mins(t) < 60 && now >= mins(t));
    if (i >= 0 && h.wave_height[i] != null) v.wave = { h: h.wave_height[i], p: h.wave_period[i], d: h.wave_direction[i] };
    if (i >= 0) v.water = h.sea_surface_temperature[i];
    v.mh = h;
    if (sea.length > 4) {
      v.sea = sea; v.turns = [];
      /* the exact turn lies between the hourly points, at the top of the parabola through three of them */
      for (let k = 1; k < sea.length - 1; k++) {
        const a = sea[k - 1].h, b = sea[k].h, c = sea[k + 1].h, bend = a - 2 * b + c;
        if (!bend || !((b >= a && b > c) || (b <= a && b < c))) continue;
        const x = (a - c) / 2 / bend; v.turns.push({ t: sea[k].t + x * 60, h: b - (a - c) * x / 4, high: bend < 0 });
      }
      v.next = v.turns.filter(p => p.t > now);
      v.level = levelAt(sea, now);
    }
  }
  if (d.w) {
    const h = d.w.hourly, i = h.time.findIndex(t => now - mins(t) < 60 && now >= mins(t));
    v.wh = h; v.days = d.w.daily;
    if (i >= 0) v.air = { t: h.temperature_2m[i], code: h.weather_code[i], w: h.wind_speed_10m[i], d: h.wind_direction_10m[i] };
    const k = v.days.time.indexOf(v.today);
    if (k >= 0 && v.days.sunrise[k]) { v.k = k; v.day = now >= mins(v.days.sunrise[k]) && now < mins(v.days.sunset[k]) }
  }
  if (v.day === undefined) { const hr = +local(tz).slice(11, 13); v.day = hr >= 6 && hr < 18 }
  return v;
}
function levelAt(sea, t) { const i = sea.findIndex(p => p.t > t); if (i < 1) return null; const a = sea[i - 1], b = sea[i], f = (1 - Math.cos(Math.PI * (t - a.t) / (b.t - a.t))) / 2; return a.h + (b.h - a.h) * f }

/* ---- drawing ---- */
const smooth = p => p.map((q, i) => { if (!i) return 'M' + q[0].toFixed(1) + ' ' + q[1].toFixed(1); const a = p[i - 2] || p[i - 1], b = p[i - 1], d = p[i + 1] || q; return `C${(b[0] + (q[0] - a[0]) / 6).toFixed(1)} ${(b[1] + (q[1] - a[1]) / 6).toFixed(1)} ${(q[0] - (d[0] - b[0]) / 6).toFixed(1)} ${(q[1] - (d[1] - b[1]) / 6).toFixed(1)} ${q[0].toFixed(1)} ${q[1].toFixed(1)}` }).join('');
/* one tide curve: start and length in minutes, drawn into w x h with room for labels */
function curve(v, start, len, w, h, top, bottom) {
  const pts = v.sea.filter(p => p.t >= start - 60 && p.t <= start + len + 60), hs = pts.map(p => p.h), lo = Math.min(...hs), hi = Math.max(...hs, lo + .3);
  const x = t => (t - start) / len * w, y = n => top + (hi - n) / (hi - lo) * (h - top - bottom);
  return { x, y, line: smooth(pts.map(p => [x(p.t), y(p.h)])), first: x(pts[0].t), last: x(pts[pts.length - 1].t) };
}
/* Swell Radar only: the needle points to where the swell comes from */
const compass = v => { const d = v && v.wave ? v.wave.d : null; return `<svg class="sf-compass" viewBox="0 0 120 120"><circle cx="60" cy="60" r="42"/><path d="${[...Array(24)].map((_, i) => { const a = i * Math.PI / 12, r = i % 6 ? 38 : 34; return `M${(60 + 42 * Math.sin(a)).toFixed(1)} ${(60 - 42 * Math.cos(a)).toFixed(1)}L${(60 + r * Math.sin(a)).toFixed(1)} ${(60 - r * Math.cos(a)).toFixed(1)}` }).join('')}"/>${d == null ? '' : `<path class="n" transform="rotate(${Math.round(d)} 60 60)" d="M60 20l7 19-7-4-7 4z"/><text class="n" x="60" y="68">${from(d)}</text>`}<text x="60" y="13">N</text><text x="111" y="64">E</text><text x="60" y="115">S</text><text x="9" y="64">W</text></svg>` };
function scene(v, big) {
  /* the drawn swell follows the real one: flat at 0.3 m, tallest from 3 m */
  const size = v && v.wave ? Math.min(1, Math.max(.12, (v.wave.h - .1) / 2.9)) : .3, night = v && !v.day;
  return `<div class="sf-scene${night ? ' night' : ''}${big ? ' big' : ''}" style="--swell:${size.toFixed(2)}" aria-hidden="true"><i class="sf-sun"></i><i class="sf-w w3"></i><i class="sf-w w2"></i><i class="sf-w w1"></i>${compass(v)}</div>`;
}
const safe = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const areaText = s => ({ QLD: 'Queensland', NSW: 'New South Wales', VIC: 'Victoria', TAS: 'Tasmania', SA: 'South Australia', WA: 'Western Australia', NT: 'Northern Territory', NZ: 'New Zealand' })[s.area] || s.area;
const tideLine = v => { if (!v.next || !v.next.length) return ''; const n = v.next[0]; return (n.high ? 'Rising' : 'Falling') + ', ' + (n.high ? 'high' : 'low') + ' at ' + clockText(n.t) };

function dayTide(v) {
  if (!v.sea) return '<p>No tide data for this spot.</p>';
  const start = mins(v.today + 'T00:00'), W = 330, H = 170, c = curve(v, start, 1440, W, H, 44, 46);
  const marks = v.turns.filter(p => p.t >= start && p.t <= start + 1440).map(p => {
    const x = Math.min(W - 34, Math.max(34, c.x(p.t))), y = c.y(p.h);
    return `<circle cx="${c.x(p.t).toFixed(1)}" cy="${y.toFixed(1)}" r="4"/><text x="${x.toFixed(1)}" y="${(p.high ? y - 25 : y + 20).toFixed(1)}">${clockText(p.t)}</text><text class="m" x="${x.toFixed(1)}" y="${(p.high ? y - 10 : y + 35).toFixed(1)}">${num(p.h)} m</text>`;
  }).join('');
  const nx = c.x(v.now), ny = v.level == null ? null : c.y(v.level);
  return `<svg class="sf-day" viewBox="0 0 ${W} ${H}" role="img" aria-label="Tides today: ${v.turns.filter(p => p.t >= start && p.t <= start + 1440).map(p => (p.high ? 'high ' : 'low ') + clockText(p.t) + ' ' + num(p.h) + ' metres').join(', ')}"><path class="fill" d="${c.line}L${c.last} ${H}L${c.first} ${H}Z"/><path class="line" d="${c.line}"/>${ny == null ? '' : `<path class="now" d="M${nx.toFixed(1)} 4V${H}"/>`}${marks}${ny == null ? '' : `<circle class="here" cx="${nx.toFixed(1)}" cy="${ny.toFixed(1)}" r="6"/>`}</svg>`;
}

/* ---- the panel ---- */
let at = 0, paused = false, timer = 0, seen = null;
const $s = q => document.querySelector(q);
const link = (u, t) => `<a target="_blank" rel="noopener noreferrer" href="${u}">${t}</a>`;
const LINKS = link('https://beachsafe.org.au/', 'Beachsafe') + link('https://www.dpi.qld.gov.au/initiatives/sharksmart', 'QLD SharkSmart') + link('https://www.sharksmart.nsw.gov.au/sharksmart-app', 'NSW SharkSmart') + link('https://news.google.com/search?hl=en-AU&gl=AU&ceid=AU:en&q=Gold+Coast+shark+alerts', 'Shark news');
const finder = id => `<div class="sf-find"><input id="${id}" type="text" role="combobox" aria-expanded="false" aria-autocomplete="list" aria-controls="${id}List" aria-label="Find a beach" placeholder="Find a beach" autocomplete="off" spellcheck="false"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 6l5 5 5-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg><ul id="${id}List" role="listbox" aria-label="Beaches" hidden></ul></div>`;

function panel() {
  return `<section class="card coast sf" id="sfPanel" aria-label="Surf"><div class="sf-head"><h2>Surf</h2><div class="sf-tabs">${FIVE.map((s, i) => `<button type="button" data-i="${i}" aria-pressed="${i === at}">${s.name}</button>`).join('')}<button type="button" class="sf-pause"></button></div>${finder('sfFind')}</div><div id="sfBody"></div><div class="sf-foot"><div class="chips">${LINKS}</div><p>Model estimates for open water, not for navigation. ${link('https://open-meteo.com/', 'Data by Open-Meteo')}</p></div></section>`;
}
function show() {
  const box = $s('#sfBody'); if (!box) return;
  const s = FIVE[at], v = view(s), held = document.activeElement && document.activeElement.matches('.sf-post');
  for (const b of document.querySelectorAll('.sf-tabs [data-i]')) b.setAttribute('aria-pressed', +b.dataset.i === at);
  const p = $s('.sf-pause');
  p.innerHTML = paused ? '<svg viewBox="0 0 16 16"><path d="M4 2l10 6-10 6z" fill="currentColor"/></svg>' : '<svg viewBox="0 0 16 16"><path d="M3 2h3.5v12H3zM9.5 2H13v12H9.5z" fill="currentColor"/></svg>';
  p.setAttribute('aria-label', paused ? 'Resume cycling through beaches' : 'Pause on this beach'); p.title = p.getAttribute('aria-label');
  const post = `<button type="button" class="sf-post" aria-label="${s.name}, see the week">${scene(v)}<span><b>${s.name}</b><em>${areaText(s)}</em></span><strong>See the week</strong></button>`;
  if (!v) { box.innerHTML = post + `<div class="sf-wait"><p>${failed ? 'The surf forecast did not load. Check the internet connection.' : 'Loading tides and weather'}</p>${failed ? '<button type="button" class="outline" data-retry>Try again</button>' : ''}</div>`; if (held) box.firstChild.focus({ preventScroll: true }); return }
  const a = v.air, d = v.days, k = v.k, old = Date.now() - v.at > 3 * HOUR;
  box.innerHTML = post +
    `<div class="sf-tide"><div class="between"><h3>Tide today</h3><small>${tideLine(v)}</small></div>${dayTide(v)}</div>` +
    `<div class="sf-now"><div class="sf-air">${a ? weatherSymbol(a.code, v.day ? 1 : 0) + `<b>${Math.round(a.t)}°</b><span>${SKY(a.code)}<small>${k == null ? '' : `${Math.round(d.temperature_2m_min[k])}° to ${Math.round(d.temperature_2m_max[k])}°, ${d.precipitation_probability_max[k] ?? '–'}% rain`}</small></span>` : '<span>Weather did not load</span>'}</div><dl>` +
    `<div><dt>Swell</dt><dd>${v.wave ? num(v.wave.h) + ' m' + arrow(v.wave.d) + `<small>${from(v.wave.d)}, ${num(v.wave.p, 0)} s</small>` : '–'}</dd></div>` +
    `<div><dt>Wind</dt><dd>${a ? Math.round(a.w) + ' km/h' + arrow(a.d) + `<small>${from(a.d)}</small>` : '–'}</dd></div>` +
    `<div><dt>Water</dt><dd>${v.water == null ? '–' : Math.round(v.water) + '°'}</dd></div>` +
    `<div><dt>UV max</dt><dd>${k == null || d.uv_index_max[k] == null ? '–' : Math.round(d.uv_index_max[k])}</dd></div></dl>${old ? `<small class="sf-old">Last updated ${new Date(v.at).toLocaleString('en-AU', { weekday: 'short', hour: 'numeric', minute: '2-digit' })}</small>` : ''}</div>`;
  if (held) box.firstChild.focus({ preventScroll: true });
}
let failed = false;
async function refresh() { failed = false; show(); await load(FIVE).catch(() => {}); failed = FIVE.some(s => !mem[s.key]); show() }
function start() {
  const el = $s('#sfPanel'); if (!el) return;
  if (!el.dataset.on) {
    el.dataset.on = 1;
    el.addEventListener('click', e => {
      const t = e.target.closest('[data-i]');
      if (t) { at = +t.dataset.i; paused = true; show() }
      else if (e.target.closest('.sf-pause')) { paused = !paused; show() }
      else if (e.target.closest('.sf-post')) open(FIVE[at]);
      else if (e.target.closest('[data-retry]')) refresh();
    });
    combo($s('#sfFind'));
    /* the drawn waves rest while the panel is off screen */
    if (seen) seen.disconnect();
    seen = new IntersectionObserver(a => el.classList.toggle('rest', !a[0].isIntersecting)); seen.observe(el);
  }
  clearInterval(timer);
  timer = setInterval(() => {
    const p = $s('#sfPanel');
    if (!p || paused || document.hidden || pop.open || p.matches(':hover') || p.querySelector('[aria-expanded=true]')) return;
    at = (at + 1) % FIVE.length; show();
  }, 8000);
  refresh();
}

/* ---- beach search: a drop-down of every built-in beach, or type any place ---- */
function combo(input) {
  const list = document.getElementById(input.id + 'List'); let items = [], on = -1, ask = 0;
  const close = () => { list.hidden = true; on = -1; input.setAttribute('aria-expanded', 'false'); input.removeAttribute('aria-activedescendant') };
  const paint = note => {
    list.innerHTML = items.map((x, i) => `<li role="option" id="${list.id}${i}" data-n="${i}" aria-selected="${i === on}">${x.far ? `Search everywhere for “${safe(x.far)}”` : `<span>${safe(x.name)}</span><small>${safe(x.area)}</small>`}</li>`).join('') + (note ? `<li class="note" role="presentation">${note}</li>` : '');
    list.hidden = false; input.setAttribute('aria-expanded', 'true');
    if (on >= 0) { input.setAttribute('aria-activedescendant', list.id + on); list.children[on].scrollIntoView({ block: 'nearest' }) } else input.removeAttribute('aria-activedescendant');
  };
  const find = () => {
    ask++; const q = input.value.trim().toLowerCase(), hit = ALL.filter(s => (s.name + ' ' + s.area + ' ' + areaText(s)).toLowerCase().includes(q));
    items = q ? hit.sort((a, b) => b.name.toLowerCase().startsWith(q) - a.name.toLowerCase().startsWith(q)) : hit;
    if (q.length > 1) items = items.concat({ far: input.value.trim() });
    on = q && items.length ? 0 : -1; paint();
  };
  const pick = async x => {
    if (!x) return;
    if (!x.far) { input.value = ''; close(); return open(x) }
    const id = ++ask; items = []; on = -1; paint('Searching');
    try {
      const r = await fetch('https://geocoding-api.open-meteo.com/v1/search?count=10&language=en&name=' + encodeURIComponent(x.far), { signal: AbortSignal.timeout(9000) });
      if (!r.ok) throw Error(); const j = await r.json(); if (id !== ask) return;
      const near = t => t.country_code === 'AU' ? 2 : t.country_code === 'NZ' ? 1 : 0;
      items = (j.results || []).sort((a, b) => near(b) - near(a)).map(t => spot(t.name, [t.admin1, t.country].filter(Boolean).join(', '), t.latitude, t.longitude, t.timezone));
      on = items.length ? 0 : -1; paint(items.length ? '' : 'No place by that name. Try the nearest town.');
    } catch { if (id === ask) paint('Search did not load. Check the internet connection.') }
  };
  input.addEventListener('input', find);
  input.addEventListener('click', () => { if (list.hidden) find() });
  input.addEventListener('blur', () => { ask++; close() });
  input.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (list.hidden) return find(); if (items.length) { on = (on + (e.key === 'ArrowDown' ? 1 : on < 0 ? 0 : -1) + items.length) % items.length; paint() } }
    else if (e.key === 'Enter') { e.preventDefault(); if (!list.hidden) pick(items[on]) }
    else if (e.key === 'Escape' && !list.hidden) { e.preventDefault(); e.stopPropagation(); close() }
  });
  list.addEventListener('mousedown', e => { e.preventDefault(); const li = e.target.closest('[data-n]'); if (li) pick(items[+li.dataset.n]) });
}

/* ---- the week popup ---- */
const pop = document.createElement('dialog'); pop.id = 'sfPop'; pop.setAttribute('aria-labelledby', 'sfName');
document.body.append(pop);
pop.addEventListener('click', e => { if (e.target === pop || e.target.closest('.sf-x')) pop.close(); else if (e.target.closest('[data-retry]')) open(chosen); else if (e.target.closest('[data-spot]')) open(EIGHT[+e.target.closest('[data-spot]').dataset.spot]) });
let chosen = null;
async function open(s) {
  chosen = s; week(s, view(s), 'Loading the week'); if (!pop.open) { pop.showModal(); pop.querySelector('.sf-x').focus({ preventScroll: true }) }
  const had = fresh(s);
  if (!had) { await load([s]).catch(() => {}); if (chosen === s && pop.open) week(s, view(s), '') }
}
function week(s, v, wait) {
  const holding = pop.contains(document.activeElement) && document.activeElement !== pop;
  const right = v ? [v.wave && `${num(v.wave.h)} m swell from the ${from(v.wave.d)}`, v.water != null && `water ${Math.round(v.water)}°`, tideLine(v).toLowerCase() && 'tide ' + tideLine(v).toLowerCase()].filter(Boolean).join(', ') : '';
  const tab = holding && document.activeElement.dataset.spot;
  const stats = v ? [['Swell', v.wave && num(v.wave.h) + ' m'], ['Period', v.wave && `${num(v.wave.p, 0)} s ${from(v.wave.d)}`], ['Water', v.water != null && Math.round(v.water) + '°C'], ['Tide', tideLine(v)]].filter(a => a[1]) : [];
  pop.innerHTML = `<div class="sf-top">${scene(v, 1)}<div class="sf-title"><h2 id="sfName">${safe(s.name)}</h2><p>${safe(areaText(s))}</p></div>${right ? `<p class="sf-right">Now: ${right}</p>` : ''}<dl class="sf-stats">${stats.map(([k, t]) => `<div><dt>${k}</dt><dd>${t}</dd></div>`).join('')}</dl><div class="sf-tools">${finder('sfFind2')}<button type="button" class="sf-x">Close</button></div></div><div class="sf-eight">${EIGHT.map((x, i) => `<button type="button" data-spot="${i}" aria-pressed="${x.name === s.name}">${x.name}</button>`).join('')}</div><div class="sf-week">${v ? table(v) : `<div class="sf-wait"><p>${wait || 'The forecast did not load. Check the internet connection.'}</p>${wait ? '' : '<button type="button" data-retry>Try again</button>'}</div>`}</div>`;
  combo(pop.querySelector('#sfFind2'));
  if (holding) pop.querySelector(tab ? `[data-spot="${tab}"]` : '.sf-x').focus({ preventScroll: true });
  if (v && v.sea) hover(v);
}
function table(v) {
  const t0 = mins(v.today + 'T00:00'), days = [...Array(7)].map((_, i) => new Date((t0 + i * 1440) * 6e4).toISOString().slice(0, 10));
  const k = days.map(d => v.days ? v.days.time.indexOf(d) : -1), D = (f, i) => k[i] < 0 ? null : v.days[f][k[i]];
  const hour = (src, f, i, h) => { if (!src) return null; const n = src.time.indexOf(days[i] + 'T' + h); return n < 0 ? null : src[f][n] };
  const span = (f, i) => { if (!v.mh) return null; const a = v.mh.time.map((t, n) => t.startsWith(days[i]) ? v.mh[f][n] : null).filter(n => n != null); return a.length ? [Math.min(...a), Math.max(...a)] : null };
  const row = (name, f) => `<tr><th scope="row">${name}</th>${days.map((_, i) => `<td>${f(i) || '–'}</td>`).join('')}</tr>`;
  const tops = days.map((_, i) => (span('wave_height', i) || [0, 0])[1]), best = Math.max(...tops) > 0 ? tops.indexOf(Math.max(...tops)) : -1;
  const wind = h => i => { const n = hour(v.wh, 'wind_speed_10m', i, h), d = hour(v.wh, 'wind_direction_10m', i, h); return n == null ? '' : `<b>${Math.round(n)}</b> km/h <span class="sf-dir">${arrow(d)}${from(d)}</span>` };
  const W = 1050, H = 200; let sea = '<td colspan="7" class="sf-none">No tide or swell data here. Pick a spot on the open coast.</td>';
  if (v.sea) {
    const c = curve(v, t0, 7 * 1440, W, H, 50, 56), end = t0 + 7 * 1440;
    sea = `<td colspan="7" class="sf-sea"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Tides for the week. ${days.map((d, i) => new Date(d + 'T12:00:00Z').toLocaleDateString('en-AU', { weekday: 'long', timeZone: 'UTC' }) + ': ' + v.turns.filter(p => p.t >= t0 + i * 1440 && p.t < t0 + (i + 1) * 1440).map(p => (p.high ? 'high ' : 'low ') + clockText(p.t) + ' ' + num(p.h) + ' metres').join(', ')).join('. ')}"><path class="deep" d="${c.line}L${c.last} ${H}L${c.first} ${H}Z"/><path class="foam" d="${c.line}"/>${days.slice(1).map((_, i) => `<path class="cut" d="M${(i + 1) * 150} 0V${H}"/>`).join('')}${place(v.turns.filter(p => p.t >= t0 && p.t < end), c, W).map(({ p, x }) => { const y = c.y(p.h); return `<text class="${p.high ? 'hi' : 'lo'}" x="${x.toFixed(1)}" y="${(p.high ? y - 27 : y + 22).toFixed(1)}">${clockText(p.t)}</text><text class="m" x="${x.toFixed(1)}" y="${(p.high ? y - 11 : y + 37).toFixed(1)}">${num(p.h)} m</text>` }).join('')}${v.level == null ? '' : `<circle class="here" cx="${c.x(v.now).toFixed(1)}" cy="${c.y(v.level).toFixed(1)}" r="6"/>`}<g class="aim" visibility="hidden"><path d="M0 0V${H}"/><circle r="5"/></g></svg><output class="sf-tip" hidden></output></td>`;
  }
  return `<table><thead><tr><td></td>${days.map((d, i) => `<th scope="col"${i === best ? ' class="best" title="Biggest swell this week"' : ''}>${i ? new Date(d + 'T12:00:00Z').toLocaleDateString('en-AU', { weekday: 'short', timeZone: 'UTC' }) : 'Today'}<small>${new Date(d + 'T12:00:00Z').toLocaleDateString('en-AU', { day: 'numeric', month: 'short', timeZone: 'UTC' })}</small></th>`).join('')}</tr></thead><tbody>
<tr class="sf-searow"><th scope="row">Tide</th>${sea}</tr>
${row('Weather', i => { const c = D('weather_code', i); return c == null ? '' : `<span class="sf-wx" title="${SKY(c)}">${weatherSymbol(c, 1)}<span><b>${Math.round(D('temperature_2m_max', i))}°</b> ${Math.round(D('temperature_2m_min', i))}°</span></span><small>${D('precipitation_probability_max', i) ?? '–'}% rain</small>` })}
${row('Swell', i => { const a = span('wave_height', i), d = hour(v.mh, 'wave_direction', i, '12:00'), p = hour(v.mh, 'wave_period', i, '12:00'); return a ? `<b>${num(a[0]) === num(a[1]) ? num(a[0]) : num(a[0]) + ' to ' + num(a[1])}</b> m<small><span class="sf-dir">${arrow(d)}${from(d)}</span> ${num(p, 0)} s apart</small>` : '' })}
${row('Wind 9 am', wind('09:00'))}${row('Wind 3 pm', wind('15:00'))}
${row('UV max', i => { const u = D('uv_index_max', i); return u == null ? '' : `<b>${Math.round(u)}</b>` })}
${row('Sun', i => D('sunrise', i) ? hm(D('sunrise', i)) + '<br>' + hm(D('sunset', i)) : '')}
</tbody></table><div class="sf-note"><p>Times are local to the beach. Tide heights are approximate and count from about the lowest tide. Swell is for open water, not breaking waves at the sand.<span class="sf-bestnote"> The highlighted day has the week’s biggest swell.</span></p><p>Not for navigation. Check patrols and closures before you go. ${LINKS} ${link('https://open-meteo.com/', 'Data by Open-Meteo')}</p></div>`;
}
/* keeps labels inside the chart and off each other at its two ends */
function place(turns, c, W) {
  const out = turns.map(p => ({ p, x: Math.min(W - 32, Math.max(32, c.x(p.t))) }));
  for (const high of [true, false]) {
    const a = out.filter(o => o.p.high === high);
    for (let i = 1; i < a.length; i++) if (a[i].x - a[i - 1].x < 64 && a[i - 1].x < 200) a[i].x = a[i - 1].x + 64;
    for (let i = a.length - 1; i > 0; i--) if (a[i].x - a[i - 1].x < 64) a[i - 1].x = a[i].x - 64;
  }
  return out;
}
/* reading any point on the week's curve */
function hover(v) {
  const td = pop.querySelector('.sf-sea'); if (!td) return;
  const svg = td.querySelector('svg'), aim = svg.querySelector('.aim'), tip = td.querySelector('output'), t0 = mins(v.today + 'T00:00'), c = curve(v, t0, 10080, 1050, 200, 50, 56);
  td.addEventListener('pointermove', e => {
    const r = svg.getBoundingClientRect(), f = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), t = t0 + f * 10080, h = levelAt(v.sea, t); if (h == null) return;
    aim.setAttribute('visibility', 'visible'); aim.setAttribute('transform', `translate(${f * 1050} 0)`); aim.querySelector('circle').setAttribute('cy', c.y(h));
    tip.hidden = false; tip.style.left = Math.min(91, Math.max(9, f * 100)) + '%';
    tip.innerHTML = `<b>${num(h)} m</b> ${new Date(t * 6e4).toLocaleDateString('en-AU', { weekday: 'short', timeZone: 'UTC' })} ${clockText(t)}`;
  });
  td.addEventListener('pointerleave', () => { aim.setAttribute('visibility', 'hidden'); tip.hidden = true });
}

/* ---- looks ---- */
const tile = (fill, foam) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='240' height='80' viewBox='0 0 240 80' preserveAspectRatio='none'><path fill='${fill}' d='M0 46C62 46 84 6 132 6c26 0 38 17 26 26-3-9-19-10-22 2-4 15 40 12 104 12v34H0z'/><path fill='none' stroke='${foam}' stroke-width='3.5' stroke-linecap='round' d='M44 36C74 20 94 6 132 6c26 0 38 17 26 26-3-9-19-10-22 2'/></svg>`)}")`;
const css = document.createElement('style');
css.textContent = `
@font-face{font-family:Shrikhand;src:url(data:font/woff2;base64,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) format('woff2')}
.card.sf{overflow:visible;position:relative;padding:18px 20px}
.sf-head{display:flex;align-items:center;gap:18px;flex-wrap:wrap;margin-bottom:14px}
.sf-tabs{display:flex;flex-wrap:wrap;gap:4px;flex:1}
.sf-tabs button{padding:8px 13px;font-size:14px;color:var(--mut);border-radius:9px}
.sf-tabs [aria-pressed=true]{background:rgba(var(--tone),.17);color:inherit}
.sf-pause svg{width:13px;height:13px}
.sf-find{position:relative;width:min(290px,100%)}
.sf-find input{width:100%;height:42px;padding:0 38px 0 14px;font-size:15px}
.sf-find>svg{position:absolute;right:13px;top:14px;width:14px;height:14px;pointer-events:none;color:var(--mut)}
.sf-find ul{position:absolute;z-index:30;top:46px;left:0;right:0;max-height:264px;overflow:auto;margin:0;padding:5px;list-style:none;border-radius:11px;border:1px solid #f3dfb455;background:#062f3a;color:#eaf6ef;box-shadow:0 14px 34px #0009;text-align:left}
.sf-find li{display:flex;justify-content:space-between;align-items:baseline;gap:12px;padding:8px 10px;border-radius:7px;font-size:15px;cursor:pointer}
.sf-find li small{color:#a9ccc9;font-size:13px;text-align:right}
.sf-find li:hover{background:#ffffff14}.sf-find li[aria-selected=true]{background:#ffb43b;color:#2b1a02}.sf-find li[aria-selected=true] small{color:#4d3104}
.sf-find li.note{cursor:default;color:#a9ccc9;background:none}
#sfBody{display:grid;grid-template-columns:minmax(260px,1fr) minmax(360px,1.55fr) minmax(280px,1.05fr);gap:22px;min-height:204px}
.sf-post,.sf-post:hover{position:relative;overflow:hidden;display:block;min-height:204px;padding:0;border-radius:13px;text-align:left;color:#fff6e2;background:#0b6a78}
.sf-post>span{position:absolute;left:18px;top:14px;right:18px;color:#3d1a10}
.sf-post b{display:block;font:400 31px/1.08 Shrikhand,Georgia,serif;letter-spacing:0}
.sf-post em{font-style:normal;font-weight:600;font-size:14px}
.sf-post .night~span{color:#ffe9bd}
.sf-post strong{position:absolute;left:18px;bottom:13px;font-size:14px;line-height:1;color:#2b1a02;background:#ffb43b;border-radius:8px;padding:8px 11px}
.sf-post:hover strong{background:#ffc768}
.sf-post:focus-visible,.sf-tabs button:focus-visible,#sfPop :focus-visible{outline:3px solid #ffb43b;outline-offset:2px}
.sf-scene{position:absolute;inset:0;overflow:hidden;background:linear-gradient(#ffd27a 0 26%,#ffbf62 26% 46%,#fba557 46% 62%,#f58a55 62% 94%,#06485a 94%)}
.sf-scene.night{background:linear-gradient(#0d2145 0 26%,#17305a 26% 46%,#26406c 46% 62%,#3a507b 62% 94%,#053643 94%)}
.sf-sun{position:absolute;right:9%;top:22%;height:74%;aspect-ratio:1;border-radius:50%;background:repeating-linear-gradient(#e8503a 0 13%,#e8503a 13% 15%,transparent 15% 18%)}
.night .sf-sun{background:#f6e7c1;height:32%;top:14%}
.sf-w{position:absolute;left:-240px;right:-240px;bottom:0;height:calc(34px + 74px*var(--swell));background-size:240px 100%;background-repeat:repeat-x;animation:sfRoll 16s linear infinite;will-change:transform}
.w1{background-image:${tile('#06485a', '#eaf6ef')};height:calc(26px + 56px*var(--swell))}
.w2{background-image:${tile('#0b6f7e', '#bfe6df')};bottom:12px;animation-duration:23s;animation-direction:reverse;scale:-1 1}
.w3{background-image:${tile('#2c9a9c', '#d9f1e4')};bottom:28px;animation-duration:31s}
.night .w3{filter:brightness(.62)}.night .w2{filter:brightness(.7)}.night .w1{filter:brightness(.75)}
.sf-scene.big .sf-w{height:calc(40px + 96px*var(--swell));background-size:320px 100%;left:-320px;right:-320px;animation-name:sfRollBig}
.sf-scene.big .w1{height:calc(48px + 62px*var(--swell))}.sf-scene.big .w2{bottom:18px}.sf-scene.big .w3{bottom:36px}
.sf-scene.big .sf-sun{right:34%;top:14%}.sf-scene.big.night .sf-sun{height:36%}
@keyframes sfRoll{to{transform:translateX(240px)}}@keyframes sfRollBig{to{transform:translateX(320px)}}
.rest .sf-w{animation-play-state:paused}
.sf h3{margin:0;font-size:15px;font-weight:600}
.sf-tide{min-width:0}
.sf-day{display:block;width:100%;height:auto;margin-top:8px;overflow:hidden;border-radius:0 0 10px 10px}
.sf-day .fill{fill:rgba(var(--tone),.16)}.sf-day .line{fill:none;stroke:var(--mint);stroke-width:2.4}
.sf-day circle{fill:var(--mint)}.sf-day .here{fill:#ffb43b;stroke:#1a1206;stroke-width:2}.sf-day .now{stroke:#ffb43b;stroke-width:1.5;stroke-dasharray:3 4}
.sf-day text{fill:currentColor;font-size:14px;font-weight:600;text-anchor:middle}.sf-day text.m{fill:var(--mut);font-weight:400;font-size:13px}
.sf-now{align-self:center;min-width:0}
.sf-air{display:flex;align-items:center;gap:13px;font-size:15px}.sf-air>svg{width:38px;height:38px}.sf-air b{font-size:38px;letter-spacing:-1.2px}.sf-air small{display:block}
.sf-now dl{display:grid;grid-template-columns:1.25fr 1fr;gap:12px 18px;margin:16px 0 0}
.sf-now dt{color:var(--mut);font-size:14px}.sf-now dd{margin:2px 0 0;font-size:18px;font-weight:600;display:flex;align-items:center;gap:7px;white-space:nowrap}.sf-now dd small{font-weight:400}
.sf-arrow{width:13px;height:13px;flex:none}
.sf-old{display:block;margin-top:10px}
.sf-foot{display:flex;justify-content:space-between;align-items:center;gap:14px 24px;flex-wrap:wrap;margin-top:16px}.sf-foot .chips{margin:0}.sf-foot p{margin:0}
.sf-wait{grid-column:2/-1;align-self:center;display:flex;align-items:center;gap:16px}
@media(max-width:1150px){#sfBody{grid-template-columns:1fr 1.4fr}.sf-now{grid-column:1/-1;width:100%}.sf-now dl{grid-template-columns:repeat(4,auto)}}
@media(max-width:760px){#sfBody{grid-template-columns:1fr}.sf-wait{grid-column:1}.sf-now dl{grid-template-columns:1fr 1fr}.sf-find{width:100%}}

:root #sfPop{width:min(1180px,95vw);max-width:none;max-height:95vh;padding:0;border:0;border-radius:20px;overflow:auto;background:#053642;color:#eaf6ef;box-shadow:0 30px 90px #000a;color-scheme:dark}
#sfPop::backdrop{background:#02141bcc;backdrop-filter:blur(5px)}
#sfPop[open]{animation:sfUp .5s cubic-bezier(.2,.8,.2,1)}
@keyframes sfUp{from{transform:translateY(60px);opacity:0}}
.sf-top{position:relative;height:178px;z-index:2}
#sfPop .sf-right{position:absolute;left:30px;right:30px;bottom:5px;margin:0;font-size:16px;font-weight:600;color:#fff}
.sf-top>.sf-scene{border-radius:20px 20px 0 0}
.sf-title{position:absolute;left:30px;top:16px;max-width:66%;color:#3d1a10;display:flex;align-items:baseline;flex-wrap:wrap;gap:0 16px}
.sf-title h2{font:400 clamp(34px,4.6vw,58px)/1.02 Shrikhand,Georgia,serif;letter-spacing:0;margin:0}
.sf-title p{color:inherit;margin:4px 0 0;font-size:16px;font-weight:600}
.night~.sf-title{color:#ffe9bd}
.sf-tools{position:absolute;right:20px;top:20px;display:flex;gap:9px;align-items:start}
#sfPop .sf-find{width:230px}
#sfPop .sf-find input{background:#053642;border:1px solid #053642;color:#eaf6ef}#sfPop .sf-find input::placeholder{color:#b9d8d5;opacity:1}#sfPop .sf-find>svg{color:#eaf6ef}
#sfPop .sf-x,#sfPop [data-retry]{height:42px;padding:0 17px;background:#eaf6ef;color:#053642;font-size:15px}
#sfPop .sf-x:hover,#sfPop [data-retry]:hover{background:#fff}
.sf-week{padding:0 22px 20px;background:linear-gradient(#06485a,#053642 220px);overflow-x:auto}
#sfPop .sf-wait{min-height:260px;justify-content:center}#sfPop p{color:#cfe6e2}
#sfPop .sf-title p{color:inherit}
.sf-week table{width:100%;min-width:940px;table-layout:fixed;border-collapse:collapse;font-size:15px;font-variant-numeric:tabular-nums}
.sf-week thead td{width:92px}
.sf-week th[scope=col]{padding:8px 8px 6px;font-size:18px;font-weight:700;text-align:center}
.sf-week th small{display:block;font-weight:400}
.sf-week small{color:#b4d3cf;font-size:13px;line-height:1.35}
.sf-week th[scope=row]{text-align:left;font-weight:600;color:#ffd48a;font-size:14px;padding-right:6px}
.sf-week tbody tr:not(.sf-searow){border-top:1px solid #ffffff1c}
.sf-week tbody td{text-align:center;padding:7px 5px;line-height:1.4;vertical-align:middle}
.sf-week td b{font-weight:700;color:#fff}.sf-week td small{display:block}
.sf-week tbody td:nth-child(2):not([colspan]){background:#ffffff0d}
#sfPop .sf-sea{position:relative;padding:0}
.sf-sea svg{display:block;width:100%;height:auto;overflow:hidden}
.sf-sea .deep{fill:#1b8f96;fill-opacity:.62}.sf-sea .foam{fill:none;stroke:#eaf6ef;stroke-width:3.5;stroke-linecap:round}
.sf-sea .cut{stroke:#ffffff26}
.sf-sea text{text-anchor:middle;font-size:14px;font-weight:700;fill:#fff}.sf-sea .hi{fill:#ffe3a8}.sf-sea text.m{font-weight:400;font-size:13px;fill:#d5ebe7}
.sf-sea .here{fill:#ffb43b;stroke:#053642;stroke-width:2.5}
.sf-sea .aim path{stroke:#fff;stroke-opacity:.7}.sf-sea .aim circle{fill:#fff}
.sf-tip{position:absolute;top:2px;transform:translateX(-50%);white-space:nowrap;background:#eaf6ef;color:#053642;border-radius:8px;padding:5px 10px;font-size:14px;pointer-events:none}.sf-tip[hidden]{display:none}.sf-week td .sf-tip b{color:inherit}
.sf-wx{display:inline-flex;align-items:center;gap:8px}.sf-wx svg{width:25px;height:25px}
.sf-dir{white-space:nowrap}.sf-dir .sf-arrow{display:inline-block;vertical-align:-1px;margin:0 4px 0 2px}
.sf-week .sf-none{padding:44px 0}
.sf-note{margin-top:14px;border-top:1px solid #ffffff1c;padding-top:12px}.sf-note p{font-size:14px;margin:0 0 5px}
.sf-note a{color:#ffd48a;margin-right:12px;white-space:nowrap}
@media(min-width:2200px){:root #sfPop{max-height:74vh}}
@media(max-width:820px){.sf-top{height:280px}#sfPop .sf-right{left:20px;right:20px;font-size:14px}.sf-scene.big .sf-sun{right:9%;height:50%;top:24%}.sf-title{top:76px;max-width:88%;left:20px}.sf-tools{left:20px;justify-content:space-between}}
@media(prefers-reduced-motion:reduce){.sf-w,#sfPop[open]{animation:none}}
`;
document.head.append(css);
return { panel, start, open, spots: ALL, five: FIVE, view, load, scene, tideLine, num, from, arrow, SKY };
})();
