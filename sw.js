// Svetainės failų talpykla telefone ir kompiuteryje: antrą kartą svetainė atsidaro beveik akimirksniu, įdiegta programėlė – ir be ryšio.
// Puslapis (index.html) – visada pirmiausia iš interneto (nauja versija pasiekiama iškart); versijuoti failai (?v=) – iš talpyklos;
// bibliotekos (vendor/), ribų duomenys (data/*.js), ikonos – iš talpyklos, fone atnaujinant. Žemėlapio plytelės ir dideli duomenys netalpinami.
const CACHE = 'ltz-1';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));
const swr = async (req) => {
  const c = await caches.open(CACHE), hit = await c.match(req);
  const net = fetch(req).then(r => { if (r.ok && r.type === 'basic') c.put(req, r.clone()); return r; }).catch(() => hit);
  return hit || net;
};
const cacheFirst = async (req, url) => {
  const c = await caches.open(CACHE), hit = await c.match(req); if (hit) return hit;
  const r = await fetch(req);
  if (r.ok && r.type === 'basic') {
    await c.put(req, r.clone());
    // senos to paties failo versijos (kitas ?v=) – išmetamos
    for (const k of await c.keys()) { const u = new URL(k.url); if (u.pathname === url.pathname && u.search !== url.search) c.delete(k); }
  }
  return r;
};
const netFirst = async (req) => {
  const c = await caches.open(CACHE);
  try { const r = await fetch(req); if (r.ok) c.put(req, r.clone()); return r; }
  catch (e) { const hit = await c.match(req, { ignoreSearch: true }); if (hit) return hit; throw e; }
};
self.addEventListener('fetch', e => {
  const req = e.request; if (req.method !== 'GET' || req.headers.has('range')) return;
  const url = new URL(req.url); if (url.origin !== location.origin) return;
  const p = url.pathname;
  if (req.mode === 'navigate') return e.respondWith(netFirst(req));
  if (/\.(pmtiles|pbf|laz|zip|tif)$/.test(p) || /\.json\.gz$/.test(p) || p.startsWith('/data/') && !/\.js$/.test(p)) return;   // dideli duomenys – ne
  if (url.searchParams.has('v') && /\.(js|css)$/.test(p)) return e.respondWith(cacheFirst(req, url));
  if (p.startsWith('/vendor/') || /^\/data\/[^/]+\.js$/.test(p) || p.startsWith('/ikonos/') || p.endsWith('.webmanifest')) return e.respondWith(swr(req));
});
