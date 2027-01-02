// Sparar appen och kartrutor du har tittat på, så att den startar även utan täckning
const APP = 'stigkarta-app-v52', TILES = 'stigkarta-rutor-v1', OFF = 'stigkarta-offline-v1', MAX_TILES = 6000;
const SHELL = ['./', 'index.html', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png',
  'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css',
  'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js',
  'https://cdn.jsdelivr.net/npm/leaflet-rotate@0.2.8/dist/leaflet-rotate.js'];
self.addEventListener('install', e => { e.waitUntil(caches.open(APP).then(c => c.addAll(SHELL))); self.skipWaiting(); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n !== APP && n !== TILES && n !== OFF).map(n => caches.delete(n)))));
  self.clients.claim();
});
const isTile = u => /tile\.openstreetmap|opentopomap|arcgisonline|opensnowmap|waymarkedtrails|elevation-tiles-prod|api\.lantmateriet\.se/.test(u);
async function trim(c) {
  const keys = await c.keys();
  for (let i = 0; i < keys.length - MAX_TILES; i++) await c.delete(keys[i]);
}
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET') return; // Overpass-anrop går alltid direkt till nätet
  if (isTile(r.url)) {
    e.respondWith(caches.open(TILES).then(async c => {
      const hit = (await caches.open(OFF).then(o => o.match(r.url))) || await c.match(r);
      const net = fetch(r).then(res => { if (res.ok || res.type === 'opaque') { c.put(r, res.clone()); trim(c); } return res; }).catch(() => hit);
      return hit || net;
    }));
    return;
  }
  const same = r.url.startsWith(self.location.origin);
  e.respondWith((same ? fetch(r.url, {cache:'no-cache'}) : fetch(r)).then(res => {
    if (res.ok && (r.url.startsWith(self.location.origin) || (r.url.includes('cdnjs') || r.url.includes('cdn.jsdelivr.net')))) caches.open(APP).then(c => c.put(r, res.clone()));
    return res;
  }).catch(() => caches.match(r).then(m => m || caches.match('index.html'))));
});
