// Offline play. Off on this PC's test address, where old copies would get in the way; add ?offline to try it there.
import { AIRPORTS } from './airports.js';
const local = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
if ('serviceWorker' in navigator && (!local || location.search.includes('offline'))) navigator.serviceWorker.register('sw.js').then(() => navigator.serviceWorker.ready).then(async () => {
  if (navigator.connection?.saveData) return; if (!navigator.serviceWorker.controller) await new Promise(r => navigator.serviceWorker.addEventListener('controllerchange', r, { once: true }));
  await new Promise(r => setTimeout(r, 4000)); const wide = innerWidth > innerHeight * 1.05 ? ['-w', ''] : ['', '-w']; // the way the screen is held comes first, one picture at a time
  for (const w of wide) for (const a of AIRPORTS) { await (await fetch(`art/${a.id}${w}.jpg`, { priority: 'low' })).blob(); } document.documentElement.dataset.offline = 'ready';
}).catch(() => { /* the game works without it */ });
