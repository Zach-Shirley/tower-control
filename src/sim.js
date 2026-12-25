// The rules of Tower Control. No page code here, so scripts can play thousands of shifts.
// The field is 900 wide and 1500 tall. Wide screens draw it turned a quarter turn; the rules never change.
export const W = 900, H = 1500, STEP = 1 / 60, STRIKES = 3;
export const FUNNEL = 210, MOUTH = 84, LOCK = 115;
export const KINDS = {
  prop:  { name: 'Light plane', speed: 44, r: 18, size: 66, fuel: 120, roll: 3.2, exit: .62 },
  jet:   { name: 'Jet',         speed: 56, r: 23, size: 82, fuel: 105, roll: 3.6, exit: .74 },
  heavy: { name: 'Heavy jet',   speed: 62, r: 30, size: 112, fuel: 100, roll: 4.8, exit: .84 },
  heli:  { name: 'Helicopter',  speed: 40, r: 17, size: 60, fuel: 125, roll: 4.2, exit: 0 },
};
const WAIT = 100, TAU = Math.PI * 2;
export const hyp = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
export const wrap = a => { a = (a + Math.PI) % TAU; return (a < 0 ? a + TAU : a) - Math.PI; };
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export function rng(seed) { let s = seed >>> 0; return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

export class Game {
  // shift: an entry of airport.shifts, or airport.endless
  constructor(airport, shift, { seed = shift.seed || 1, pace = 1 } = {}) {
    this.airport = airport; this.shift = shift; this.pace = pace; this.rand = rng(seed); this.t = 0; this.nextId = 1;
    this.planes = []; this.coming = []; this.events = []; this.strikes = 0; this.landed = 0; this.departed = 0; this.lost = 0; this.goarounds = 0; this.onTime = 0; this.score = 0;
    this.spawned = 0; this.total = shift.endless ? Infinity : shift.planes; this.nextSpawn = shift.first ?? 1.5; this.over = false; this.won = false; this.lastArrival = true;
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
  dropPath(p) { p.path = []; p.land = null; p.exitSet = false; p.pen = null; }
  canSteer(p) { return p.state === 'hold' || (p.state === 'fly' && !(p.land && this.left(p) < LOCK)); }
  begin(id) {
    const p = this.find(id); if (!p || this.over || !this.canSteer(p)) return false;
    if (p.state === 'hold') { p.route = []; p.go = false; p.exitSet = false; p.penStart = { x: p.x, y: p.y }; p.pen = { x: p.x, y: p.y, live: true }; return true; }
    // the old line stays in use until the new one has really started
    p.pen = { x: p.x, y: p.y, live: true, fresh: true }; return true;
  }
  tail(p) { // last point and direction of the line being drawn
    const l = p.state === 'hold' ? p.route : p.path;
    if (!l.length) return p.state === 'hold' ? null : { x: p.x, y: p.y, a: p.a };
    const b = l[l.length - 1], a = l.length > 1 ? l[l.length - 2] : p; return { x: b.x, y: b.y, a: Math.atan2(b.y - a.y, b.x - a.x) };
  }
  // Adds a pen position. Returns 'land', 'exit' when the line has snapped to its goal, a reason string when refused, or ''.
  extend(id, x, y) {
    const p = this.find(id); if (!p || !p.pen || !p.pen.live) return '';
    x = clamp(x, 12, W - 12); y = clamp(y, 12, H - 12);
    const pen = p.pen, d = hyp(pen.x, pen.y, x, y);
    if (p.state === 'hold') {
      if (!p.route.length) { if (hyp(p.penStart.x, p.penStart.y, x, y) < 90) return ''; const e = this.takeoffEnd(p); p.route = [{ x: e.x, y: e.y }, { x: e.x + e.dx * 55, y: e.y + e.dy * 55 }]; this.arc(p.route, x, y, 38); if (this.clip(p.route, pen)) return 'storm'; pen.x = x; pen.y = y; return this.snap(p, x, y); }
    } else if (pen.fresh) {
      if (hyp(p.x, p.y, x, y) < 48) return '';
      this.dropPath(p); p.pen = pen; pen.fresh = false; this.arc(p.path, x, y, 34, p); if (this.clip(p.path, pen)) return 'storm'; pen.x = x; pen.y = y; return this.snap(p, x, y);
    }
    if (d < 12) return '';
    const list = p.state === 'hold' ? p.route : p.path, n = Math.ceil(d / 16);
    const px = pen.x, py = pen.y;
    for (let i = 1; i <= n; i++) {
      const qx = px + (x - px) * i / n, qy = py + (y - py) * i / n;
      if (this.inStorm(qx, qy)) { pen.blocked = true; return 'storm'; }
      pen.blocked = false; list.push({ x: qx, y: qy }); pen.x = qx; pen.y = qy;
      const s = this.snap(p, qx, qy); if (s) return s;
    }
    return '';
  }
  end(id) {
    const p = this.find(id); if (!p || !p.pen) return ''; const pen = p.pen; p.pen = null;
    if (p.state === 'hold') { if (!p.exitSet && p.route.length < 3) { p.route = []; } p.go = true; this.emit('go', { id }); return 'go'; } // a plain tap also clears it for take-off
    if (!pen.fresh && !p.land && !p.exitSet) { while (p.path.length && this.inStorm(p.path[p.path.length - 1].x, p.path[p.path.length - 1].y, 38)) p.path.pop(); this.smooth(p.path); } // leave room to turn away
    return '';
  }
  smooth(l) { for (let k = 0; k < 2; k++) for (let i = 1; i < l.length - 1; i++) { l[i].x = (l[i - 1].x + 2 * l[i].x + l[i + 1].x) / 4; l[i].y = (l[i - 1].y + 2 * l[i].y + l[i + 1].y) / 4; } }
  // A believable turn from where the plane is pointing toward the pen, then straight to it.
  arc(list, tx, ty, R, from) {
    let x, y, a; if (from) { x = from.x; y = from.y; a = from.a; } else { const q = list[list.length - 1], o = list[list.length - 2]; x = q.x; y = q.y; a = Math.atan2(q.y - o.y, q.x - o.x); }
    const turn = wrap(Math.atan2(ty - y, tx - x) - a) < 0 ? -1 : 1, st = 9;
    for (let i = 0; i < 60; i++) {
      const w = wrap(Math.atan2(ty - y, tx - x) - a); if (Math.abs(w) < st / R + .01 || hyp(x, y, tx, ty) < 14) break;
      a += turn * st / R; x += Math.cos(a) * st; y += Math.sin(a) * st; list.push({ x, y });
    }
    const d = hyp(x, y, tx, ty), n = Math.ceil(d / 16); for (let i = 1; i <= n; i++) list.push({ x: x + (tx - x) * i / n, y: y + (ty - y) * i / n });
  }
  clip(list, pen) { const i = this.storms.length ? list.findIndex(q => this.inStorm(q.x, q.y)) : -1; if (i < 0) return false; list.length = Math.max(1, i); const q = list[list.length - 1]; pen.x = q.x; pen.y = q.y; return true; }
  takeoffEnd(p) { const r = this.runways[p.run], e = r.ends[r.active], o = r.ends[1 - r.active]; return { x: o.x, y: o.y, dx: e.dx, dy: e.dy }; }
  funnelAt(r, x, y) { // where a point sits in the landing funnel of the active end: along (0 at the runway) and across
    const e = r.ends[r.active], rx = x - e.x, ry = y - e.y; return { along: -(rx * e.dx + ry * e.dy), across: -rx * e.dy + ry * e.dx, e };
  }
  snap(p, x, y) {
    const dep = p.dep, list = p.state === 'hold' ? p.route : p.path;
    if (dep) {
      const g = this.exits[p.exit]; if (!this.atExit(g, x, y, 70)) return '';
      const ox = g.edge === 'l' ? -120 : g.edge === 'r' ? W + 120 : g.x, oy = g.edge === 't' ? -120 : g.edge === 'b' ? H + 120 : g.y;
      if (p.pen) p.pen.live = false; if (list.length > 6) this.smooth(list); list.push({ x: (x + g.x) / 2, y: (y + g.y) / 2 }, { x: ox, y: oy }); p.exitSet = true; this.emit('routed', { id: p.id, exit: g.i }); return 'exit';
    }
    if (p.kind === 'heli') for (const q of this.pads) if (hyp(q.x, q.y, x, y) < 58) { if (p.pen) p.pen.live = false; if (list.length > 6) this.smooth(list); list.push({ x: q.x, y: q.y }); p.land = { pad: true, r: q.i }; this.emit('routed', { id: p.id }); return 'land'; }
    let why = '';
    for (const r of this.runways) {
      const f = this.funnelAt(r, x, y); if (f.along < 26 || f.along > FUNNEL || Math.abs(f.across) > 26 + (MOUTH - 26) * f.along / FUNNEL) continue;
      if (p.kind === 'heli') { why = 'pad'; continue; }
      if (!r.kinds.includes(p.kind)) { why = 'kind'; continue; }
      if (!this.open(r)) { why = 'closed'; continue; }
      const t = this.tail(p), e = f.e, off = Math.abs(wrap(t.a - Math.atan2(e.dy, e.dx)));
      if (off > (f.along > 110 ? 1.95 : f.along > 60 ? 1.1 : .6)) { why = 'angle'; continue; }
      if (p.pen) p.pen.live = false; if (list.length > 6) this.smooth(list);
      const join = Math.max(12, f.along - 90), k = Math.min(60, (f.along - join) * .6), cx = e.x - e.dx * join, cy = e.y - e.dy * join;
      const x1 = x + Math.cos(t.a) * k, y1 = y + Math.sin(t.a) * k, x2 = cx - e.dx * k, y2 = cy - e.dy * k;
      for (let i = 1; i <= 8; i++) { const u = i / 8, v = 1 - u; list.push({ x: v * v * v * x + 3 * v * v * u * x1 + 3 * v * u * u * x2 + u * u * u * cx, y: v * v * v * y + 3 * v * v * u * y1 + 3 * v * u * u * y2 + u * u * u * cy }); }
      list.push({ x: e.x, y: e.y }); p.land = { r: r.i, end: r.active }; this.emit('routed', { id: p.id, r: r.i }); return 'land';
    }
    return why;
  }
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
      const p = { id: this.nextId++, kind, dep: true, state: 'hold', run: r.i, exit: Math.floor(this.rand() * this.exits.length), path: [], route: [], go: false, wait: WAIT, born: this.t, safe: 0, alt: 0, clock: 0 };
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
    for (let i = this.coming.length - 1; i >= 0; i--) { const c = this.coming[i]; if (this.t >= c.at) { this.coming.splice(i, 1); this.planes.push({ id: this.nextId++, kind: c.kind, dep: false, state: 'fly', x: c.x, y: c.y, a: c.a, path: [], land: null, fuel: KINDS[c.kind].fuel, born: this.t, safe: 0, alt: 1, clock: 0 }); this.emit('arrived', { id: this.nextId - 1 }); } }
    if (!this.planes.length && !this.coming.length && this.spawned) this.nextSpawn = Math.min(this.nextSpawn, this.t + .6); // never leave the sky empty
    this.weather(f);
    for (const r of this.runways) if (r.busy > 0) r.busy = Math.max(0, r.busy - f);
    for (const q of this.pads) if (q.busy > 0) q.busy = Math.max(0, q.busy - f);
    const line = {}; for (const p of [...this.planes]) { if (p.safe > 0) p.safe -= f; p.clock += f; this[p.state](p, f, line); if (this.over) return; }
    this.separation();
    if (this.spawned >= this.total && !this.planes.length && !this.coming.length && !this.over) { this.over = this.won = true; this.emit('won'); }
  }
  strike(why, p, q) { this.strikes++; this.emit('strike', { why, id: p.id, other: q && q.id, x: q ? (p.x + q.x) / 2 : p.x, y: q ? (p.y + q.y) / 2 : p.y }); if (this.strikes >= STRIKES) { this.over = true; this.emit('lost', { why }); } }
  remove(p) { const i = this.planes.indexOf(p); if (i >= 0) this.planes.splice(i, 1); }
  done(p) { const quick = this.t - p.born < (p.dep ? 60 : 62) / this.pace; if (quick) this.onTime++; const pts = 100 + (quick ? 50 : 0); this.score += pts; p.dep ? this.departed++ : this.landed++; this.emit(p.dep ? 'departed' : 'landed', { id: p.id, pts, quick, x: p.x, y: p.y }); }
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
    const e = r.ends[r.active]; p.state = 'takeoff'; p.clock = 0; p.from = { x: p.x, y: p.y, a: p.a }; p.e = { ...e }; p.endPt = this.takeoffEnd(p); r.busy = need * (this.fog > .5 ? 1.25 : 1); this.emit('takeoff', { id: p.id });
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
    if (p.land && !p.land.pad && last < 46) { const r = this.runways[p.land.r]; if (this.busy(r)) return this.goAround(p, 'busy'); if (r.closed) return this.goAround(p, 'closed'); r.busy = k.roll * (this.fog > .5 ? 1.5 : 1) + .7; p.state = 'touch'; p.e = r.ends[p.land.end]; p.clock = 0; p.path = []; p.start = { x: p.x, y: p.y }; p.slow = this.fog > .5 ? 1.5 : 1; this.done(p); return; }
    if (p.land && p.land.pad && last < 20) { const q = this.pads[p.land.r]; if (q.busy > 0) return this.goAround(p, 'busy'); q.busy = k.roll; p.state = 'pad'; p.clock = 0; p.path = []; this.done(p); return; }
    const locked = p.land && last < LOCK + 60;
    if (p.path.length && !locked && this.storms.length) { let d = 0, x = p.x, y = p.y, hit = null; for (const q of p.path) { d += hyp(x, y, q.x, q.y); x = q.x; y = q.y; if (d > 60) break; if ((hit = this.inStorm(x, y))) break; } if (hit) { this.dropPath(p); this.emit('stormturn', { id: p.id }); } }
    if (p.path.length) {
      let go = v * f; const ox = p.x, oy = p.y;
      while (go > 0 && p.path.length) { const q = p.path[0], d = hyp(p.x, p.y, q.x, q.y); if (d <= go) { p.x = q.x; p.y = q.y; go -= d; p.path.shift(); } else { p.x += (q.x - p.x) / d * go; p.y += (q.y - p.y) / d * go; go = 0; } }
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
    const fl = this.planes.filter(p => p.state === 'fly'); this.warnIn = (this.warnIn || 0) - 1; const look = this.warnIn <= 0; if (look) { this.warnIn = 6; for (const p of fl) { p.warn = 0; p.next = this.ahead(p, .4, 9); } } // looking ahead is slow work, so not on every step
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
  stars() { if (!this.won) return 0; const f = this.onTime / Math.max(1, this.handled); return this.strikes === 0 && f >= .8 ? 3 : this.strikes <= 1 && f >= .5 ? 2 : 1; }
}
