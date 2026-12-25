// Six invented airports. Angles are in radians on the tall field: 0 points right, a quarter turn points down.
const Q = Math.PI / 2, S = ['prop', 'jet'], ALL = ['prop', 'jet', 'heavy'];
const wind = (t, ang, strong) => ({ t, type: 'wind', ang, strong }), storm = (t, x, y, r, vx, vy, life) => ({ t, type: 'storm', x, y, r, vx, vy, life }), fog = (t, last) => ({ t, type: 'fog', last }), plow = (t, r, last) => ({ t, type: 'plow', r, last });
export const AIRPORTS = [
  { id: 'meadow', name: 'Meadow Field', blurb: 'One runway among the farms. Light planes and a calm sky.', look: 'farm', wind: Math.PI,
    runways: [{ x: 450, y: 760, ang: 0, len: 380, kinds: ALL }], exits: [{ x: 0, y: 330, n: 'A' }, { x: 900, y: 1190, n: 'B' }],
    shifts: [
      { name: 'First day', seed: 11, planes: 8, gap: [15, 10], dep: 0, mix: { prop: 1 }, cap: 4, teach: 1 },
      { name: 'Take-offs', seed: 12, planes: 11, gap: [13, 9], dep: .45, mix: { prop: 1 }, firstKinds: ['prop+', 'prop', 'prop+'], cap: 5 },
      { name: 'Jets arrive', seed: 13, planes: 15, gap: [11.5, 7.8], dep: .4, mix: { prop: 1, jet: 1 }, cap: 6 }],
    endless: { endless: true, gap: [11, 0], floor: 3.4, decay: .93, dep: .4, mix: { prop: 1, jet: 1 }, cap: 12, pool: [] } },
  { id: 'harbour', name: 'Harbour Point', blurb: 'A coast runway where the wind keeps turning round.', look: 'coast', wind: Q,
    runways: [{ x: 420, y: 740, ang: Q, len: 430, kinds: ALL, side: 1 }], exits: [{ x: 900, y: 300, n: 'A' }, { x: 0, y: 760, n: 'B' }, { x: 900, y: 1200, n: 'C' }],
    shifts: [
      { name: 'Sea breeze', seed: 21, planes: 14, gap: [12, 8.4], dep: .35, mix: { prop: 1, jet: 1 }, events: [wind(48, -Q)], cap: 6 },
      { name: 'Turning wind', seed: 22, planes: 17, gap: [11, 7.8], dep: .4, mix: { prop: 1, jet: 2 }, events: [wind(35, -Q), wind(88, Q)], cap: 6 },
      { name: 'Big jets', seed: 23, planes: 19, gap: [10.5, 7.4], dep: .4, mix: { prop: 1, jet: 2, heavy: 1 }, events: [wind(50, -Q), wind(108, Q)], cap: 7 }],
    endless: { endless: true, gap: [10.5, 0], floor: 3.6, decay: .935, dep: .4, mix: { prop: 1, jet: 2, heavy: .8 }, cap: 12, pool: [g => ({ type: 'wind', ang: -g.wind.ang })], eventGap: 55 } },
  { id: 'rivers', name: 'Twin Rivers', blurb: 'Two runways side by side, so traffic doubles.', look: 'river', wind: Math.PI,
    runways: [{ x: 470, y: 560, ang: 0, len: 410, kinds: ALL, side: -1 }, { x: 430, y: 930, ang: 0, len: 330, kinds: S, side: 1 }], exits: [{ x: 240, y: 0, n: 'A' }, { x: 900, y: 750, n: 'B' }, { x: 640, y: 1500, n: 'C' }],
    shifts: [
      { name: 'Two at once', seed: 31, planes: 19, gap: [9, 6.4], dep: .35, mix: { prop: 1, jet: 1 }, cap: 7 },
      { name: 'Long and short', seed: 32, planes: 22, gap: [8.6, 6], dep: .4, mix: { prop: 1, jet: 2, heavy: 1 }, events: [wind(70, 0)], cap: 8 },
      { name: 'Morning fog', seed: 33, planes: 24, gap: [8.4, 5.8], dep: .4, mix: { prop: 1, jet: 2, heavy: 1 }, events: [fog(35, 50), wind(105, 0)], cap: 8 }],
    endless: { endless: true, gap: [8.4, 0], floor: 2.8, decay: .94, dep: .4, mix: { prop: 1, jet: 2, heavy: .8 }, cap: 14, pool: [g => ({ type: 'wind', ang: g.wind.ang ? 0 : Math.PI }), { type: 'fog', last: 35 }], eventGap: 50 } },
  { id: 'mesa', name: 'Red Mesa', blurb: 'Crossing runways in the desert. Only one can be used at a time.', look: 'desert', wind: 2.6,
    runways: [{ x: 450, y: 730, ang: .55, len: 430, kinds: ALL, crosses: [1], side: -1 }, { x: 450, y: 760, ang: -1.05, len: 380, kinds: S, crosses: [0], side: 1 }], exits: [{ x: 0, y: 260, n: 'A' }, { x: 900, y: 420, n: 'B' }, { x: 420, y: 1500, n: 'C' }],
    shifts: [
      { name: 'The crossing', seed: 41, planes: 18, gap: [10.4, 7.4], dep: .35, mix: { prop: 1, jet: 1 }, cap: 7 },
      { name: 'Strong wind', seed: 42, planes: 20, gap: [10, 7.2], dep: .35, mix: { prop: 1, jet: 2 }, events: [wind(40, .55 + Math.PI, true), wind(95, -1.05, true)], cap: 7 },
      { name: 'Dust and heat', seed: 43, planes: 22, gap: [9.8, 7], dep: .35, mix: { prop: 1, jet: 2, heavy: .7 }, events: [storm(30, 80, 1180, 125, 6, 1, 70), wind(80, .55, true), wind(125, 2.6)], cap: 7 }],
    endless: { endless: true, gap: [10, 0], floor: 3.5, decay: .94, dep: .35, mix: { prop: 1, jet: 2, heavy: .7 }, cap: 12, pool: [{ type: 'wind', ang: .55, strong: true }, g => ({ type: 'storm', x: 80, y: g.rand() < .5 ? 180 : 1300, r: 120, vx: 7, vy: 0, life: 55 }), { type: 'wind', ang: 2.6 }], eventGap: 45 } },
  { id: 'island', name: 'Coral Island', blurb: 'Storms, a helipad and very little land.', look: 'island', wind: -Q,
    runways: [{ x: 360, y: 740, ang: Q, len: 430, kinds: ALL, side: 1 }], pads: [{ x: 660, y: 800 }], exits: [{ x: 0, y: 330, n: 'A' }, { x: 900, y: 360, n: 'B' }, { x: 900, y: 1240, n: 'C' }],
    shifts: [
      { name: 'Helicopters', seed: 51, planes: 19, gap: [9.6, 6.9], dep: .33, mix: { prop: 1, jet: 1, heli: 1.2 }, firstKinds: ['heli'], cap: 7 },
      { name: 'Passing storm', seed: 52, planes: 21, gap: [9.4, 6.6], dep: .33, mix: { prop: 1, jet: 1.5, heli: 1.2 }, events: [storm(25, 760, 150, 130, -5, 5, 75)], cap: 7 },
      { name: 'Storm season', seed: 53, planes: 23, gap: [9.2, 6.4], dep: .33, mix: { prop: 1, jet: 1.5, heavy: .6, heli: 1.2 }, events: [storm(25, 90, 1300, 125, 5, -3, 65), wind(75, Q), storm(105, 780, 200, 135, -5, 4, 60)], cap: 8 }],
    endless: { endless: true, gap: [9.4, 0], floor: 3.1, decay: .94, dep: .33, mix: { prop: 1, jet: 1.5, heavy: .6, heli: 1.2 }, cap: 13, pool: [g => ({ type: 'storm', x: 780, y: g.rand() < .5 ? 180 : 1300, r: 125, vx: -6, vy: 0, life: 55 }), g => ({ type: 'wind', ang: -g.wind.ang })], eventGap: 45 } },
  { id: 'fjord', name: 'North Fjord', blurb: 'Night, snow and three landing spots. Everything at once.', look: 'snow', wind: 2.9,
    runways: [{ x: 380, y: 520, ang: -.3, len: 440, kinds: ALL, side: -1 }, { x: 500, y: 950, ang: -.3, len: 350, kinds: S, side: 1 }], pads: [{ x: 640, y: 690 }], exits: [{ x: 0, y: 900, n: 'A' }, { x: 620, y: 0, n: 'B' }, { x: 900, y: 1290, n: 'C' }],
    shifts: [
      { name: 'Snow ploughs', seed: 61, planes: 22, gap: [8.4, 6], dep: .33, mix: { prop: 1, jet: 1.5, heavy: .7, heli: .7 }, events: [plow(35, 0, 14), plow(85, 1, 14)], cap: 8 },
      { name: 'Fog and wind', seed: 62, planes: 24, gap: [8.2, 5.7], dep: .35, mix: { prop: 1, jet: 1.5, heavy: .8, heli: .7 }, events: [fog(25, 45), wind(75, 0), plow(110, 0, 12)], cap: 8 },
      { name: 'The long night', seed: 63, planes: 28, gap: [8, 5.4], dep: .35, mix: { prop: 1, jet: 1.5, heavy: .9, heli: .8 }, events: [storm(22, 90, 200, 120, 5, 1, 60), wind(65, 0), plow(95, 1, 14), fog(120, 45)], cap: 9 }],
    endless: { endless: true, gap: [8.2, 0], floor: 2.8, decay: .945, dep: .35, mix: { prop: 1, jet: 1.5, heavy: .8, heli: .8 }, cap: 14, pool: [{ type: 'plow', r: 0, last: 13 }, g => ({ type: 'wind', ang: g.wind.ang ? 0 : 2.9 }), { type: 'fog', last: 35 }, g => ({ type: 'storm', x: 90, y: 1320, r: 115, vx: 6, vy: 0, life: 50 }), { type: 'plow', r: 1, last: 13 }], eventGap: 40 } },
];
