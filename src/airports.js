// Six invented airports. Angles are in radians on the tall field: 0 points right, a quarter turn points down.
const Q = Math.PI / 2, S = ['prop', 'jet'], ALL = ['prop', 'jet', 'heavy'];
const wind = (t, ang, strong) => ({ t, type: 'wind', ang, strong }), storm = (t, x, y, r, vx, vy, life) => ({ t, type: 'storm', x, y, r, vx, vy, life }), fog = (t, last) => ({ t, type: 'fog', last }), plow = (t, r, last) => ({ t, type: 'plow', r, last });
export const AIRPORTS = [
  { id: 'meadow', name: 'Meadow Field', blurb: 'One runway among the farms. Light planes and a calm sky.', look: 'farm', wind: Math.PI,
    runways: [{ x: 450, y: 760, ang: 0, len: 380, kinds: ALL }], exits: [{ x: 0, y: 330, n: 'A' }, { x: 900, y: 1190, n: 'B' }],
    shifts: [
      { name: 'First day', seed: 111, due: [62, 40], calm: 1.25, planes: 8, gap: [12, 9], dep: 0, mix: { prop: 1 }, cap: 3, teach: 1 },
      { name: 'Take-offs', seed: 312, due: [56, 34], calm: 1.25, planes: 15, gap: [8.1, 5.6], dep: .45, mix: { prop: 1 }, firstKinds: ['prop+', 'prop', 'prop+'], cap: 7 },
      { name: 'Jets arrive', seed: 213, due: [48, 28], calm: 1.15, planes: 21, gap: [7.6, 5.1], dep: .4, mix: { prop: 1, jet: 1 }, cap: 8 }],
    endless: { endless: true, due: [42, 24], gap: [8.2, 0], floor: 3.4, decay: .93, dep: .4, mix: { prop: 1, jet: 1 }, cap: 12, pool: [] } },
  { id: 'harbour', name: 'Harbour Point', blurb: 'A coast runway where the wind keeps turning round.', look: 'coast', wind: Q,
    runways: [{ x: 420, y: 740, ang: Q, len: 430, kinds: ALL, side: 1 }], exits: [{ x: 900, y: 300, n: 'A' }, { x: 0, y: 760, n: 'B' }, { x: 900, y: 1200, n: 'C' }],
    shifts: [
      { name: 'Sea breeze', seed: 121, due: [44, 26], calm: 1.05, planes: 20, gap: [8, 5.5], dep: .35, mix: { prop: 1, jet: 1 }, events: [wind(48, -Q)], cap: 8 },
      { name: 'Turning wind', seed: 22, due: [42, 24], planes: 24, gap: [8, 5.6], dep: .4, mix: { prop: 1, jet: 2 }, events: [wind(35, -Q), wind(88, Q)], cap: 8 },
      { name: 'Big jets', seed: 223, due: [42, 24], planes: 27, gap: [8.4, 5.9], dep: .4, mix: { prop: 1, jet: 2, heavy: 1 }, events: [wind(50, -Q), wind(108, Q)], cap: 9 }],
    endless: { endless: true, due: [42, 24], gap: [7.9, 0], floor: 3.6, decay: .935, dep: .4, mix: { prop: 1, jet: 2, heavy: .8 }, cap: 12, pool: [g => ({ type: 'wind', ang: -g.wind.ang })], eventGap: 55 } },
  { id: 'rivers', name: 'Twin Rivers', blurb: 'Two runways side by side, so traffic doubles.', look: 'river', wind: Math.PI,
    runways: [{ x: 470, y: 560, ang: 0, len: 410, kinds: ALL, side: -1 }, { x: 430, y: 930, ang: 0, len: 330, kinds: S, side: 1 }], exits: [{ x: 240, y: 0, n: 'A' }, { x: 900, y: 750, n: 'B' }, { x: 640, y: 1500, n: 'C' }],
    shifts: [
      { name: 'Two at once', seed: 31, due: [36, 20], planes: 27, gap: [5.8, 4.2], dep: .35, mix: { prop: 1, jet: 1 }, cap: 9 },
      { name: 'Long and short', seed: 32, due: [36, 20], planes: 31, gap: [5.5, 3.9], dep: .4, mix: { prop: 1, jet: 2, heavy: 1 }, events: [wind(70, 0)], cap: 10 },
      { name: 'Morning fog', seed: 133, due: [42, 24], planes: 34, gap: [6.2, 4.3], dep: .4, mix: { prop: 1, jet: 2, heavy: 1 }, events: [fog(35, 50), wind(105, 0)], cap: 10 }],
    endless: { endless: true, due: [42, 24], gap: [6.3, 0], floor: 2.8, decay: .94, dep: .4, mix: { prop: 1, jet: 2, heavy: .8 }, cap: 14, pool: [g => ({ type: 'wind', ang: g.wind.ang ? 0 : Math.PI }), { type: 'fog', last: 35 }], eventGap: 50 } },
  { id: 'mesa', name: 'Red Mesa', blurb: 'Crossing runways in the desert. Only one can be used at a time.', look: 'desert', wind: 2.6,
    runways: [{ x: 450, y: 730, ang: .55, len: 430, kinds: ALL, crosses: [1], side: -1 }, { x: 450, y: 760, ang: -1.05, len: 380, kinds: S, crosses: [0], side: 1 }], exits: [{ x: 0, y: 260, n: 'A' }, { x: 900, y: 420, n: 'B' }, { x: 420, y: 1500, n: 'C' }],
    shifts: [
      { name: 'The crossing', seed: 241, due: [46, 28], planes: 25, gap: [6.7, 4.7], dep: .35, mix: { prop: 1, jet: 1 }, cap: 9 },
      { name: 'Strong wind', seed: 142, due: [44, 26], planes: 28, gap: [8.4, 6], dep: .35, mix: { prop: 1, jet: 2 }, events: [wind(40, .55 + Math.PI, true), wind(95, -1.05, true)], cap: 9 },
      { name: 'Dust and heat', seed: 143, due: [44, 26], planes: 31, gap: [8.6, 6.2], dep: .35, mix: { prop: 1, jet: 2, heavy: .7 }, events: [storm(30, 80, 1180, 125, 6, 1, 70), wind(80, .55, true), wind(125, 2.6)], cap: 9 }],
    endless: { endless: true, due: [42, 24], gap: [7.5, 0], floor: 3.5, decay: .94, dep: .35, mix: { prop: 1, jet: 2, heavy: .7 }, cap: 12, pool: [{ type: 'wind', ang: .55, strong: true }, g => ({ type: 'storm', x: 80, y: g.rand() < .5 ? 180 : 1300, r: 120, vx: 7, vy: 0, life: 55 }), { type: 'wind', ang: 2.6 }], eventGap: 45 } },
  { id: 'island', name: 'Coral Island', blurb: 'Storms, a helipad and very little land.', look: 'island', wind: -Q,
    runways: [{ x: 360, y: 740, ang: Q, len: 430, kinds: ALL, side: 1 }], pads: [{ x: 660, y: 800 }], exits: [{ x: 0, y: 330, n: 'A' }, { x: 900, y: 360, n: 'B' }, { x: 900, y: 1240, n: 'C' }],
    shifts: [
      { name: 'Helicopters', seed: 251, due: [42, 23], planes: 27, gap: [6.7, 4.8], dep: .33, mix: { prop: 1, jet: 1, heli: 1.2 }, firstKinds: ['heli'], cap: 9 },
      { name: 'Passing storm', seed: 352, due: [44, 24], planes: 29, gap: [6.9, 4.9], dep: .33, mix: { prop: 1, jet: 1.5, heli: 1.2 }, events: [storm(25, 760, 150, 130, -5, 5, 75)], cap: 9 },
      { name: 'Storm season', seed: 253, due: [42, 23], planes: 32, gap: [6.8, 4.7], dep: .33, mix: { prop: 1, jet: 1.5, heavy: .6, heli: 1.2 }, events: [storm(25, 90, 1300, 125, 5, -3, 65), wind(75, Q), storm(105, 780, 200, 135, -5, 4, 60)], cap: 10 }],
    endless: { endless: true, due: [42, 24], gap: [7.1, 0], floor: 3.1, decay: .94, dep: .33, mix: { prop: 1, jet: 1.5, heavy: .6, heli: 1.2 }, cap: 13, pool: [g => ({ type: 'storm', x: 780, y: g.rand() < .5 ? 180 : 1300, r: 125, vx: -6, vy: 0, life: 55 }), g => ({ type: 'wind', ang: -g.wind.ang })], eventGap: 45 } },
  { id: 'fjord', name: 'North Fjord', blurb: 'Night, snow and three landing spots. Everything at once.', look: 'snow', wind: 2.9,
    runways: [{ x: 420, y: 520, ang: -.3, len: 420, kinds: ALL, side: -1 }, { x: 500, y: 950, ang: -.3, len: 350, kinds: S, side: 1 }], pads: [{ x: 640, y: 690 }], exits: [{ x: 0, y: 900, n: 'A' }, { x: 620, y: 0, n: 'B' }, { x: 900, y: 1290, n: 'C' }],
    shifts: [
      { name: 'Snow ploughs', seed: 161, due: [38, 23], planes: 31, gap: [5.6, 4.1], dep: .33, mix: { prop: 1, jet: 1.5, heavy: .7, heli: .7 }, events: [plow(35, 0, 14), plow(85, 1, 14)], cap: 10 },
      { name: 'Fog and wind', seed: 262, due: [38, 23], planes: 34, gap: [5.3, 3.7], dep: .35, mix: { prop: 1, jet: 1.5, heavy: .8, heli: .7 }, events: [fog(25, 45), wind(75, 0), plow(110, 0, 12)], cap: 10 },
      { name: 'The long night', seed: 263, due: [40, 23], planes: 39, gap: [6.1, 4.2], dep: .35, mix: { prop: 1, jet: 1.5, heavy: .9, heli: .8 }, events: [storm(22, 90, 200, 120, 5, 1, 60), wind(65, 0), plow(95, 1, 14), fog(120, 45)], cap: 11 }],
    endless: { endless: true, due: [42, 24], gap: [6.1, 0], floor: 2.8, decay: .945, dep: .35, mix: { prop: 1, jet: 1.5, heavy: .8, heli: .8 }, cap: 14, pool: [{ type: 'plow', r: 0, last: 13 }, g => ({ type: 'wind', ang: g.wind.ang ? 0 : 2.9 }), { type: 'fog', last: 35 }, g => ({ type: 'storm', x: 90, y: 1320, r: 115, vx: 6, vy: 0, life: 50 }), { type: 'plow', r: 1, last: 13 }], eventGap: 40 } },
];
