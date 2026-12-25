// Writes sw.js, which keeps the game for offline play. Run it before every release: node tools/sw.mjs
import fs from 'node:fs'; import { createHash } from 'node:crypto'; import { fileURLToPath } from 'node:url';
const dir = d => fs.readdirSync(d).sort().map(f => `${d}/${f}`), big = dir('art').filter(f => /^art\/[a-z]+(-w)?\.jpg$/.test(f)), core = ['index.html', 'style.css', 'icon.svg', ...dir('src').filter(f => f.endsWith('.js')), ...dir('fonts').filter(f => f.endsWith('.ttf')), ...dir('art').filter(f => /\.png$|-card\.jpg$/.test(f))];
const hash = l => { const h = createHash('sha256'); for (const f of l) h.update(f).update(fs.readFileSync(f)); return h.digest('hex').slice(0, 10); };
export const text = () => `// Written by tools/sw.mjs. Keeps the game for offline play.
// The code is one matched set, so an update shows on the visit after it is downloaded. Landscapes are kept as they are used.
const SCOPE = new URL('./', self.location).href, PREFIX = 'tower-control:' + new URL(SCOPE).pathname + ':', CORE = PREFIX + 'core-${hash(core)}', LAND = PREFIX + 'land-${hash(big)}';
const FILES = ${JSON.stringify(['./', ...core])}.map(f => new URL(f, SCOPE).href), BIG = new Set(${JSON.stringify(big)}.map(f => new URL(f, SCOPE).href));
self.addEventListener('install', e => e.waitUntil(caches.open(CORE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(l => Promise.all(l.filter(k => k.startsWith(PREFIX) && k !== CORE && k !== LAND).map(k => caches.delete(k)))).then(() => self.clients.claim())));
async function big(request, url, e) { const c = await caches.open(LAND), hit = await c.match(url); if (hit) return hit; const r = await fetch(request); if (r.ok) e.waitUntil(c.put(url, r.clone()).catch(() => {})); return r; }
self.addEventListener('fetch', e => {
  const url = e.request.url.split(/[?#]/)[0]; if (e.request.method !== 'GET' || !url.startsWith(SCOPE)) return;
  if (BIG.has(url)) e.respondWith(big(e.request, url, e)); else e.respondWith(caches.open(CORE).then(c => c.match(url)).then(hit => hit || fetch(e.request)));
});
`;
if (process.argv[1] === fileURLToPath(import.meta.url)) { fs.writeFileSync('sw.js', text()); console.log('sw.js', core.length, 'files,', big.length, 'landscapes'); }
