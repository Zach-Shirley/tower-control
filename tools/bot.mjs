// Automatic players. They use the same three calls a finger does (begin, extend, end), one gesture at a time.
import { W, H, FUNNEL, KINDS, hyp, rng } from '../src/sim.js';
// think: seconds between gestures. look: how many seconds ahead they check. tries: how many lines they weigh up. shake: how wobbly the finger is.
export const SKILLS = {
  careless: { think: 3.2, look: 5, tries: 2, shake: 26, slot: 2, every: 9 },
  beginner: { think: 2.4, look: 11, tries: 5, shake: 18, slot: 4.5, every: 5 },
  average:  { think: 1.7, look: 20, tries: 12, shake: 11, slot: 6.5, every: 3 },
  good:     { think: 1.15, look: 32, tries: 26, shake: 6, slot: 7.5, every: 1.8 },
};
export class Bot {
  constructor(g, skill, seed = 1) { this.g = g; this.s = SKILLS[skill]; this.r = rng(seed * 7919 + 13); this.next = 1.5; this.seen = {}; }
  update() {
    const g = this.g; if (g.t < this.next) return; const s = this.s, list = [];
    for (const p of g.planes) {
      if (!g.canSteer(p)) continue; const last = this.seen[p.id] ?? -99; let u = 0;
      if (p.state === 'fly') { if (p.warn && g.t - last > 1.2) u = 100 + p.warn * 50; else if (!p.land && !p.exitSet) u = (p.dep ? 40 : 30) + (p.dep ? 0 : Math.max(0, 60 - p.fuel)) + (p.path.length ? -15 : 0) + this.edge(p); else if (g.t - last > s.every && this.conflict(p, null, s.look)) u = 20; }
      else if (!p.go && !p.exitSet) u = 12 + (80 - Math.min(80, p.wait)) * .9 + (p.due > 0 ? Math.max(0, 14 - p.due) : 0);
      if (u > 0) list.push([u + this.r() * 12, p]);
    }
    if (!list.length) { this.next = g.t + .25; return; }
    list.sort((a, b) => b[0] - a[0]); const p = list[0][1]; this.steer(p); this.seen[p.id] = g.t; this.next = g.t + s.think * (.75 + this.r() * .5);
  }
  edge(p) { return Math.min(p.x, W - p.x, p.y, H - p.y) < 120 ? 6 : 0; }
  // how bad is it if p flew this list of points? null means its current line
  conflict(p, pts, look) {
    const g = this.g, n = Math.ceil(look / .8), a = g.ahead(pts ? { ...p, path: pts, land: true } : p, .8, n); let bad = 0; if (this.stamp !== g.t) { this.stamp = g.t; this.cache = {}; }
    for (const q of g.planes) { if (q === p || q.state !== 'fly') continue; const need = KINDS[p.kind].r + KINDS[q.kind].r + 22, b = this.cache[q.id] ??= g.ahead(q, .8, n), m = Math.min(a.length, b.length); for (let k = 0; k < m; k += 2) if (hyp(a[k], a[k + 1], b[k], b[k + 1]) < need) { bad += 30 + look - .4 * k; break; } }
    return bad;
  }
  len(pts, p) { let d = 0, x = p.x, y = p.y; for (const q of pts) { d += hyp(x, y, q.x, q.y); x = q.x; y = q.y; } return d; }
  steer(p) {
    const g = this.g, s = this.s, goals = [];
    if (p.dep) { const e = g.exits[p.exit]; goals.push({ x: Math.max(20, Math.min(W - 20, e.x)), y: Math.max(20, Math.min(H - 20, e.y)) }); }
    else if (p.kind === 'heli') for (const q of g.pads) goals.push({ x: q.x, y: q.y, pad: q });
    else for (const r of g.runways) if (r.kinds.includes(p.kind) && g.open(r) && !(g.plow && g.plow.r === r.i && !g.plow.on && s.look > 10)) { const e = r.ends[r.active], inn = 150; goals.push({ x: e.x - e.dx * inn, y: e.y - e.dy * inn, e, r }); }
    if (!goals.length) goals.push({ x: W / 2 + (this.r() - .5) * 500, y: H / 2 + (this.r() - .5) * 900, park: true });
    let best = null; const start = p.state === 'hold' ? g.takeoffEnd(p) : p;
    for (let i = 0; i < s.tries; i++) {
      const G = goals[i % goals.length], pts = []; let from = p.state === 'hold' ? { x: start.x + start.dx * 55, y: start.y + start.dy * 55 } : { x: p.x, y: p.y };
      const o = i < goals.length * 2 ? 0 : 1; if (o) pts.push({ x: 60 + this.r() * (W - 120), y: 60 + this.r() * (H - 120) });
      if (G.e) { const e = G.e, b = pts[pts.length - 1] || from, f = -((b.x - e.x) * e.dx + (b.y - e.y) * e.dy), c = -(b.x - e.x) * e.dy + (b.y - e.y) * e.dx; if (f < FUNNEL) { const sd = (c < 0 ? -1 : 1) * (i % 3 === 2 && o ? -1 : 1); const cl = v => Math.max(30, Math.min(W - 30, v)), cy = v => Math.max(30, Math.min(H - 30, v)); if (f < 0) pts.push({ x: cl(e.x - e.dx * 60 - e.dy * sd * 150), y: cy(e.y - e.dy * 60 + e.dx * sd * 150) }); pts.push({ x: cl(e.x - e.dx * 235 - e.dy * sd * 95), y: cy(e.y - e.dy * 235 + e.dx * sd * 95) }); } }
      pts.push({ x: G.x, y: G.y }); if (G.e) pts.push({ x: G.e.x - G.e.dx * 60, y: G.e.y - G.e.dy * 60 });
      let cost = this.len(pts, from) / 14, x = from.x, y = from.y;
      for (const q of pts) { for (let u = 0; u <= 1; u += .1) if (g.inStorm(x + (q.x - x) * u, y + (q.y - y) * u, 30)) { cost += 60; break; } x = q.x; y = q.y; }
      const dense = []; x = from.x; y = from.y; for (const q of pts) { const n = Math.ceil(hyp(x, y, q.x, q.y) / 40); for (let u = 1; u <= n; u++) dense.push({ x: x + (q.x - x) * u / n, y: y + (q.y - y) * u / n }); x = q.x; y = q.y; }
      if (p.state === 'fly') cost += this.conflict(p, dense, s.look);
      if (G.e) { dense.push({ x: G.e.x, y: G.e.y }); const eta = this.len(dense, p) / KINDS[p.kind].speed; for (const q of g.planes) if (q !== p && q.land && !q.land.pad && q.state === 'fly' && (q.land.r === G.r.i || (G.r.crosses || []).includes(q.land.r))) { const o = g.left(q) / KINDS[q.kind].speed; if (Math.abs(o - eta) < s.slot) cost += 35; } if (p.fuel < eta + 6) cost += 60; }
      if (!best || cost < best.cost) best = { cost, pts };
    }
    if (!g.begin(p.id)) return; let x = p.x, y = p.y, wob = { x: 0, y: 0 };
    for (const q of best.pts) { const n = Math.max(1, Math.ceil(hyp(x, y, q.x, q.y) / 30)); for (let u = 1; u <= n; u++) { wob.x = wob.x * .8 + (this.r() - .5) * s.shake * .7; wob.y = wob.y * .8 + (this.r() - .5) * s.shake * .7; const k = g.extend(p.id, x + (q.x - x) * u / n + wob.x, y + (q.y - y) * u / n + wob.y); if (k === 'land' || k === 'exit') { g.end(p.id); return k; } } x = q.x; y = q.y; }
    g.end(p.id);
  }
}
