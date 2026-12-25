// Finds a traffic pattern (seed) and spacing for each shift so mistakes rise smoothly. Prints suggestions only.
// node tools/tune.mjs meadow [spacing multiplier]   About half a minute. "mistakes" adds the careless and beginner players' averages.
import { play } from './balance.mjs'; import { AIRPORTS } from '../src/airports.js'; import os from 'node:os'; os.setPriority(19);
export const TARGET = { meadow: [.35, .9, 1.6], harbour: [1.8, 2.2, 2.6], rivers: [2.1, 2.5, 3], mesa: [2.5, 3, 3.5], island: [2.8, 3.2, 3.7], fjord: [3.2, 3.7, 4.2] };
const ids = process.argv[2].split(','), jobs = AIRPORTS.filter(a => ids.includes(a.id)).flatMap(a => a.shifts.map((s, i) => ({ a, s, i, best: null, n: 0 })));
const score = (a, s, runs) => { let k = 0, w = 0; for (let r = 1; r <= runs; r++) { const c = play(a, s, 'careless', r), b = play(a, s, 'beginner', r); k += c.strikes + b.strikes; w += b.won; } return [k / runs, w / runs]; };
// First a rough look at many patterns (4 plays each), then a careful one (12 plays) at the closest three.
const each = 26000 / jobs.length; jobs.forEach(j => { const want = TARGET[j.a.id][j.i], end = Date.now() + each, seen = []; let n = 0; const make = seed => ({ ...j.s, seed, gap: j.s.gap.map(g => +(g * (process.argv[3] || 1)).toFixed(1)) });
  while (Date.now() < end * .4 + (end - each) * .6 + each * .2) { const seed = j.s.seed + 100 * n++; seen.push([Math.abs(score(j.a, make(seed), 4)[0] - want), seed]); } seen.sort((a, b) => a[0] - b[0]);
  for (const [, seed] of [...seen.slice(0, 3)]) { const [k, w] = score(j.a, make(seed), 12), off = Math.abs(k - want); if (!j.best || off < j.best.off) j.best = { off, k, w, seed, gap: make(seed).gap }; } j.n = n; });
for (const j of jobs) console.log(j.a.id, j.i, 'seed:', j.s.seed, '->', j.best.seed, JSON.stringify(j.best.gap), 'mistakes', j.best.k.toFixed(2), 'want', TARGET[j.a.id][j.i], 'beginner wins', j.best.w.toFixed(2), 'tried', j.n);
