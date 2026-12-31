// Written by tools/sw.mjs. Keeps the game for offline play.
// The code is one matched set, so an update shows on the visit after it is downloaded. Landscapes are kept as they are used.
const SCOPE = new URL('./', self.location).href, PREFIX = 'tower-control:' + new URL(SCOPE).pathname + ':', CORE = PREFIX + 'core-e5d85f9fcd', LAND = PREFIX + 'land-37507d761c';
const FILES = ["./","index.html","style.css","icon.svg","src/airports.js","src/audio.js","src/draw.js","src/grow.js","src/line.js","src/main.js","src/offline.js","src/sim.js","src/store.js","fonts/B612-Bold.ttf","fonts/B612-Regular.ttf","art/fjord-card.jpg","art/harbour-card.jpg","art/heavy.png","art/heli.png","art/island-card.jpg","art/jet.png","art/meadow-card.jpg","art/mesa-card.jpg","art/prop.png","art/rivers-card.jpg"].map(f => new URL(f, SCOPE).href), BIG = new Set(["art/fjord-w.jpg","art/fjord.jpg","art/harbour-w.jpg","art/harbour.jpg","art/island-w.jpg","art/island.jpg","art/meadow-w.jpg","art/meadow.jpg","art/mesa-w.jpg","art/mesa.jpg","art/rivers-w.jpg","art/rivers.jpg"].map(f => new URL(f, SCOPE).href));
self.addEventListener('install', e => e.waitUntil(caches.open(CORE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(l => Promise.all(l.filter(k => k.startsWith(PREFIX) && k !== CORE && k !== LAND).map(k => caches.delete(k)))).then(() => self.clients.claim())));
async function big(request, url, e) { const c = await caches.open(LAND), hit = await c.match(url); if (hit) return hit; const r = await fetch(request); if (r.ok) e.waitUntil(c.put(url, r.clone()).catch(() => {})); return r; }
self.addEventListener('fetch', e => {
  const url = e.request.url.split(/[?#]/)[0]; if (e.request.method !== 'GET' || !url.startsWith(SCOPE)) return;
  if (BIG.has(url)) e.respondWith(big(e.request, url, e)); else e.respondWith(caches.open(CORE).then(c => c.match(url)).then(hit => hit || fetch(e.request)));
});
