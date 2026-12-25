// Real browser checks with real touches and mouse drags. Muted.  node tests/browser.mjs phone | desktop | side
import assert from 'node:assert/strict'; import { open, drive } from '../tools/browser.mjs';
const size = process.argv[2] || 'phone', touch = size !== 'desktop', t = await open({ phone: 5881, desktop: 5882, side: 5883 }[size], 170), p = await t.page(size), ok = [], say = s => { ok.push(s); console.log('ok', size, s); };
const cdp = await p.context().newCDPSession(p), at = (x, y) => p.evaluate(([x, y]) => tower.view.toScreen(x, y), [x, y]);
async function drag(pts, id = 1) { // field points; a real touch or a real mouse
  const s = []; for (const [x, y] of pts) s.push(await at(x, y)); const mid = []; s.forEach((q, i) => { if (!i) return mid.push(q); const o = s[i - 1]; for (let k = 1; k <= 6; k++) mid.push({ x: o.x + (q.x - o.x) * k / 6, y: o.y + (q.y - o.y) * k / 6 }); });
  if (touch) { const T = q => [{ x: q.x, y: q.y, id }]; await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: T(mid[0]) }); for (const q of mid.slice(1)) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: T(q) }); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); }
  else { await p.mouse.move(mid[0].x, mid[0].y); await p.mouse.down(); for (const q of mid.slice(1)) await p.mouse.move(q.x, q.y); await p.mouse.up(); }
}
const press = s => touch ? p.tap(s) : p.click(s), wide = () => p.evaluate(() => [document.documentElement.scrollWidth, innerWidth]);
try {
  await p.evaluate(() => { tower.data().set.sound = false; });
  let [a, b] = await wide(); assert.ok(a <= b); assert.equal(await p.locator('.port').count(), 6); assert.equal(await p.locator('.port:not([disabled])').count(), 1); say('home fits, one airport open');
  await press('.port[data-i="0"]'); await p.waitForFunction('tower.g && tower.g.planes.length > 0 && tower.g.planes[0].x > 60 && tower.g.planes[0].x < 840 && tower.g.planes[0].y > 60 && tower.g.planes[0].y < 1440', null, { polling: 100 }); say('one tap starts the first shift');
  let q = await p.evaluate(() => { const o = tower.g.planes[0], e = tower.g.runways[0].ends[tower.g.runways[0].active]; return { id: o.id, x: o.x, y: o.y, a: o.a, ex: e.x, dx: e.dx, ey: e.y }; });
  const back = q.ex - q.dx * 235, near = Math.abs(q.x - back) < 200 && (q.x - q.ex) * q.dx < -150; await drag([[q.x, q.y], ...(near ? [] : [[back, q.ey + (q.y < q.ey ? -150 : 150)]]), [q.ex - q.dx * 170, q.ey], [q.ex - q.dx * 90, q.ey]]);
  assert.ok(await p.evaluate(id => !!tower.g.find(id)?.land, q.id), 'line did not snap to the runway'); say('a drawn line snaps to the runway');
  await p.evaluate(() => tower.advance(45)); assert.ok(await p.evaluate('tower.g.landed') >= 1); say('the plane lands');
  await press('#pause'); let n = await p.evaluate('tower.g.t'); await p.waitForTimeout(500); assert.equal(await p.evaluate('tower.g.t'), n); await press('[data-go]'); await p.waitForFunction(n => tower.g.t > n, n); say('pause and resume');
  await press('#fast'); assert.equal(await p.getAttribute('#fast', 'aria-pressed'), 'true'); await press('#fast'); say('double speed button');
  for (let i = 0; i < 40 && !(await p.evaluate('tower.g.over')); i++) await drive(p, 15, 'good'); assert.ok(await p.evaluate('tower.g.won'), 'shift not won'); await p.evaluate('tower.advance(1)'); await p.waitForSelector('[data-next]'); say('shift finishes with a result card'); await p.screenshot({ path: `shots/${size}-result.png` });
  await press('[data-next]'); await p.evaluate(() => { let i = 0; while (!tower.g.planes.some(o => o.state === 'hold' && o.clock > 2) && i++ < 600) tower.advance(.1); }); q = await p.evaluate(() => { const o = tower.g.planes.find(o => o.state === 'hold'), e = tower.g.exits[o.exit]; return { id: o.id, x: o.x, y: o.y, ex: Math.max(25, Math.min(875, e.x)), ey: e.y }; });
  await drag([[q.x, q.y], [q.x + 60, q.ey > q.y ? q.y + 190 : q.y - 190], [q.ex, q.ey]]); assert.ok(await p.evaluate(id => { const o = tower.g.find(id); return o && o.go && o.exitSet; }, q.id), 'departure not routed'); say('a waiting plane is sent to its gate in one stroke');
  await p.evaluate(() => { const g = tower.g; g.planes = g.planes.filter(o => o.dep); g.coming = []; g.nextSpawn = 1e9; tower.advance(50); }); assert.ok(await p.evaluate('tower.g.departed') >= 1); say('it leaves through the gate');
  await p.reload(); await p.waitForFunction('window.tower'); assert.equal(await p.evaluate("tower.data().stars.meadow0 > 0"), true); await press('.port[data-i="0"]'); assert.equal(await p.locator('.shift:not([disabled])').count(), 2); say('stars survive a reload');
  await p.evaluate(() => { tower.data().set.sound = false; for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) tower.data().stars[tower.AIRPORTS[i].id + j] = 2; }); await press('[data-back]'); assert.equal(await p.locator('.port:not([disabled])').count(), 6); say('all six airports open');
  for (let i = 0; i < 6; i++) { await p.evaluate(i => tower.start(i, 2), i); await drive(p, 70, 'good'); const f = await p.evaluate('tower.frames'); await p.waitForFunction(f => tower.frames > f + 6, f); } say('every airport draws with traffic and weather');
  await p.evaluate(() => { tower.start(0, -1); const g = tower.g; g.strikes = 2; g.planes = []; const m = { kind: 'prop', dep: false, state: 'fly', path: [], land: null, fuel: 99, born: 0, safe: 0, alt: 1, clock: 0 }; g.planes.push({ ...m, id: 91, x: 400, y: 300, a: 0 }, { ...m, id: 92, x: 430, y: 300, a: 3 }); }); await p.waitForSelector('[data-again]'); assert.match(await p.textContent('.card'), /Shift over|New record/); say('three mistakes end the shift'); await press('[data-again]'); assert.equal(await p.evaluate('tower.g.strikes'), 0); say('instant restart');
  await p.setViewportSize(size === 'phone' ? { width: 812, height: 375 } : { width: 390, height: 780 }); await p.waitForTimeout(300); assert.equal(await p.evaluate('tower.view.wide'), size === 'phone'); [a, b] = await wide(); assert.ok(a <= b); say('turning the screen keeps the game going');
  assert.deepEqual(t.errors.filter((e, i, l) => l.indexOf(e) === i), []); say('no errors');
} catch (e) { console.log('FAILED', size, e.message, t.errors.slice(0, 5)); process.exitCode = 1; await p.screenshot({ path: `shots/${size}-failed.png` }).catch(() => {}); }
console.log(size, ok.length, 'checks'); await t.end();
