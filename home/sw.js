/* Newest copy first, saved copy when there is no signal. Only ever touches its own caches: the Bills app shares this address. */
const CACHE = 'dash-v1';
const FILES = ['./', 'index.html', 'boot.js', 'app.css', 'phone.css', 'surf-themes.css', 'fonts.css', 'bills.js', 'surf.js', 'app.js', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png',
  'dawn.jpg', 'pacific.jpg', 'glasshouse.jpg', 'salt.jpg', 'radar.svg', 'dawn-preview.jpg', 'pacific-preview.jpg', 'glasshouse-preview.jpg', 'salt-preview.jpg', 'radar-preview.jpg'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES))); self.skipWaiting() });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('dash-') && n !== CACHE).map(n => caches.delete(n)))).then(() => self.clients.claim())) });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith((async () => {
    const c = await caches.open(CACHE), key = e.request.mode === 'navigate' ? 'index.html' : e.request;
    try {
      const r = await fetch(e.request, { signal: AbortSignal.timeout(6000) });
      if (r.ok) e.waitUntil(c.put(key, r.clone()));
      return r;
    } catch (x) { const r = await c.match(key); if (r) return r; throw x }
  })());
});
