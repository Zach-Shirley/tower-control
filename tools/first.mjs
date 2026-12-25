// What a new player sees: node tools/first.mjs -> shots/first.png (four phone screens side by side)
import { open } from './browser.mjs'; const t = await open(5872), p = await t.page('phone'); const snap = n => p.screenshot({ path: `shots/first-${n}.png` });
await p.evaluate(() => { tower.data().set.sound = false; }); await p.tap('.port'); await p.waitForFunction('tower.g.planes[0] && tower.g.planes[0].born < tower.g.t - 4'); await p.waitForTimeout(1300); await snap(1);
await p.evaluate(() => { tower.data().seen.land = 1; tower.start(0, 1); }); await p.waitForFunction("tower.g.planes.some(o => o.state === 'hold' && o.clock > 3)"); await p.waitForTimeout(1200); await snap(2);
await p.tap('#pause'); await p.tap('[data-how]'); await p.waitForTimeout(200); await snap(3); await p.tap('[data-ok]'); await p.tap('[data-set]'); await p.waitForTimeout(200); await snap(4); console.log(t.errors.filter(e => !/404/.test(e))); await t.end();
