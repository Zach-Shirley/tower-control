// One shift for each kind of player, with timings: node tools/one.mjs harbour 1 [runs]
import { play } from './balance.mjs'; import { AIRPORTS } from '../src/airports.js'; import { SKILLS } from './bot.mjs'; import os from 'node:os'; os.setPriority(19);
const a = AIRPORTS.find(x => x.id === process.argv[2]), sh = a.shifts[+process.argv[3]] || a.endless;
for (const s in SKILLS) for (let k = 1; k <= (+process.argv[4] || 2); k++) { const t = Date.now(), r = play(a, sh, s, k); console.log(s, k, JSON.stringify(r), Date.now() - t + 'ms'); }
