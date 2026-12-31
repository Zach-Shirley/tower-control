// Everything on the canvas. Reads the game, never changes it.
import { W, H, KINDS, FUNNEL, MOUTH, hyp } from './sim.js';
export const MX = 260, MY = 420; // how far the painted ground reaches past the field
export const GATE = ['#58c4ff', '#d8a2ff', '#ffa27d'];
const GROUND = { farm: '#3c4d2a', coast: '#2c4a48', river: '#2f4730', desert: '#7a4a32', island: '#1c5a66', snow: '#3a4654' }, GREEN = '#8ef0b0', AMBER = '#ffb43a', TAU = Math.PI * 2;
const img = src => { const i = new Image(); i.src = src; return i; }, sprites = {}, shades = {}, grounds = {};
for (const k in KINDS) { sprites[k] = img(`art/${k}.png`); sprites[k].onload = () => { const c = document.createElement('canvas'); c.width = c.height = 192; const x = c.getContext('2d'); x.filter = 'blur(2px)'; x.drawImage(sprites[k], 0, 0, 192, 192); x.filter = 'none'; x.globalCompositeOperation = 'source-in'; x.fillStyle = '#050a0c'; x.fillRect(0, 0, 192, 192); shades[k] = c; }; }
export function preload(a) { const n = a.id + (innerWidth > innerHeight * 1.05 ? '-w' : ''); return grounds[n] ??= img(`art/${n}.jpg`); }
let cloud; function cloudSprite() { // drawn once: a dark, layered storm cell
  const c = document.createElement('canvas'); c.width = c.height = 420; const x = c.getContext('2d'); let s = 7; const r = () => (s = s * 16807 % 2147483647) / 2147483647;
  for (let i = 0; i < 150; i++) { const a = r() * TAU, d = Math.sqrt(r()) * 150, q = 32 + r() * 46, X = 210 + Math.cos(a) * d, Y = 210 + Math.sin(a) * d, v = 34 + r() * 42 + (1 - i / 150) * -14, g = x.createRadialGradient(X - 6, Y - 8, 2, X, Y, q); g.addColorStop(0, `rgba(${v + 22},${v + 28},${v + 38},.42)`); g.addColorStop(1, `rgba(${v},${v + 5},${v + 13},0)`); x.fillStyle = g; x.fillRect(X - q, Y - q, 2 * q, 2 * q); }
  return c;
}
export class View {
  constructor(canvas) { this.c = canvas; this.x = canvas.getContext('2d', { alpha: false }); this.pops = []; this.shake = 0; this.flash = 0; this.layout(56); }
  layout(bar) {
    const w = innerWidth, h = innerHeight; this.w = w; this.h = h; let d = Math.min(devicePixelRatio || 1, 2); if (w * h * d * d > 3.6e6) d = Math.sqrt(3.6e6 / w / h); this.d = d;
    this.c.width = Math.round(w * d); this.c.height = Math.round(h * d); this.wide = w > h * 1.05;
    const top = bar, room = h - top - (this.wide ? 4 : 8), fw = this.wide ? H : W, fh = this.wide ? W : H; this.k = Math.min((w - 4) / fw, room / fh); this.ox = (w - fw * this.k) / 2; this.oy = top + Math.max(0, (room - fh * this.k) * (this.wide ? .5 : .28));
  }
  toField(sx, sy) { const a = (sx - this.ox) / this.k, b = (sy - this.oy) / this.k; return this.wide ? { x: W - b, y: a } : { x: a, y: b }; }
  toScreen(x, y) { return this.wide ? { x: this.ox + y * this.k, y: this.oy + (W - x) * this.k } : { x: this.ox + x * this.k, y: this.oy + y * this.k }; }
  field(dx = 0, dy = 0) { const d = this.d, k = this.k * d; this.wide ? this.x.setTransform(0, -k, k, 0, (this.ox + dx) * d, (this.oy + dy) * d + W * k) : this.x.setTransform(k, 0, 0, k, (this.ox + dx) * d, (this.oy + dy) * d); }
  text(s, x, y, size, color, bold = true, angle = 0) { const X = this.x; X.save(); X.translate(x, y); X.rotate((this.wide ? Math.PI / 2 : 0) + angle); X.font = `${bold ? 700 : 400} ${size}px B612, sans-serif`; X.textAlign = 'center'; X.textBaseline = 'middle'; X.fillStyle = color; X.fillText(s, 0, size * .05); X.restore(); }
  pop(x, y, s, color) { this.pops.push({ x, y, s, color, t: 0 }); }
  draw(g, dt, ui = {}) {
    const X = this.x, T = this.time = (this.time || 0) + dt, px = 1 / this.k; this.px = px; let sx = 0, sy = 0; if (this.shake > 0 && ui.shake !== false) { const a = this.shake * this.shake * 13; sx = Math.sin(T * 71) * a; sy = Math.sin(T * 93) * a; } this.shake = Math.max(0, this.shake - dt * 1.7);
    X.setTransform(1, 0, 0, 1, 0, 0); X.fillStyle = GROUND[g.airport.look]; X.fillRect(0, 0, this.c.width, this.c.height); this.field(sx, sy);
    const im = preload(g.airport); if (im.complete && im.naturalWidth) X.drawImage(im, -MX, -MY, W + 2 * MX, H + 2 * MY);
    X.fillStyle = g.airport.look === 'snow' ? '#0a10180d' : '#0a101838'; X.fillRect(-1200, -1200, W + 2400, H + 2400); // calmer ground, so planes and lines stand out
    X.fillStyle = '#060a0c50'; const O = 1200; X.beginPath(); X.rect(-O, -O, W + 2 * O, H + 2 * O); X.rect(0, 0, W, H); X.fill('evenodd');
    X.strokeStyle = '#ffffff26'; X.lineWidth = 1.5 * px; X.strokeRect(0, 0, W, H);
    const held = (ui.held || []).map(id => g.find(id)).filter(Boolean);
    for (const r of g.runways) this.taxiway(r, g.mods.built, T); for (const r of [...g.runways].sort((a, b) => g.open(a) - g.open(b))) this.runway(g, r); for (const q of g.pads) this.pad(g, q, held);
    if (g.mods.built.lights) for (const r of g.runways) this.lights(g, r, T); if (g.mods.built.radar) this.radar(T);
    for (const r of g.runways) this.funnel(g, r, held); for (const e of g.exits) this.gate(g, e, held);
    for (const p of held) if (p.pen && p.pen.raw && p.pen.live) this.finger(p.pen);
    for (const p of g.planes) this.path(g, p, held.includes(p));
    const low = g.planes.filter(p => p.state !== 'fly'), high = g.planes.filter(p => p.state === 'fly'); for (const p of low) this.plane(g, p, held.includes(p)); for (const p of high) this.shadow(p); for (const p of high) this.plane(g, p, held.includes(p));
    for (const s of g.storms) this.storm(s); if (g.fog > 0) this.mist(g.fog);
    for (const c of g.coming) this.incoming(g, c);
    for (const p of g.planes) this.tag(g, p); if (ui.guide) this.guide(ui.guide);
    for (let i = this.pops.length - 1; i >= 0; i--) { const q = this.pops[i]; q.t += dt; if (q.t > 1.5) { this.pops.splice(i, 1); continue; } const u = q.t / 1.5, up = 34 * px * (1 - (1 - u) * (1 - u)); X.globalAlpha = Math.min(1, 3 * (1 - u)); const x = q.x + (this.wide ? up : 0), y = q.y - (this.wide ? 0 : up); this.text(q.s, x + px, y + px, 17 * px, '#0008'); this.text(q.s, x, y, 17 * px, q.color); X.globalAlpha = 1; }
    if (g.airport.look === 'snow' && ui.shake !== false) this.snow(T);
  }
  // --- what a grown airport has added
  lights(g, r, T) { // rows of lamps leading in to both ends, flashing toward the runway
    const X = this.x, n = g.mods.built.lights; for (const e of r.ends) { X.save(); X.translate(e.x, e.y); X.rotate(Math.atan2(e.dy, e.dx)); for (let i = 1; i <= 5; i++) { const x = -14 - i * 24, hot = (5 - i) === Math.floor(T * 7 % 9), w = 9 + i * 3; X.fillStyle = '#6c7376'; X.fillRect(x - 1.5, -w, 3, w * 2); for (let y = -w; y <= w; y += w / n) { X.fillStyle = '#fff3c4'; X.globalAlpha = hot ? .5 : .16; X.beginPath(); X.arc(x, y, 8, 0, TAU); X.fill(); X.globalAlpha = 1; X.fillStyle = hot ? '#ffffff' : '#ffe08a'; X.beginPath(); X.arc(x, y, 2.6, 0, TAU); X.fill(); } } X.restore(); }
  }
  radar(T) { const X = this.x; X.save(); X.translate(212, 745); X.fillStyle = '#0004'; X.beginPath(); X.arc(5, 7, 27, 0, TAU); X.fill(); X.fillStyle = '#c9cfcd'; X.beginPath(); X.arc(0, 0, 26, 0, TAU); X.fill(); X.fillStyle = '#9ea7a6'; X.beginPath(); X.arc(0, 0, 18, 0, TAU); X.fill(); X.rotate(T * 1.6); X.fillStyle = GREEN; X.globalAlpha = .13; X.beginPath(); X.moveTo(0, 0); X.arc(0, 0, 74, -.42, .42); X.fill(); X.globalAlpha = 1; X.fillStyle = '#b3242f'; X.beginPath(); X.moveTo(3, -24); X.quadraticCurveTo(15, 0, 3, 24); X.lineTo(-4, 24); X.quadraticCurveTo(7, 0, -4, -24); X.fill(); X.fillStyle = '#39444a'; X.fillRect(-7, -3, 16, 6); X.restore(); }
  taxiway(r, built = {}, T = 0) {
    const X = this.x, L = r.len, s = r.side; X.save(); X.translate(r.x, r.y); X.rotate(r.ang);
    X.fillStyle = '#4d5355'; X.fillRect(-L / 2 - 14, s * 54 - 15, L + 28, 30); for (const x of [-L / 2 + 4, L / 2 - 4]) X.fillRect(x - 15, Math.min(0, s * 54), 30, 54);
    for (let i = 0; i < (built.turnoff || 0); i++) for (const e of [-1, 1]) { const x = e * (L * .13 + i * 58); X.strokeStyle = '#4d5355'; X.lineWidth = 24; X.beginPath(); X.moveTo(x - e * 34, 0); X.quadraticCurveTo(x, s * 6, x + e * 22, s * 54); X.stroke(); X.strokeStyle = '#8ef0b0'; X.lineWidth = 2; X.setLineDash([5, 6]); X.beginPath(); X.moveTo(x - e * 34, 0); X.quadraticCurveTo(x, s * 6, x + e * 22, s * 54); X.stroke(); X.setLineDash([]); }
    for (let i = 0; i < (built.crew || 0) * 2; i++) { const u = (T * .035 + i * .29 + r.i * .13) % 1, back = u > .5, x = (back ? 1.5 - 2 * u : 2 * u - .5) * L * .8, y = s * (54 + (back ? 8 : -8)), k = back ? -1 : 1; X.fillStyle = '#0005'; X.fillRect(x - 9, y - 3, 22, 11); X.fillStyle = i % 2 ? '#ffb43a' : '#f3f1ec'; X.fillRect(x - 11, y - 5, 22, 10); X.fillStyle = '#29343a'; X.fillRect(x + k * 6 - 2.5, y - 4, 5, 8); }
    X.strokeStyle = '#d9b84a99'; X.lineWidth = 1.6; X.beginPath(); X.moveTo(-L / 2, s * 54); X.lineTo(L / 2, s * 54); X.stroke();
    X.restore();
  }
  runway(g, r) {
    const X = this.x, L = r.len, w = 50, dim = !g.open(r); X.save(); X.translate(r.x, r.y); X.rotate(r.ang); const night = g.airport.look === 'snow';
    X.fillStyle = '#0003'; X.fillRect(-L / 2 - 22 + 4, -w / 2 - 2, L + 44, w + 10); X.fillStyle = '#565b5c'; X.fillRect(-L / 2 - 22, -w / 2 - 4, L + 44, w + 8); X.fillStyle = '#2b2f32'; X.fillRect(-L / 2 - 16, -w / 2, L + 32, w);
    X.fillStyle = '#1b1e2066'; for (const e of [-1, 1]) for (let i = 0; i < 5; i++) X.fillRect(e * (L / 2 - 62) - 46 + i * 5, -14 + i * 5.5, 80, 3); // tyre marks
    X.fillStyle = '#e9e7df'; for (const e of [-1, 1]) for (let i = 0; i < 6; i++) X.fillRect(e * (L / 2 - 13) - 11, -20 + i * 7.2, 22, 4); X.fillRect(-L / 2 - 14, -w / 2 + 2, L + 28, 1.4); X.fillRect(-L / 2 - 14, w / 2 - 3.4, L + 28, 1.4);
    for (let x = -L / 2 + 74; x < L / 2 - 86; x += 32) X.fillRect(x, -1.2, 18, 2.4); for (const e of [-1, 1]) for (const y of [-13, 9]) X.fillRect(e * (L / 2 - 92) - 13, y, 26, 4);
    if (r.closed || (g.plow && g.plow.r === r.i && g.plow.on)) { const u = g.plow ? Math.min(1, (g.t - g.plow.start) / g.plow.last) : .5, x = -L / 2 + L * u; X.fillStyle = '#eef4f8'; X.globalAlpha = .82; X.fillRect(x, -w / 2, L / 2 - x + 16, w); X.globalAlpha = 1; X.fillStyle = '#ffb43a'; X.fillRect(x - 26, -13, 22, 26); X.fillStyle = '#20282c'; X.fillRect(x - 22, -10, 9, 20); X.fillStyle = '#cfd8dc'; X.fillRect(x - 4, -20, 5, 40); }
    if (dim) { X.fillStyle = '#5a0e1466'; X.fillRect(-L / 2 - 16, -w / 2, L + 32, w); X.strokeStyle = '#ff6d75'; X.lineWidth = 7; for (const x of r.closed ? [0] : [-L / 4, L / 4]) { X.beginPath(); X.moveTo(x - 15, -15); X.lineTo(x + 15, 15); X.moveTo(x + 15, -15); X.lineTo(x - 15, 15); X.stroke(); } }
    // edge lights
    X.fillStyle = night ? '#ffe9b8' : '#fff4d6'; for (let x = -L / 2 - 12; x <= L / 2 + 12; x += (L + 24) / 14) for (const y of [-w / 2 - 1, w / 2 + 1]) { if (night) { X.globalAlpha = .22; X.beginPath(); X.arc(x, y, 9, 0, TAU); X.fill(); X.globalAlpha = 1; } X.beginPath(); X.arc(x, y, 1.9, 0, TAU); X.fill(); }
    X.restore();
    for (let i = 0; i < 2; i++) { const e = r.ends[i], n = Math.round((Math.atan2(e.dy, e.dx) * 180 / Math.PI + 90 + 720) % 360 / 10) || 36, a = Math.atan2(e.dy, e.dx) + Math.PI / 2; X.save(); X.translate(e.x + e.dx * 46, e.y + e.dy * 46); X.rotate(a); X.font = '700 22px B612, sans-serif'; X.textAlign = 'center'; X.textBaseline = 'middle'; X.fillStyle = '#e9e7df'; X.fillText(String(n).padStart(2, '0'), 0, 0); X.restore(); }
  }
  funnel(g, r, held) {
    if (!g.open(r)) return; const X = this.x, e = r.ends[r.active], T = this.time, take = held.find(p => !p.dep), can = take && r.kinds.includes(take.kind), soon = g.plow && g.plow.r === r.i, col = soon ? AMBER : GREEN, MO = MOUTH * g.mods.mouth; if (take && !can) return;
    X.save(); X.translate(e.x, e.y); X.rotate(Math.atan2(e.dy, e.dx)); const a = can ? .34 + .1 * Math.sin(T * 7) : .17;
    X.beginPath(); X.moveTo(-20, -24); X.lineTo(-FUNNEL, -MO); X.quadraticCurveTo(-FUNNEL + 26, 0, -FUNNEL, MO); X.lineTo(-20, 24); X.closePath(); X.fillStyle = col; X.globalAlpha = a; X.fill(); X.globalAlpha = can ? .95 : .5; X.strokeStyle = col; X.lineWidth = 1.6 * this.px; X.stroke();
    X.lineWidth = 7; X.lineJoin = 'round'; X.lineCap = 'round'; for (let i = 0; i < 3; i++) { const u = (i + T * .55 % 1) / 3, x = -FUNNEL + 34 + u * (FUNNEL - 70), s = 26 - 13 * u; X.globalAlpha = Math.sin(u * Math.PI) * (can ? 1 : .75); X.beginPath(); X.moveTo(x - s * .7, -s); X.lineTo(x, 0); X.lineTo(x - s * .7, s); X.stroke(); } X.restore();
  }
  pad(g, q, held) { const X = this.x, take = held.some(p => !p.dep && p.kind === 'heli'); X.save(); X.translate(q.x, q.y); X.fillStyle = '#0004'; X.beginPath(); X.arc(4, 5, 49, 0, TAU); X.fill(); X.fillStyle = '#3a4043'; X.beginPath(); X.arc(0, 0, 47, 0, TAU); X.fill(); X.strokeStyle = '#ece9df'; X.lineWidth = 4; X.beginPath(); X.arc(0, 0, 37, 0, TAU); X.stroke(); this.text('H', 0, 0, 44, '#ece9df'); X.strokeStyle = GREEN; X.globalAlpha = take ? 1 : .55; X.lineWidth = (take ? 4 : 2) * this.px; X.setLineDash([12, 9]); X.lineDashOffset = -this.time * 14; X.beginPath(); X.arc(0, 0, 58, 0, TAU); X.stroke(); X.restore(); }
  gate(g, e, held) {
    const X = this.x, c = GATE[e.i], hot = held.some(p => p.dep && p.exit === e.i), need = hot || g.planes.some(p => p.dep && p.exit === e.i && p.state !== 'gone'); X.save(); X.translate(e.x, e.y); X.rotate(e.edge === 'l' ? Math.PI : e.edge === 'r' ? 0 : e.edge === 't' ? -Math.PI / 2 : Math.PI / 2); X.globalAlpha = need ? 1 : .45;
    const gr = X.createLinearGradient(-90, 0, 0, 0); gr.addColorStop(0, c + '00'); gr.addColorStop(1, c + (hot ? 'aa' : '55')); X.fillStyle = gr; X.fillRect(-90, -90, 90, 180); X.fillStyle = c; X.fillRect(-7, -90, 7, 180); X.restore(); 
    X.globalAlpha = need ? 1 : .6; const ix = e.edge === 'l' ? 38 : e.edge === 'r' ? W - 38 : e.x, iy = e.edge === 't' ? 38 : e.edge === 'b' ? H - 38 : e.y; X.fillStyle = c; X.beginPath(); X.arc(ix, iy, (hot ? 27 + 2 * Math.sin(this.time * 7) : 25), 0, TAU); X.fill(); this.text(e.n, ix, iy, 31, '#10181b'); X.globalAlpha = 1;
  }
  path(g, p, held) {
    const X = this.x, l = p.state === 'hold' || p.state === 'takeoff' ? p.route : p.state === 'fly' ? p.path : null; if (!l || !l.length) return; const c = p.dep ? (p.exitSet || held ? GATE[p.exit] : '#ffffff') : p.land ? GREEN : '#ffffff';
    X.beginPath(); if (p.state === 'fly') X.moveTo(p.x, p.y); else X.moveTo(l[0].x, l[0].y); for (let i = 0; i < l.length - 1; i++) X.quadraticCurveTo(l[i].x, l[i].y, (l[i].x + l[i + 1].x) / 2, (l[i].y + l[i + 1].y) / 2); const z = l[l.length - 1]; X.lineTo(z.x, z.y);
    X.lineCap = X.lineJoin = 'round'; X.strokeStyle = '#05090b'; X.globalAlpha = .34; X.lineWidth = 5.5 * this.px; X.stroke(); X.globalAlpha = held ? 1 : .88; X.strokeStyle = c; X.lineWidth = (held ? 3.4 : 2.5) * this.px; if (!p.land && !p.exitSet) X.setLineDash([9 * this.px, 6 * this.px]); X.stroke(); X.setLineDash([]); X.globalAlpha = 1;
    if (!p.land && !p.exitSet) { X.fillStyle = c; X.beginPath(); X.arc(z.x, z.y, 4.5 * this.px, 0, TAU); X.fill(); }
  }
  finger(pen) { const X = this.x, l = pen.raw; X.beginPath(); X.moveTo(l[0].x, l[0].y); for (const q of l) X.lineTo(q.x, q.y); X.lineCap = X.lineJoin = 'round'; X.strokeStyle = '#fff'; X.globalAlpha = .28; X.lineWidth = 2 * this.px; X.stroke(); X.globalAlpha = 1; } // faint: what the finger drew. The bold line is what the plane will fly.
  size(p) { return KINDS[p.kind].size * Math.max(1, .40 / this.k) * (.8 + .2 * p.alt); }
  shadow(p) { const im = shades[p.kind]; if (!im || p.alt <= .02) return; const X = this.x, s = this.size(p) * 1.15 * .94, o = 10 + p.alt * 22; X.save(); X.globalAlpha = .36; X.translate(p.x + (this.wide ? -o * .9 : o * .7), p.y + (this.wide ? o * .7 : o * .9)); X.rotate(p.a); X.drawImage(im, -s / 2, -s / 2, s, s); X.restore(); }
  plane(g, p, held) {
    const X = this.x, s = this.size(p) * 1.15, im = sprites[p.kind], T = this.time; X.save(); X.translate(p.x, p.y); if (p.fade !== undefined) X.globalAlpha = p.fade;
    if (held) { X.strokeStyle = '#fff'; X.lineWidth = 2 * this.px; X.beginPath(); X.arc(0, 0, s * .62, 0, TAU); X.stroke(); }
    if (p.safe > 0 && p.state === 'fly' && Math.sin(T * 14) > 0) X.globalAlpha *= .55; X.rotate(p.a);
    if (p.state === 'fly' && p.kind !== 'prop' && p.kind !== 'heli') { X.fillStyle = '#ffffff'; for (const y of p.kind === 'heavy' ? [-.17, .17] : [-.16, .16]) { const q = X.globalAlpha; X.globalAlpha = q * .16 * p.alt; X.beginPath(); X.moveTo(-s * .05, y * s - 1.6); X.lineTo(-s * 1.15, y * s - 3.2); X.lineTo(-s * 1.15, y * s + 3.2); X.lineTo(-s * .05, y * s + 1.600); X.fill(); X.globalAlpha = q; } }
    if (im.complete && im.naturalWidth) X.drawImage(im, -s / 2, -s / 2, s, s); else { X.fillStyle = '#fff'; X.beginPath(); X.moveTo(s * .4, 0); X.lineTo(-s * .3, -s * .3); X.lineTo(-s * .15, 0); X.lineTo(-s * .3, s * .3); X.fill(); }
    if (p.kind === 'prop') { X.fillStyle = '#e8edf055'; X.beginPath(); X.ellipse(s * .345, 0, s * .012, s * .13, 0, 0, TAU); X.fill(); }
    if (p.kind === 'heli') { X.fillStyle = '#dfe8ea30'; X.beginPath(); X.arc(0, 0, s * .47, 0, TAU); X.fill(); X.strokeStyle = '#10161899'; X.lineWidth = s * .026; const a = T * (p.state === 'pad' ? 9 : 17); for (let i = 0; i < 4; i++) { X.beginPath(); X.moveTo(0, 0); X.lineTo(Math.cos(a + i * TAU / 4) * s * .46, Math.sin(a + i * TAU / 4) * s * .46); X.stroke(); } }
    if (p.kind !== 'heli' && p.state !== 'hold') { const y = s * (p.kind === 'prop' ? .43 : .415), bx = p.kind === 'prop' ? .02 : p.kind === 'jet' ? -.17 : -.23; X.fillStyle = '#ff5058'; X.beginPath(); X.arc(s * bx, -y, s * .017, 0, TAU); X.fill(); X.fillStyle = '#5dff9a'; X.beginPath(); X.arc(s * bx, y, s * .017, 0, TAU); X.fill(); if ((T * 1.1 + p.id * .37) % 1 < .09) { X.fillStyle = '#fff'; X.beginPath(); X.arc(s * -.40, 0, s * .03, 0, TAU); X.fill(); } }
    X.restore();
  }
  tag(g, p) { // rings, fuel and gate letters
    const X = this.x, px = this.px, s = this.size(p);
    if (p.state === 'fly' && p.warn) { const c = p.warn > 1 ? '#ff5964' : AMBER; X.strokeStyle = c; X.globalAlpha = p.warn > 1 ? .65 + .35 * Math.sin(this.time * 11) : .85; X.lineWidth = 3 * px; X.beginPath(); X.arc(p.x, p.y, s * .72 + 5 * px, 0, TAU); X.stroke(); X.globalAlpha = 1; }
    const up = (d) => this.wide ? { x: p.x + d, y: p.y } : { x: p.x, y: p.y - d };
    if (p.dep && ['hold', 'takeoff', 'fly'].includes(p.state) && !(p.state === 'fly' && p.exitSet)) { const n = p.state === 'hold' ? { x: p.x - Math.sin(g.runways[p.run].ang) * g.runways[p.run].side * 50 * Math.max(1, .36 / this.k), y: p.y + Math.cos(g.runways[p.run].ang) * g.runways[p.run].side * 50 * Math.max(1, .36 / this.k) } : up(s * .6 + 10 * px), r = 10 * px; X.fillStyle = GATE[p.exit]; X.beginPath(); X.arc(n.x, n.y, r, 0, TAU); X.fill(); this.text(g.exits[p.exit].n, n.x, n.y, 13 * px, '#10181b');
      if (p.state === 'hold' && !p.go) { // white ring: time left to leave on time. Then a grey ring, red once the flight is about to be cancelled.
        const late = p.due <= 0, u = late ? (p.wait < 25 ? p.wait / 25 : 1) : p.due / g.due[1], c = late ? (p.wait < 25 ? '#ff5964' : '#8d989b') : p.due < 9 ? AMBER : '#ffffff'; this.ring(n.x, n.y, r + 3.5 * px, u, c, 3.2);
        X.strokeStyle = '#ffffff'; X.globalAlpha = .35 + .3 * Math.sin(this.time * 4); X.lineWidth = 2 * px; X.beginPath(); X.arc(p.x, p.y, s * .62, 0, TAU); X.stroke(); X.globalAlpha = 1; }
      if (p.state === 'hold' && p.go) { X.strokeStyle = GREEN; X.lineWidth = 2.5 * px; X.beginPath(); X.arc(n.x, n.y, r + 3 * px, 0, TAU); X.stroke(); } }
if (!p.dep && p.state === 'fly') { const low = p.fuel < 25, hurry = !low && p.due > 0 && p.due < 15; if (low || hurry) { // hurry: seconds left to be on time. low: seconds of fuel
      const n = up(s * .6 + 13 * px), v = low ? p.fuel : p.due; X.fillStyle = low ? '#7d1720' : '#10181bdd'; X.beginPath(); X.arc(n.x, n.y, 11 * px, 0, TAU); X.fill(); this.ring(n.x, n.y, 11 * px, v / (low ? 25 : 15), low ? '#ff5964' : AMBER, 3); this.text(String(Math.max(0, Math.ceil(v))), n.x, n.y, 11 * px, '#fff'); } }
  }
  ring(x, y, r, u, c, w) { const X = this.x, px = this.px; X.lineCap = 'butt'; X.strokeStyle = '#0a1012aa'; X.lineWidth = (w + 1) * px; X.beginPath(); X.arc(x, y, r, 0, TAU); X.stroke(); X.strokeStyle = c; X.lineWidth = w * px; X.beginPath(); X.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + TAU * Math.max(0, Math.min(1, u))); X.stroke(); }
  incoming(g, c) { const X = this.x, x = Math.max(26, Math.min(W - 26, c.x)), y = Math.max(26, Math.min(H - 26, c.y)), u = 1 - (c.at - g.t) / 3.2, a = Math.atan2(c.y > H ? -1 : c.y < 0 ? 1 : 0, c.x > W ? -1 : c.x < 0 ? 1 : 0), px = this.px; X.save(); X.translate(x, y); X.fillStyle = '#10181bcc'; X.beginPath(); X.arc(0, 0, 15 * px, 0, TAU); X.fill(); X.strokeStyle = '#fff'; X.lineWidth = 2.5 * px; X.beginPath(); X.arc(0, 0, 15 * px, -Math.PI / 2, -Math.PI / 2 + TAU * u); X.stroke(); X.rotate(a); const im = sprites[c.kind], s = 25 * px; if (im.complete && im.naturalWidth) X.drawImage(im, -s / 2, -s / 2, s, s); X.restore(); }
  storm(s) { const X = this.x; cloud ??= cloudSprite(); const R = s.r * s.k; X.save(); X.translate(s.x, s.y); X.save(); X.rotate(this.time * .05 + s.id); X.globalAlpha = .96 * Math.min(1, s.k * 1.5); X.drawImage(cloud, -R * 1.38, -R * 1.38, R * 2.76, R * 2.76); X.restore(); X.strokeStyle = '#b9d7ea'; X.globalAlpha = .55; X.lineWidth = 2 * this.px; X.setLineDash([8 * this.px, 7 * this.px]); X.beginPath(); X.arc(0, 0, R, 0, TAU); X.stroke(); X.setLineDash([]);
    X.globalAlpha = .4; X.lineWidth = 1.2 * this.px; X.beginPath(); for (let i = 0; i < 26; i++) { const a = i * 2.4, d = Math.sqrt((i * .618) % 1) * R * .85, f = (this.time * 1.7 + i * .37) % 1, x = Math.cos(a) * d, y = Math.sin(a) * d; if (this.wide) { X.moveTo(x - f * 26, y); X.lineTo(x - f * 26 - 12, y - 3); } else { X.moveTo(x, y + f * 26); X.lineTo(x - 3, y + f * 26 + 12); } } X.stroke();
    const z = (this.time + s.id * 1.3) % 5.3; if (z < .22 && s.k > .8) { X.globalAlpha = 1 - z / .22; X.strokeStyle = '#eaf5ff'; X.lineWidth = 2.6 * this.px; const q = Math.floor(this.time / 5.3) * 2.1; X.beginPath(); let x = Math.cos(q) * R * .4, y = -R * .5; X.moveTo(x, y); for (let i = 0; i < 5; i++) { x += Math.sin(q * 7 + i * 5) * R * .2; y += R * .2; X.lineTo(x, y); } X.stroke(); } X.restore(); }
  mist(f) { const X = this.x; X.save(); X.fillStyle = '#c9d3d6'; X.globalAlpha = .2 * f; X.fillRect(-1200, -1200, W + 2400, H + 2400); if (!this.fogs) { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'), g = x.createRadialGradient(128, 128, 0, 128, 128, 128); g.addColorStop(0, '#dfe7e9ff'); g.addColorStop(1, '#dfe7e900'); x.fillStyle = g; x.fillRect(0, 0, 256, 256); this.fogs = c; } X.globalAlpha = .17 * f; for (let i = 0; i < 11; i++) { const s = 520 + (i * 97) % 260, x = (i * 331 + this.time * (7 + i % 4 * 3)) % (W + 900) - 450, y = (i * 547) % (H + 300) - 150; X.drawImage(this.fogs, x - s / 2, y - s / 3, s, s * .66); } X.restore(); }
  snow(T) { const X = this.x; X.setTransform(this.d, 0, 0, this.d, 0, 0); X.fillStyle = '#ffffff'; X.globalAlpha = .5; for (let i = 0; i < 60; i++) { const v = 18 + i % 5 * 9, x = ((i * 173.3 + Math.sin(T * .7 + i) * 16) % this.w + this.w) % this.w, y = (i * 97.7 + T * v) % this.h; X.beginPath(); X.arc(x, y, .8 + i % 3 * .5, 0, TAU); X.fill(); } X.globalAlpha = 1; }
  guide(q) { // the moving finger in the first lessons
    const X = this.x, px = this.px, u = Math.min(1, (this.time % 2.4) / 1.7), e = u * u * (3 - 2 * u), pts = q, seg = []; let L = 0; for (let i = 1; i < pts.length; i++) { const d = hyp(pts[i - 1].x, pts[i - 1].y, pts[i].x, pts[i].y); seg.push(d); L += d; } let go = L * e, x = pts[0].x, y = pts[0].y; X.strokeStyle = '#fff'; X.lineWidth = 3 * px; X.setLineDash([3 * px, 8 * px]); X.lineCap = 'round'; X.globalAlpha = .9; X.beginPath(); X.moveTo(x, y);
    for (let i = 1; i < pts.length && go > 0; i++) { const f = Math.min(1, go / seg[i - 1]); x = pts[i - 1].x + (pts[i].x - pts[i - 1].x) * f; y = pts[i - 1].y + (pts[i].y - pts[i - 1].y) * f; X.lineTo(x, y); go -= seg[i - 1]; } X.stroke(); X.setLineDash([]); X.fillStyle = '#ffffff40'; X.beginPath(); X.arc(x, y, 20 * px, 0, TAU); X.fill(); X.fillStyle = '#fff'; X.beginPath(); X.arc(x, y, 10 * px, 0, TAU); X.fill(); X.globalAlpha = 1; }
}
