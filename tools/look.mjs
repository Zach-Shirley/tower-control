// Pictures of the game: node tools/look.mjs 'phone:0:2:60,desktop:3:1:70,phone:home'  -> shots/
import { open, drive } from './browser.mjs'; const t = await open(5871), jobs = (process.argv[2] || 'phone:home,phone:0:2:60,desktop:0:2:60').split(','), pages = {};
for (const j of jobs) { const [size, a, s, secs] = j.split(':'), p = pages[size] ??= await t.page(size); if (a === 'home') { await p.waitForTimeout(700); await p.screenshot({ path: `shots/${size}-home.png` }); continue; }
  await p.evaluate(([a, s]) => { Object.assign(tower.data().seen, { land: 1, depart: 1, heavy: 1, heli: 1, wind: 1, strong: 1, storm: 1, fog: 1, plow: 1 }); tower.start(a, s); tower.freeze(true); }, [+a, +s]); console.log(j, JSON.stringify(await drive(p, +secs))); await p.waitForTimeout(800); await p.screenshot({ path: `shots/${size}-${a}-${s}.png` }); }
console.log('errors', t.errors.filter((e, i, l) => l.indexOf(e) === i)); await t.end();
