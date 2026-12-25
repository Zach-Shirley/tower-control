// Turns the line a finger drew into one a plane can fly.
// The plane steers by the direction of the drawn line, counted without ever wrapping round, plus a limited nudge back toward it.
// So a bend that is too tight is widened the same way round and ends in the same direction, and no loop can appear that was not drawn.
const TAU = Math.PI * 2, GAP = 6; export const FLY = 7; // spacing of the drawn and the flown points
export const wrap = a => { a = (a + Math.PI) % TAU; return (a < 0 ? a + TAU : a) - Math.PI; };
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
// Little knots from a shaky finger are not circles: cut out any crossing whose loop is shorter than this.
const KNOT = 42;
function unknot(p) {
  for (let i = 0; i + 3 < p.length; i++) { let run = 0; for (let j = i + 2; j + 1 < p.length; j++) { run += Math.hypot(p[j].x - p[j - 1].x, p[j].y - p[j - 1].y); if (run > KNOT) break; const a = p[i], b = p[i + 1], c = p[j], d = p[j + 1], rx = b.x - a.x, ry = b.y - a.y, sx = d.x - c.x, sy = d.y - c.y, q = rx * sy - ry * sx; if (Math.abs(q) < 1e-6) continue; const t = ((c.x - a.x) * sy - (c.y - a.y) * sx) / q, u = ((c.x - a.x) * ry - (c.y - a.y) * rx) / q; if (t >= 0 && t <= 1 && u >= 0 && u <= 1) { p.splice(i + 1, j - i, { x: a.x + rx * t, y: a.y + ry * t }); break; } } }
  return p;
}
// Evenly spaced, lightly smoothed points of the drawn line with their direction (h), counted on from h0.
export function prepare(raw, h0) {
  const src = unknot(raw.map(q => ({ x: q.x, y: q.y }))), p = [{ x: src[0].x, y: src[0].y }]; let x = src[0].x, y = src[0].y;
  for (let i = 1; i < src.length; i++) { let d = Math.hypot(src[i].x - x, src[i].y - y); while (d >= GAP) { x += (src[i].x - x) * GAP / d; y += (src[i].y - y) * GAP / d; p.push({ x, y }); d = Math.hypot(src[i].x - x, src[i].y - y); } }
  for (let k = 0; k < 3; k++) { let ax = p[0].x, ay = p[0].y; for (let i = 1; i < p.length - 1; i++) { const nx = (ax + 2 * p[i].x + p[i + 1].x) / 4, ny = (ay + 2 * p[i].y + p[i + 1].y) / 4; ax = p[i].x; ay = p[i].y; p[i].x = nx; p[i].y = ny; } }
  let h = h0; for (let i = 0; i < p.length - 1; i++) { h += wrap(Math.atan2(p[i + 1].y - p[i].y, p[i + 1].x - p[i].x) - h); p[i].h = h; } p[p.length - 1].h = h; return p;
}
// Flies along a prepared line from s0 = { x, y, h, s } and returns the points flown. s counts along the line in points.
export function follow(line, s0, R, ahead = 0) {
  const out = [], n = line.length - 1, most = FLY / R * .98; let { x, y, h, s } = s0; if (n < 1) return out;
  for (let step = 0; step < 900; step++) {
    // move along the line as the plane passes it, but wait while the plane is still turning to catch up
    const want = line[Math.min(n, Math.floor(s + 1))].h, slow = Math.abs(want - h) > 1.9; let best = s, bd = 1e9; for (let k = 0; k <= 5; k += .5) { const q = at(line, Math.min(n, s + k)), d = Math.hypot(q.x - x, q.y - y); if (d < bd - .01) { bd = d; best = Math.min(n, s + k); } }
    s = Math.min(n, slow ? s + .12 : Math.max(s + .45 * FLY / GAP, Math.min(best, s + 2.2 * FLY / GAP)));
    const q = at(line, s), look = line[Math.min(n, Math.round(s + 1 + R / GAP * .35))].h, base = Math.abs(look - q.h) > 1.6 ? q.h + Math.sign(look - q.h) * 1.6 : look, e = -(q.x - x) * Math.sin(q.h) + (q.y - y) * Math.cos(q.h), aim = base + clamp(Math.atan(e / (R * 1.15)), -1, 1), turn = aim - h;
    if (s >= n && Math.abs(line[n].h - h) < .06 && (Math.abs(e) < 2 || out.over > ahead)) break; if (s >= n) { out.over = (out.over || 0) + 1; if (out.over > ahead && Math.abs(line[n].h - h) < .06) break; }
    h += clamp(s >= n && out.over > ahead ? line[n].h - h : turn, -most, most); x += Math.cos(h) * FLY; y += Math.sin(h) * FLY; out.push({ x, y, h, s });
  }
  return out;
}
function at(line, s) { const i = Math.min(line.length - 1, Math.floor(s)), j = Math.min(line.length - 1, i + 1), u = s - i; return { x: line[i].x + (line[j].x - line[i].x) * u, y: line[i].y + (line[j].y - line[i].y) * u, h: line[i].h }; }
