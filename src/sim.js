// The rules of Tower Control. No page code here, so scripts can play thousands of shifts.
// The field is 900 wide and 1500 tall. Wide screens draw it turned a quarter turn; the rules never change.
import { wrap, prepare, follow } from './line.js';
export { wrap };
export const W = 900, H = 1500, STEP = 1 / 60, STRIKES = 3;
export const FUNNEL = 210, MOUTH = 84, LOCK = 115;
export const KINDS = {
  prop:  { name: 'Light plane', speed: 44, turn: 30, r: 18, size: 66, fuel: 98, roll: 3.2, exit: .62 },
  jet:   { name: 'Jet',         speed: 56, turn: 34, r: 23, size: 82, fuel: 86, roll: 3.6, exit: .74 },
  heavy: { name: 'Heavy jet',   speed: 62, turn: 40, r: 30, size: 112, fuel: 82, roll: 4.8, exit: .84 },
  heli:  { name: 'Helicopter',  speed: 40, turn: 24, r: 17, size: 60, fuel: 102, roll: 4.2, exit: 0 },
};
const WAIT = 80, TAU = Math.PI * 2;
export const hyp = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export function rng(seed) { let s = seed >>> 0; return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

export class Game {
  // shift: an entry of airport.shifts, or airport.endless
  constructor(airport, shift, { seed = shift.seed || 1, pace = 1, strikes = 0 } = {}) {
    this.mods = { clear: 1, mouth: 1, wait: 0, look: 1, pay: null, built: {}, ...airport.mods }; // what a grown airport has added; plain for every shift
    this.airport = airport; this.shift = shift; this.pace = pace; this.rand = rng(seed); this.t = 0; this.nextId = 1;
    this.planes = []; this.coming = []; this.events = []; this.strikes = strikes; this.landed = 0; this.departed = 0; this.lost = 0; this.goarounds = 0; this.onTime = 0; this.score = 0;
    this.spawned = 0; this.total = shift.endless ? Infinity : shift.planes; this.nextSpawn = shift.first ?? 1.5; this.over = false; this.won = false; this.late = 0;
    this.calm = shift.calm || 1; this.due = shift.due || [40, 22]; // seconds an arrival has to land, and a waiting plane to start its take-off, to be on time
    this.storms = []; this.fog = 0; this.pendingWind = null; this.plow = null;
    this.runways = airport.runways.map((r, i) => {
      const c = Math.cos(r.ang), s = Math.sin(r.ang), h = r.len / 2;
      return { ...r, i, busy: 0, closed: 0, blown: false, active: 0, side: r.side || 1,
        ends: [{ x: r.x - c * h, y: r.y - s * h, dx: c, dy: s }, { x: r.x + c * h, y: r.y + s * h, dx: -c, dy: -s }] };
    });
    this.pads = (airport.pads || []).map((p, i) => ({ ...p, i, busy: 0 }));
    this.exits = airport.exits.map((e, i) => ({ ...e, i, edge: e.x <= 0 ? 'l' : e.x >= W ? 'r' : e.y <= 0 ? 't' : 'b' }));
    this.wind = { ang: airport.wind, strong: false }; this.applyWind(true);
    this.script = (shift.events || []).map(e => ({ ...e }));
    this.nextEvent = shift.endless ? 45 : Infinity; this.eventNo = 0;
  }
  emit(type, data = {}) { this.events.push({ type, t: this.t, ...data }); }
  drain() { const e = this.events; this.events = []; return e; }
  get handled() { return this.landed + this.departed + this.lost; }

  // --- wind: planes land and take off into it. wind.ang is the direction the air moves toward.
  applyWind(first) {
    for (const r of this.runways) {
      const along = Math.cos(r.ang - this.wind.ang), old = r.active;
      if (Math.abs(along) > .12) r.active = along < 0 ? 0 : 1; // land heading against the air
      r.blown = this.wind.strong && Math.abs(along) < .6;
      if (!first && (r.active !== old || r.blown)) this.cancelLandings(r);
    }
  }
  cancelLandings(r) {
    for (const p of this.planes) if (p.state === 'fly' && p.land && p.land.r === r.i && !p.land.pad && this.left(p) > FUNNEL + 40) { this.dropPath(p); this.emit('cleared', { id: p.id }); }
  }
  open(r) { return !r.closed && !r.blown; }

  // --- plane paths
  left(p) { let d = 0, x = p.x, y = p.y; for (const q of p.path) { d += hyp(x, y, q.x, q.y); x = q.x; y = q.y; } return d; }
  dropPath(p) { p.path = []; p.land = null; p.exitSet = false; p.pen = null; p.at = null; p.h0 = null; }
  canSteer(p) { return p.state === 'hold' || (p.state === 'fly' && !(p.land && this.left(p) < LOCK)); }
  begin(id, x, y) { // x, y: where the finger touched, which is rarely the exact middle of the plane
    const p = this.find(id); if (!p || this.over || !this.canSteer(p)) return false; x ??= p.x; y ??= p.y;
    p.pen = { x, y, raw: [{ x, y }], live: true, fresh: true, run: 0 };
    if (p.state === 'hold') { p.route = []; p.go = false; p.exitSet = false; p.penStart = { x: p.x, y: p.y }; }
    return true; // a flying plane keeps its old line until the new one has really started
  }
  // Adds a pen position. Returns 'land', 'exit' when the line has snapped to its goal, a reason string when refused, or ''.
  extend(id, x, y) {
    const p = this.find(id); if (!p || !p.pen || !p.pen.live) return ''; const pen = p.pen, x0 = pen.x, y0 = pen.y;
    x = clamp(x, 12, W - 12); y = clamp(y, 12, H - 12); const d = hyp(x0, y0, x, y); if (d < 7) return '';
    let why = ''; const n = Math.ceil(d / 14);
    for (let i = 1; i <= n; i++) {
      const qx = x0 + (x - x0) * i / n, qy = y0 + (y - y0) * i / n; if (this.inStorm(qx, qy)) { why = 'storm'; break; }
      pen.raw.push({ x: qx, y: qy }); pen.run += hyp(pen.x, pen.y, qx, qy); pen.x = qx; pen.y = qy;
      if (pen.fresh) { if (p.state === 'hold' ? hyp(p.penStart.x, p.penStart.y, qx, qy) < 90 : pen.run < 42) continue; pen.fresh = false; if (p.state === 'fly') { this.dropPath(p); p.pen = pen; p.at = { h: p.a, s: 0 }; } }
      const s = this.snap(p, qx, qy); if (s === 'land' || s === 'exit') return s; why = s || why;
    }
    if (!pen.fresh) this.shape(p); return why;
  }
  // Works out the line the plane will really fly from the line drawn so far, plus any extra points that finish it.
  // Points already behind the plane never change, and the picture on screen is always this line.
  shape(p, extra = [], radius = 1) {
    const R = KINDS[p.kind].turn * radius, raw = [...p.pen.raw, ...extra];
    if (p.state === 'hold') {
      const e = this.takeoffEnd(p), up = { x: e.x + e.dx * 40, y: e.y + e.dy * 40, h: Math.atan2(e.dy, e.dx), s: 0 }; let from = -1, bd = 75;
      for (let i = 0; i < raw.length; i++) { const d = hyp(raw[i].x, raw[i].y, e.x, e.y); if (d < bd) { bd = d; from = i; } else if (from >= 0 && d > bd + 5) break; } if (from < 0) from = raw.findIndex(q => hyp(q.x, q.y, p.penStart.x, p.penStart.y) > 90); // drawn past the take-off point, or straight to somewhere else
      const rest = raw.slice(Math.max(0, from)).filter((q, i) => i > 1 || (q.x - e.x) * e.dx + (q.y - e.y) * e.dy > 4 || bd >= 75), out = follow(prepare([bd < 75 ? { x: e.x, y: e.y } : { x: up.x, y: up.y }, ...rest], up.h), up, R, 14); p.route = [{ x: e.x, y: e.y }, { x: up.x, y: up.y }, ...out]; return this.clip(p.route);
    }
    const next = p.path[0], a = p.at || { h: p.a, s: 0 }, start = next && next.h !== undefined ? next : { x: p.x, y: p.y, h: a.h + wrap(p.a - a.h), s: a.s };
    const line = prepare(raw, p.h0 ?? (p.h0 = p.a)); if (!next && p.path.length === 0) { let bd = 1e9, b = start.s; for (let k = Math.floor(start.s); k < Math.min(line.length, start.s + 12); k++) { const d = hyp(line[k].x, line[k].y, start.x, start.y); if (d < bd) { bd = d; b = k; } } start.s = b; }
    const out = follow(line, start, R, 14); p.path = next ? [next, ...out] : out; return this.clip(p.path);
  }
  end(id) {
    const p = this.find(id); if (!p || !p.pen) return ''; const pen = p.pen; p.pen = null;
    if (p.state === 'hold') { p.go = true; this.emit('go', { id }); return 'go'; } // a plain tap also clears it for take-off
    if (!pen.fresh && !p.land && !p.exitSet) while (p.path.length && this.inStorm(p.path[p.path.length - 1].x, p.path[p.path.length - 1].y, 38)) p.path.pop(); // leave room to turn away
    return '';
  }
  // Drops an unfinished line, for when the player is called away. A waiting plane keeps waiting; a flying one flies straight on.
  cancel(id) { const p = this.find(id); if (!p || !p.pen) return; if (p.state === 'fly' && !p.pen.fresh) this.dropPath(p); else { p.pen = null; if (p.state === 'hold') { p.route = []; p.exitSet = false; } } }
  clip(list) { const i = this.storms.length ? list.findIndex(q => this.inStorm(q.x, q.y)) : -1; if (i >= 0) list.length = i; return i < 0; }
  takeoffEnd(p) { const r = this.runways[p.run], e = r.ends[r.active], o = r.ends[1 - r.active]; return { x: o.x, y: o.y, dx: e.dx, dy: e.dy }; }
  funnelAt(r, x, y) { // where a point sits in the landing funnel of the active end: along (0 at the runway) and across
    const e = r.ends[r.active], rx = x - e.x, ry = y - e.y; return { along: -(rx * e.dx + ry * e.dy), across: -rx * e.dy + ry * e.dx, e };
  }
  // Has the pen reached this plane's goal? If so the line is finished for the player.
  snap(p, x, y) {
    const pen = p.pen;
    if (p.dep) {
      const g = this.exits[p.exit]; if (!this.atExit(g, x, y, 70)) return '';
      const v = g.edge === 'l' || g.edge === 'r', s = g.edge === 'l' || g.edge === 't' ? -1 : 1, ex = v ? (s < 0 ? 0 : W) : clamp(x, g.x - 60, g.x + 60), ey = v ? clamp(y, g.y - 60, g.y + 60) : (s < 0 ? 0 : H), out = v ? [{ x: ex, y: ey }, { x: ex + s * 150, y: ey }] : [{ x: ex, y: ey }, { x: ex, y: ey + s * 150 }];
      for (const k of [1, .75, .55]) { this.shape(p, out, k); const l = p.state === 'hold' ? p.route : p.path, i = l.findIndex(q => this.atExit(g, q.x, q.y, 12)); if (i < 0) continue; l.length = i + 1; l.push(out[1]); pen.live = false; p.exitSet = true; this.emit('routed', { id: p.id, exit: g.i }); return 'exit'; }
      return '';
    }
    if (p.kind === 'heli') for (const q of this.pads) if (hyp(q.x, q.y, x, y) < 58) { // helicopters can slow down and turn on the spot over the H
      this.shape(p, [{ x: q.x, y: q.y }], .7); const l = p.path; let b = -1, bd = 60; l.forEach((o, i) => { const d = hyp(o.x, o.y, q.x, q.y); if (d < bd) { bd = d; b = i; } }); if (b < 0) continue; l.length = b + 1; this.ease(l, q.x, q.y); pen.live = false; p.land = { pad: true, r: q.i }; this.emit('routed', { id: p.id }); return 'land'; }
    let why = '';
    for (const r of this.runways) {
      const f = this.funnelAt(r, x, y); if (f.along < 26 || f.along > FUNNEL || Math.abs(f.across) > 26 + (MOUTH * this.mods.mouth - 26) * f.along / FUNNEL) continue;
      if (p.kind === 'heli') { why = 'pad'; continue; }
      if (!r.kinds.includes(p.kind)) { why = 'kind'; continue; }
      if (!this.open(r)) { why = 'closed'; continue; }
      const e = f.e, l = pen.raw, b = l[Math.max(0, l.length - 4)], c = l[l.length - 1], to = Math.atan2(e.dy, e.dx), off = Math.abs(wrap(Math.atan2(c.y - b.y, c.x - b.x) - to));
      if (off > (f.along > 110 ? 1.95 : f.along > 60 ? 1.1 : .6)) { why = 'angle'; continue; }
      const far = Math.max(10, f.along - 45 - Math.abs(f.across) * .6), mid = { x: e.x - e.dx * far, y: e.y - e.dy * far }, end = { x: e.x + e.dx * 60, y: e.y + e.dy * 60 }; let ok = false;
      for (const k of [1, .75, .55, .4]) { // fly it in at the normal turn if it fits, a little tighter if it does not
        if (!this.shape(p, [mid, end], k)) continue; const path = p.path, i = path.findIndex(q => { const o = this.funnelAt(r, q.x, q.y); return o.along < 34 && o.along > 4 && Math.abs(o.across) < 24 && Math.abs(wrap(q.h - to)) < .5; }); if (i < 0) continue;
        path.length = i + 1; this.ease(path, e.x - e.dx * Math.max(2, this.funnelAt(r, path[i].x, path[i].y).along), e.y - e.dy * Math.max(2, this.funnelAt(r, path[i].x, path[i].y).along)); path.push({ x: e.x, y: e.y }); ok = true; break;
      }
      if (!ok) { why = 'angle'; continue; }
      pen.live = false; p.land = { r: r.i, end: r.active }; this.emit('routed', { id: p.id, r: r.i }); return 'land';
    }
    return why;
  }
  // Slides the last stretch of a line sideways, a little more at each point, so it ends exactly at x, y.
  ease(l, x, y) { const z = l[l.length - 1], dx = x - z.x, dy = y - z.y, n = Math.min(l.length - 1, 16); for (let i = 0; i <= n; i++) { const u = 1 - i / (n + 1), w = u * u * (3 - 2 * u), q = l[l.length - 1 - i]; q.x += dx * w; q.y += dy * w; } }
  atExit(g, x, y, depth) { const lat = g.edge === 'l' || g.edge === 'r' ? Math.abs(y - g.y) : Math.abs(x - g.x), d = g.edge === 'l' ? x : g.edge === 'r' ? W - x : g.edge === 't' ? y : H - y; return lat < 95 && d < depth; }
  inStorm(x, y, pad = 0) { for (const s of this.storms) if (hyp(s.x, s.y, x, y) < s.r * s.k + pad) return s; return null; }
  find(id) { return this.planes.find(p => p.id === id); }
  // The plane a touch at x, y means, or null.
  pick(x, y, reach) { let best = null, bd = reach; for (const p of this.planes) { if (!this.canSteer(p)) continue; const d = hyp(p.x, p.y, x, y) - (p.state === 'fly' ? 6 : 0); if (d < bd) { bd = d; best = p; } } return best; }

  // --- traffic
  gap() { const s = this.shift; if (s.endless) return Math.max(s.floor, s.gap[0] * Math.pow(s.decay, this.t / 30)); const f = clamp(this.spawned / (this.total - 1), 0, 1), up = f < .8 ? f / .8 : 1; return s.gap[0] + (s.gap[1] - s.gap[0]) * up; }
  pickKind(mix) { let sum = 0; for (const k in mix) sum += mix[k]; let v = this.rand() * sum; for (const k in mix) if ((v -= mix[k]) < 0) return k; return Object.keys(mix)[0]; }
  plan() {
    const s = this.shift, waiting = this.planes.filter(p => p.state === 'hold').length;
    let dep = s.dep > 0 && this.rand() < s.dep && waiting < (s.queue || 3), kind = this.pickKind(s.mix);
    if (s.firstKinds && this.spawned < s.firstKinds.length) { kind = s.firstKinds[this.spawned].replace('+', ''); dep = s.firstKinds[this.spawned].endsWith('+'); }
    if (dep && kind === 'heli') kind = 'prop';
    if (dep) {
      const rs = this.runways.filter(r => r.kinds.includes(kind) && !r.noDep); if (!rs.length) return this.arrive(kind);
      const count = r => this.planes.filter(p => p.state === 'hold' && p.run === r.i).length; rs.sort((a, b) => count(a) - count(b)); const r = rs[0];
      const p = { id: this.nextId++, kind, dep: true, state: 'hold', run: r.i, exit: Math.floor(this.rand() * this.exits.length), path: [], route: [], go: false, wait: WAIT * this.calm + this.mods.wait, due: this.due[1], born: this.t, safe: 0, alt: 0, clock: 0 };
      const q = this.slot(r, count(r)); p.x = q.x + q.nx * 60; p.y = q.y + q.ny * 60; p.a = q.a; this.planes.push(p); this.spawned++; this.emit('waiting', { id: p.id }); return true;
    }
    return this.arrive(kind);
  }
  slot(r, i) { const e = r.ends[r.active], nx = -Math.sin(r.ang) * r.side, ny = Math.cos(r.ang) * r.side; return { x: e.x + nx * 54 + e.dx * (4 + i * 78), y: e.y + ny * 54 + e.dy * (4 + i * 78), nx, ny, a: Math.atan2(-e.dy, -e.dx) }; }
  arrive(kind) {
    const m = 30; let best = null;
    for (let i = 0; i < 14; i++) {
      const v = this.rand() * (W + H) * 2; let x, y; if (v < W) { x = v; y = -m; } else if (v < W + H) { x = W + m; y = v - W; } else if (v < 2 * W + H) { x = v - W - H; y = H + m; } else { x = -m; y = v - 2 * W - H; }
      let near = 1e9; for (const p of this.planes) if (p.state === 'fly') near = Math.min(near, hyp(p.x, p.y, x, y), this.left(p) ? hyp(p.path[p.path.length - 1].x, p.path[p.path.length - 1].y, x, y) + 60 : 1e9); for (const c of this.coming) near = Math.min(near, hyp(c.x, c.y, x, y) - 60);
      for (const g of this.exits) near = Math.min(near, hyp(g.x, g.y, x, y) + 120); for (const r of this.runways) for (const e of r.ends) near = Math.min(near, hyp(e.x - e.dx * 120, e.y - e.dy * 120, x, y) + 60);
      for (const s of this.storms) near = Math.min(near, hyp(s.x, s.y, x, y) - s.r);
      if (this.lastSide) near = Math.min(near, hyp(this.lastSide.x, this.lastSide.y, x, y) + 100);
      if (!best || near > best.near) best = { near, x, y }; if (near > 420) break;
    }
    if (best.near < 200) return false;
    const a = Math.atan2(H / 2 + (this.rand() - .5) * 500 - best.y, W / 2 + (this.rand() - .5) * 360 - best.x);
    this.lastSide = { x: best.x, y: best.y }; this.coming.push({ x: best.x, y: best.y, a, kind, at: this.t + 3.2 }); this.spawned++; this.emit('incoming'); return true;
  }

  // --- one step of time
  step(dt = STEP) {
    if (this.over) return; this.t += dt; const f = dt * this.pace;
    if (this.spawned < this.total && this.t >= this.nextSpawn) { const busy = this.planes.length + this.coming.length; if (busy < (this.shift.cap || 9) && this.plan()) this.nextSpawn = this.t + this.gap() / this.pace * (.8 + this.rand() * .4); else this.nextSpawn = this.t + 1; }
    for (let i = this.coming.length - 1; i >= 0; i--) { const c = this.coming[i]; if (this.t >= c.at) { this.coming.splice(i, 1); this.planes.push({ id: this.nextId++, kind: c.kind, dep: false, state: 'fly', x: c.x, y: c.y, a: c.a, path: [], land: null, fuel: KINDS[c.kind].fuel * this.calm, due: this.due[0], born: this.t, safe: 0, alt: 1, clock: 0 }); this.emit('arrived', { id: this.nextId - 1 }); } }
    if (!this.planes.length && !this.coming.length && this.spawned) this.nextSpawn = Math.min(this.nextSpawn, this.t + .6); // never leave the sky empty
    this.weather(f);
    for (const r of this.runways) if (r.busy > 0) r.busy = Math.max(0, r.busy - f);
    for (const q of this.pads) if (q.busy > 0) q.busy = Math.max(0, q.busy - f);
    const line = {}; for (const p of [...this.planes]) { if (p.safe > 0) p.safe -= f; p.clock += f; if (p.due > 0 && (p.state === 'hold' || (p.state === 'fly' && !p.dep)) && (p.due -= f) <= 0) { this.late++; this.emit('late', { id: p.id, dep: p.dep, x: p.x, y: p.y }); } this[p.state](p, f, line); if (this.over) return; }
    this.separation();
    if (this.spawned >= this.total && !this.planes.length && !this.coming.length && !this.over) { this.over = this.won = true; this.emit('won'); }
  }
  strike(why, p, q) { this.strikes++; this.emit('strike', { why, id: p.id, other: q && q.id, x: q ? (p.x + q.x) / 2 : p.x, y: q ? (p.y + q.y) / 2 : p.y }); if (this.strikes >= STRIKES) { this.over = true; this.emit('lost', { why }); } }
  remove(p) { const i = this.planes.indexOf(p); if (i >= 0) this.planes.splice(i, 1); }
  done(p) { const quick = p.due > 0; if (quick) this.onTime++; const pay = this.mods.pay, pts = pay ? pay[p.kind] / (quick ? 1 : 2) : 100 + (quick ? 50 : 0); this.score += pts; p.dep ? this.departed++ : this.landed++; this.emit(p.dep ? 'departed' : 'landed', { id: p.id, pts, quick, x: p.x, y: p.y }); }
  crossing(r) { return this.runways.filter(o => o !== r && (r.crosses || []).includes(o.i)); }
  busy(r) { return r.busy > 0 || this.crossing(r).some(o => o.busy > 0); }
  hold(p, f, line) {
    const r = this.runways[p.run], n = line[p.run] = (line[p.run] ?? -1) + 1, q = this.slot(r, n), d = hyp(p.x, p.y, q.x, q.y);
    if (d > 1) { const s = Math.min(d, 70 * f); p.x += (q.x - p.x) / d * s; p.y += (q.y - p.y) / d * s; if (d > 20) p.a += wrap(Math.atan2(q.y - p.y, q.x - p.x) - p.a) * Math.min(1, 5 * f); }
    if (d < 20) p.a += wrap(q.a + Math.PI - p.a) * Math.min(1, 4 * f);
    p.wait -= f; if (p.wait <= 0 && !p.go) { this.lost++; this.remove(p); this.strike('wait', p); return; }
    if (r.blown && !p.pen) { const o = this.runways.find(o => !o.blown && o.kinds.includes(p.kind)); if (o) { p.run = o.i; p.route = []; p.exitSet = false; this.emit('moved', { id: p.id }); return; } } // taxi to a runway this wind allows
    if (!p.go || p.pen || !this.open(r) || this.busy(r)) return;
    const need = KINDS[p.kind].roll + 1.5;
    for (const o of this.planes) if (o.state === 'fly' && o.land && !o.land.pad && (o.land.r === r.i || (r.crosses || []).includes(o.land.r)) && this.left(o) / KINDS[o.kind].speed < need) return;
    const e = r.ends[r.active]; p.state = 'takeoff'; p.clock = 0; p.from = { x: p.x, y: p.y, a: p.a }; p.e = { ...e }; p.endPt = this.takeoffEnd(p); r.busy = need * (this.fog > .5 ? 1.25 : 1) * (1 + this.mods.clear) / 2; this.emit('takeoff', { id: p.id });
    if (p.route.length && hyp(p.route[0].x, p.route[0].y, p.endPt.x, p.endPt.y) > 5) { p.route = []; p.exitSet = false; } // wind turned the runway round
  }
  takeoff(p, f) {
    const k = KINDS[p.kind], L = 1.2, e = p.e, t = p.clock, len = hyp(e.x, e.y, p.endPt.x, p.endPt.y), target = Math.atan2(e.dy, e.dx);
    if (t < L) { const u = t / L, s = u * u * (3 - 2 * u); p.x = p.from.x + (e.x + e.dx * 14 - p.from.x) * s; p.y = p.from.y + (e.y + e.dy * 14 - p.from.y) * s; p.a = p.from.a + wrap(target - p.from.a) * s; return; }
    const T = k.roll, u = Math.min(1, (t - L) / T), d = 14 + (len - 14) * u * u * (1.55 - .55 * u); p.x = e.x + e.dx * d; p.y = e.y + e.dy * d; p.a = target; p.alt = clamp((u - .7) / .3, 0, 1) * .5;
    if (u >= 1) { p.state = 'fly'; p.path = p.route.slice(1); p.route = []; p.safe = 1.2; p.alt = .5; if (p.exitSet && !p.path.length) p.exitSet = false; this.emit('airborne', { id: p.id }); }
  }
  fly(p, f) {
    const k = KINDS[p.kind], v = k.speed; p.alt = Math.min(1, p.alt + f * .3);
    if (!p.dep) { p.fuel -= f; if (p.fuel <= 0 && !(p.land && this.left(p) < 260)) { this.lost++; this.remove(p); this.strike('fuel', p); return; } }
    const last = p.land ? this.left(p) : 1e9; if (p.land) p.alt = clamp(last / 260, 0, 1);
    if (p.land && !p.land.pad && last < 46) { const r = this.runways[p.land.r]; if (this.busy(r)) return this.goAround(p, 'busy'); if (r.closed) return this.goAround(p, 'closed'); r.busy = (k.roll * (this.fog > .5 ? 1.5 : 1) + .7) * this.mods.clear; p.state = 'touch'; p.e = r.ends[p.land.end]; p.clock = 0; p.path = []; p.start = { x: p.x, y: p.y }; p.slow = (this.fog > .5 ? 1.5 : 1) * this.mods.clear; this.done(p); return; }
    if (p.land && p.land.pad && last < 20) { const q = this.pads[p.land.r]; if (q.busy > 0) return this.goAround(p, 'busy'); q.busy = k.roll; p.state = 'pad'; p.clock = 0; p.path = []; this.done(p); return; }
    const locked = p.land && last < LOCK + 60;
    if (p.path.length && !locked && this.storms.length) { let d = 0, x = p.x, y = p.y, hit = null; for (const q of p.path) { d += hyp(x, y, q.x, q.y); x = q.x; y = q.y; if (d > 60) break; if ((hit = this.inStorm(x, y))) break; } if (hit) { this.dropPath(p); this.emit('stormturn', { id: p.id }); } }
    if (p.path.length) {
      let go = v * f; const ox = p.x, oy = p.y;
      while (go > 0 && p.path.length) { const q = p.path[0], d = hyp(p.x, p.y, q.x, q.y); if (d <= go) { p.x = q.x; p.y = q.y; go -= d; if (q.h !== undefined) p.at = { h: q.h, s: q.s }; p.path.shift(); } else { p.x += (q.x - p.x) / d * go; p.y += (q.y - p.y) / d * go; go = 0; } }
      if (hyp(ox, oy, p.x, p.y) > .01) p.a += wrap(Math.atan2(p.y - oy, p.x - ox) - p.a) * Math.min(1, 9 * f);
    } else {
      const m = 85, out = (p.x < m && Math.cos(p.a) < .2) || (p.x > W - m && Math.cos(p.a) > -.2) || (p.y < m && Math.sin(p.a) < .2) || (p.y > H - m && Math.sin(p.a) > -.2), s = this.inStorm(p.x + Math.cos(p.a) * 70, p.y + Math.sin(p.a) * 70, 40) || this.inStorm(p.x, p.y, 45);
      const young = !p.dep && this.t - p.born < 4; let want = null; if (s) want = Math.atan2(p.y - s.y, p.x - s.x); else if (out && !young) want = Math.atan2(H / 2 - p.y, W / 2 - p.x);
      if (want !== null) { if (!p.turn) p.turn = wrap(want - p.a) < 0 ? -1 : 1; p.a += p.turn * Math.min(Math.abs(wrap(want - p.a)), (s ? 2.4 : 1.5) * f); } else p.turn = 0;
      p.x += Math.cos(p.a) * v * f; p.y += Math.sin(p.a) * v * f;
    }
    if (p.dep && this.atExit(this.exits[p.exit], p.x, p.y, 14)) { this.done(p); p.state = 'gone'; p.clock = 0; }
    else if (p.dep && p.exitSet && !p.path.length) p.exitSet = false;
  }
  goAround(p, why) { this.goarounds++; const e = p.land.pad ? null : this.runways[p.land.r].ends[p.land.end]; if (e) p.a = Math.atan2(e.dy, e.dx); this.dropPath(p); p.safe = 2.2; p.alt = .2; this.emit('goaround', { id: p.id, why }); }
  touch(p, f) { const k = KINDS[p.kind], r = this.runways[p.land.r], T = k.roll * p.slow, u = Math.min(1, p.clock / T), e = p.e, d = -46 + (r.len * k.exit + 46) * (1 - (1 - u) * (1 - u) * (1 + .35 * u)); p.alt = 0; p.x = e.x + e.dx * d; p.y = e.y + e.dy * d; p.a = Math.atan2(e.dy, e.dx); if (u >= 1) { p.state = 'taxi'; p.clock = 0; p.start = { x: p.x, y: p.y, a: p.a }; } }
  taxi(p, f) { const r = this.runways[p.land.r], nx = -Math.sin(r.ang) * -r.side, ny = Math.cos(r.ang) * -r.side, u = p.clock / 2.6; p.x = p.start.x + nx * 90 * u + p.e.dx * 26 * u; p.y = p.start.y + ny * 90 * u + p.e.dy * 26 * u; p.a += wrap(Math.atan2(ny, nx) - p.a) * Math.min(1, 4 * f); p.fade = clamp(2 - 2 * u, 0, 1); if (u >= 1) this.remove(p); }
  pad(p) { p.alt = Math.max(0, .1 - p.clock * .1); p.fade = clamp((KINDS.heli.roll - p.clock) / 1.2, 0, 1); if (p.clock > KINDS.heli.roll) this.remove(p); }
  gone(p, f) { p.x += Math.cos(p.a) * 70 * f; p.y += Math.sin(p.a) * 70 * f; p.fade = clamp(1 - p.clock, 0, 1); if (p.clock > 1) this.remove(p); }

  // Where a flying plane will be every gap seconds, n times, if nothing changes. Stops early once it is down or gone.
  ahead(p, gap, n) {
    const out = [], step = KINDS[p.kind].speed * this.pace * gap, l = p.path; let x = p.x, y = p.y, a = p.a, i = 0;
    for (let k = 0; k < n; k++) {
      let go = step; while (i < l.length) { const q = l[i], d = hyp(x, y, q.x, q.y); if (d > .5) a = Math.atan2(q.y - y, q.x - x); if (d >= go) { x += (q.x - x) * go / d; y += (q.y - y) * go / d; go = 0; break; } go -= d; x = q.x; y = q.y; i++; }
      if (go > 0) { if (p.land || p.exitSet) return out; x += Math.cos(a) * go; y += Math.sin(a) * go; } out.push(x, y);
    }
    return out;
  }
  separation() {
    const fl = this.planes.filter(p => p.state === 'fly'); this.warnIn = (this.warnIn || 0) - 1; const look = this.warnIn <= 0; if (look) { this.warnIn = 6; for (const p of fl) { p.warn = 0; p.next = this.ahead(p, .4, 9 * this.mods.look); } } // looking ahead is slow work, so not on every step
    for (let i = 0; i < fl.length; i++) for (let j = i + 1; j < fl.length; j++) {
      const p = fl[i], q = fl[j], need = KINDS[p.kind].r + KINDS[q.kind].r, d = hyp(p.x, p.y, q.x, q.y); if (d > 520) continue;
      if (p.safe > 0 || q.safe > 0) continue;
      if (d < need) { p.safe = q.safe = 5; this.strike('close', p, q); if (this.over) return; continue; }
      if (look) for (let k = 0, a = p.next, b = q.next, n = Math.min(a.length, b.length); k < n; k += 2) if (hyp(a[k], a[k + 1], b[k], b[k + 1]) < need + 8) { const w = k < 8 ? 2 : 1; p.warn = Math.max(p.warn, w); q.warn = Math.max(q.warn, w); break; }
    }
  }

  // --- weather and runway events
  forecast(e) { // called when an event is announced
    if (e.type === 'wind') { this.pendingWind = { at: this.t + (e.notice ?? 12), ang: e.ang, strong: !!e.strong }; this.emit('forecast', { what: 'wind', strong: !!e.strong }); }
    if (e.type === 'storm') { this.storms.push({ x: e.x, y: e.y, r: e.r, vx: e.vx, vy: e.vy, k: .01, life: e.life || 60, id: this.nextId++ }); this.emit('forecast', { what: 'storm' }); }
    if (e.type === 'fog') { this.fogUntil = this.t + (e.last || 40); this.emit('forecast', { what: 'fog' }); }
    if (e.type === 'plow') { this.plow = { r: e.r || 0, at: this.t + (e.notice ?? 12), last: e.last || 14, on: false }; this.emit('forecast', { what: 'plow', r: e.r || 0 }); }
  }
  weather(f) {
    while (this.script.length && this.t >= this.script[0].t) this.forecast(this.script.shift());
    if (this.t >= this.nextEvent) { const pool = this.shift.pool || []; if (pool.length) { const e = pool[this.eventNo++ % pool.length]; this.forecast(typeof e === 'function' ? e(this) : e); } this.nextEvent = this.t + (this.shift.eventGap || 42); }
    if (this.pendingWind && this.t >= this.pendingWind.at) { this.wind = { ang: this.pendingWind.ang, strong: this.pendingWind.strong }; this.pendingWind = null; this.applyWind(); this.emit('wind'); }
    if (this.fogUntil && this.t < this.fogUntil) this.fog = Math.min(1, this.fog + f / 6); else this.fog = Math.max(0, this.fog - f / 6);
    for (let i = this.storms.length - 1; i >= 0; i--) { const s = this.storms[i]; s.x += s.vx * f; s.y += s.vy * f; s.life -= f; s.k = s.life < 5 ? Math.max(.01, s.k - f / 5) : Math.min(1, s.k + f / 9); if (s.life <= 0) this.storms.splice(i, 1); }
    if (this.plow) { const w = this.plow, r = this.runways[w.r]; if (!w.on && this.t >= w.at && r.busy <= 0) { w.on = true; w.start = this.t; r.closed = 1; this.emit('plow', { r: w.r }); } else if (w.on && this.t >= w.start + w.last) { r.closed = 0; this.plow = null; this.emit('plowdone', { r: w.r }); } }
  }
  // Late planes never end a shift. They decide the third star: about one in ten may be late.
  get lateLimit() { return Math.max(1, Math.round(this.total * .1)); }
  reach() { return this.strikes === 0 && this.late <= this.lateLimit ? 3 : this.strikes <= 1 && this.late <= this.total * .4 ? 2 : 1; } // stars still possible
  stars() { return this.won ? this.reach() : 0; }
}
