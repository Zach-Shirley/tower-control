// Compares traffic patterns for one shift: node tools/seeds.mjs fjord 2 [plays] -> average mistakes, careless / beginner / average
import { play } from './balance.mjs'; import { AIRPORTS } from '../src/airports.js'; import os from 'node:os'; os.setPriority(19);
const a = AIRPORTS.find(x => x.id === process.argv[2]), s = a.shifts[+process.argv[3]], n = +(process.argv[4] || 6), t0 = Date.now();
for (let k = 0; k < 9 && Date.now() - t0 < 22000; k++) { const seed = s.seed % 100 + 100 * k; console.log(a.id, process.argv[3], seed, ['careless', 'beginner', 'average'].map(b => { let m = 0, w = 0; for (let r = 1; r <= n; r++) { const q = play(a, { ...s, seed }, b, r); m += q.strikes; w += q.won; } return (m / n).toFixed(1) + ' wins ' + Math.round(100 * w / n) + '%'; }).join(' | ')); }
