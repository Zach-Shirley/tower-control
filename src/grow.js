// Grow an airport: one runway by the river, then a choice after every day. No page code here, so scripts can play it.
import { AIRPORTS } from './airports.js'; import { rng } from './sim.js';
const S = ['prop', 'jet'], ALL = ['prop', 'jet', 'heavy'], base = AIRPORTS.find(a => a.id === 'rivers');
export const PAY = { prop: 10, heli: 15, jet: 40, heavy: 90 }; // passengers on each plane; late planes bring half
export const RANKS = [[0, 'Airstrip'], [500, 'Local airport'], [1500, 'Regional airport'], [3500, 'National airport'], [7000, 'International airport']];
// max: how often it can be picked. deal: an airline, which brings bigger planes instead of helping.
export const PICKS = {
  north:   { name: 'Second runway', text: 'Longer than the first, so heavy jets can use it.', max: 1 },
  pad:     { name: 'Helipad', text: 'Helicopters join in. They never need a runway.', max: 1 },
  turnoff: { name: 'Fast turn-offs', text: 'Planes clear the runway much sooner.', max: 2 },
  lights:  { name: 'Approach lights', text: 'Wider green arrows, so planes are easier to line up.', max: 2 },
  crew:    { name: 'Ground crew', text: 'Waiting planes can wait 25 seconds longer.', max: 2 },
  radar:   { name: 'Radar', text: 'Warning rings show up twice as early.', max: 1 },
  jets:    { name: 'Jet airline', text: `Jets join in. ${PAY.jet} passengers each, but they fly faster.`, max: 2, deal: 1 },
  heavies: { name: 'Long-haul airline', text: `Heavy jets join in. ${PAY.heavy} passengers each. They need the long runway.`, max: 2, deal: 1, needs: 'north' },
  safety:  { name: 'Safety day', text: 'Takes away one mistake.', max: 99 },
};
export const fresh = seed => ({ seed, day: 1, picks: {}, strikes: 0, score: 0, planes: 0 });
export const rank = score => RANKS.filter(r => score >= r[0]).pop()[1];
export const nextRank = score => RANKS.find(r => score < r[0]) || null;
const can = (run, k) => (run.picks[k] || 0) < PICKS[k].max && (!PICKS[k].needs || run.picks[PICKS[k].needs]) && (k !== 'safety' || run.strikes > 0);
// Three cards after each day: the same three for everyone after day one, then two that help and one airline when there is one.
export function offer(run) {
  if (run.day === 1) return ['north', 'pad', 'jets'];
  const r = rng(run.seed * 31 + run.day * 977), take = (l, n) => { const out = []; while (out.length < n && l.length) out.push(l.splice(Math.floor(r() * l.length), 1)[0]); return out; };
  const deals = take(Object.keys(PICKS).filter(k => PICKS[k].deal && can(run, k)), 1), safe = can(run, 'safety') && r() < .4 ? ['safety'] : [];
  const helps = take(Object.keys(PICKS).filter(k => !PICKS[k].deal && k !== 'safety' && can(run, k)), 3 - deals.length - safe.length), more = take(Object.keys(PICKS).filter(k => PICKS[k].deal && can(run, k) && !deals.includes(k)), 3 - helps.length - safe.length - deals.length);
  return [...helps, ...safe, ...deals, ...more]; // fewer than three once nearly everything is built
}
export function choose(run, k) { if (k === 'safety') run.strikes = Math.max(0, run.strikes - 1); else if (k) run.picks[k] = (run.picks[k] || 0) + 1; run.day++; return run; }
// The airport and the day's traffic, ready for new Game(airport, shift, { seed, strikes }).
export function day(run) {
  const n = k => run.picks[k] || 0, d = run.day, r = rng(run.seed + d * 131), planes = Math.min(26, 4 + 2 * d), gap = Math.max(3.1, 8.6 * Math.pow(.925, d - 1)), len = planes * gap, wind = (t, i) => ({ t, type: 'wind', ang: i % 2 ? Math.PI : 0 });
  const storm = t => { const low = r() < .5, left = r() < .5; return { t, type: 'storm', x: left ? 70 : 830, y: low ? 1280 : 190, r: 115, vx: left ? 5 : -5, vy: 0, life: 50 }; }, fog = t => ({ t, type: 'fog', last: 30 }), events = [];
  if (d === 3) events.push(wind(18, 0)); else if (d === 5) events.push(storm(12)); else if (d > 3) { events.push(wind(len * .3, 0)); if (d > 5) events.push(r() < .5 ? storm(len * .5) : fog(len * .5)); if (d > 8) events.push(wind(len * .75, 1)); }
  const mix = { prop: 1 }; if (n('pad')) mix.heli = .6; if (n('jets')) mix.jet = [0, .8, 1.8][n('jets')]; if (n('heavies')) mix.heavy = [0, .5, 1.1][n('heavies')];
  const south = { ...base.runways[1], kinds: S }, north = { ...base.runways[0], kinds: ALL }, news = d === 2 && n('jets') ? ['jet'] : [];
  return { seed: run.seed + d,
    airport: { ...base, runways: n('north') ? [south, north] : [south], pads: n('pad') ? [{ x: 715, y: 745 }] : [],
      mods: { pay: PAY, clear: Math.pow(.7, n('turnoff')), mouth: 1 + .28 * n('lights'), wait: 25 * n('crew'), look: n('radar') ? 2 : 1, built: { ...run.picks } } },
    shift: { name: `Day ${d}`, planes, gap: [gap * 1.1, gap * .92], due: [46, 28 + 12 * n('crew')], calm: d < 3 ? 1.2 : 1, dep: d === 1 ? 0 : .33, mix, cap: Math.min(12, 5 + d), events, firstKinds: news } };
}
