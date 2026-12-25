// The one way these tools open a test browser: muted, at Idle priority. On a busy PC set SLOW=4 for four times the time limit. Borrows Playwright from Airline Network next door.
import { chromium } from '../../Airline Network/node_modules/playwright/index.mjs'; import os from 'node:os'; import { spawn } from 'node:child_process'; import { QUIET_ARGS, quiet } from '../../quiet-chrome.mjs';
os.setPriority(19); process.prependListener('exit', () => os.setPriority(0));
export const SIZES = { phone: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }, desktop: { viewport: { width: 1366, height: 768 } }, side: { viewport: { width: 812, height: 375 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 } };
export async function open(port, limit = 110) {
  const srv = spawn(process.execPath, ['tools/serve.mjs', String(port)], { stdio: 'ignore' }), url = `http://127.0.0.1:${port}/`; process.on('exit', () => srv.kill()); setTimeout(() => { console.log('time up'); process.exit(1); }, limit * 1000 * (+process.env.SLOW || 1)).unref();
  for (let i = 0; i < 150; i++) { try { if ((await fetch(url)).ok) break; } catch { /* not yet */ } await new Promise(r => setTimeout(r, 200)); }
  const b = await quiet(await chromium.launch({ channel: 'chromium', args: [...QUIET_ARGS, '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] })), errors = [];
  const page = async (size, init) => { const c = await b.newContext(SIZES[size]); if (init) await c.addInitScript(init); const p = await c.newPage(); p.setDefaultTimeout(60000); p.on('pageerror', e => errors.push(String(e))); p.on('console', m => { if (m.type() === 'error' && !/404|Failed to load/.test(m.text())) errors.push(m.text()); }); p.on('response', r => { if (r.status() >= 400) errors.push(r.status() + ' ' + r.url()); }); await p.goto(url); await p.waitForFunction('window.tower'); return p; };
  return { b, url, page, errors, stop: () => srv.kill(), end: async () => { await b.close(); srv.kill(); process.exit(process.exitCode || 0); } };
}
// Lets an automatic player run the open game for some seconds without drawing.
export const drive = (p, secs, skill = 'average') => p.evaluate(async ([secs, skill]) => { const { Bot } = await import('/tools/bot.mjs'), g = tower.g; if (window.botFor !== g) { window.botFor = g; window.bot = new Bot(g, skill, 5); } const end = g.t + secs; while (!g.over && g.t < end) { window.bot.update(); g.step(1 / 60); } return { t: g.t, n: g.handled, strikes: g.strikes, over: g.over }; }, [secs, skill]);
