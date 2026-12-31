import { Game, STRIKES, W, H } from './sim.js'; import { AIRPORTS } from './airports.js'; import { View, preload } from './draw.js'; import { data, save, erase } from './store.js'; import { play, setSound } from './audio.js'; import * as Grow from './grow.js';
const $ = s => document.querySelector(s), screen = $('#screen'), view = new View($('#field')), set = () => data().set, key = (a, i) => a.id + i;
const GROW = -2, ICON = { // drawn on the choice cards
  north: '<path d="M4 32 34 6M10 38 40 12"/><path d="m12 31 5-4m4-4 5-4m4-4 4-3" stroke-dasharray="none"/>', pad: '<circle cx="22" cy="22" r="16"/><path d="M16 14v16M28 14v16M16 22h12"/>', turnoff: '<path d="M5 14h34"/><path d="M12 14c9 0 11 5 15 18"/><path d="m21 28 6 5 4-7"/>',
  lights: '<path d="M6 8 26 18v8L6 36M32 22h8"/><circle cx="9" cy="22" r="1.6"/><circle cx="17" cy="22" r="1.6"/><circle cx="25" cy="22" r="1.6"/>', crew: '<path d="M5 14h20v16H5zM25 20h8l6 6v4H25z"/><circle cx="13" cy="32" r="3.4"/><circle cx="32" cy="32" r="3.4"/>', radar: '<circle cx="22" cy="22" r="16"/><circle cx="22" cy="22" r="8"/><path d="M22 22 33 11"/>', safety: '<path d="M22 5 37 11v10c0 9-6 15-15 18C13 36 7 30 7 21V11z"/><path d="m15 21 5 6 9-11"/>' };
let run = null, g = null, port = null, index = 0, paused = false, fast = false, hold = 0, ended = 0, noteUntil = 0, noteRank = 0; const pens = new Map();
const NAMES = { close: 'Two planes flew too close together.', fuel: 'A plane ran low on fuel and went to another airport.', wait: 'A waiting plane was never sent off, so its flight was cancelled.' };
const WHY = { angle: 'Come in through the wide end of the green arrows.', kind: 'That runway is too short for a heavy jet. Use the long one.', pad: 'Helicopters land on the H.', closed: 'That runway is closed right now.', storm: 'Planes can’t fly into the storm. Draw round it.' };
const TIPS = { heavy: 'Heavy jets are fast and take longer to clear the runway.', heli: 'Helicopters land on the H, from any side.', wind: 'The wind is about to turn. The green arrows will move to the other end.', strong: 'Strong wind is coming. It will close the runway it blows across.', storm: 'A storm is growing. Keep lines away from it.', fog: 'Fog: planes need longer to clear the runway. Leave bigger gaps.', plow: 'A snow plough needs the runway marked amber. Land elsewhere until it’s done.' };
function note(s, kind = '', secs = 3.2, rank = 1) { const n = $('#note'), now = performance.now(); if (now < noteUntil && rank < noteRank) return; n.textContent = s; n.className = 'on ' + kind; noteUntil = now + secs * 1000; noteRank = rank; }
function tip(k) { const s = data().seen; if (s[k]) return false; s[k] = 1; save(); note(TIPS[k], 'warn', 5, 2); return true; }
const starText = (n, of = 3) => `<span class="stars" role="img" aria-label="${n} of ${of} stars">${'★'.repeat(n)}<i>${'★'.repeat(of - n)}</i></span>`;
const done = a => a.shifts.filter((_, i) => data().stars[key(a, i)]).length, isOpen = i => i === 0 || set().all || done(AIRPORTS[i - 1]) >= 2, total = a => a.shifts.reduce((t, _, i) => t + (data().stars[key(a, i)] || 0), 0);
function show(html, over = false) { screen.className = over ? 'over' : ''; screen.innerHTML = html; screen.scrollTop = 0; }
const on = (sel, f) => screen.querySelectorAll(sel).forEach(b => b.onclick = e => { play('tap'); f(b, e); });

function home() {
  g = null; $('#game').hidden = true; const nextUp = AIRPORTS.findIndex((a, i) => isOpen(i) && done(a) < 3);
  show(`<div class="wrap"><div class="top"><div><h1>Tower Control</h1><p>Draw a line to land each plane. Keep them apart as the sky fills up.</p></div><div class="icons"><button class="icon" data-how aria-label="How to play"><svg viewBox="0 0 24 24"><path d="M9 9a3 3 0 1 1 4.500 2.600c-1 .6-1.500 1.200-1.500 2.400M12 18v.1"/></svg></button><button class="icon" data-set aria-label="Settings"><svg viewBox="0 0 24 24"><path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.600"/><circle cx="8" cy="17" r="2.600"/></svg></button></div></div>
  <div class="ports">${growOpen() ? growCard() : ''}${AIRPORTS.map((a, i) => `<button class="port" data-i="${i}" ${isOpen(i) ? '' : 'disabled'}><img src="art/${a.id}-card.jpg" alt="" onerror="this.remove()">${isOpen(i) ? `<span class="stars">★ ${total(a)}/9</span>` : ''}<b>${a.name}</b><span>${isOpen(i) ? a.blurb : `Finish two shifts at ${AIRPORTS[i - 1].name} to open`}</span></button>`).join('')}${growOpen() ? '' : growCard()}</div></div>`);
  on('[data-grow]', growMenu);
  on('.port[data-i]', b => { const i = +b.dataset.i, a = AIRPORTS[i]; if (i === 0 && !total(a)) start(a, 0); else shifts(a); }); on('[data-how]', () => how(home)); on('[data-set]', () => settings(home)); if (nextUp > 0) preload(AIRPORTS[nextUp]);
}
// --- Grow an airport
const growOpen = () => set().all || !!data().stars[key(AIRPORTS[0], 0)] || !!data().grow.run, pax = n => Math.round(n).toLocaleString('en');
function growCard() { const s = data().grow, ok = growOpen(); return `<button class="port grow" data-grow ${ok ? '' : 'disabled'}><img src="art/rivers-card.jpg" alt="" onerror="this.remove()">${s.best ? `<span class="stars">Best ${pax(s.best)}</span>` : ''}<b>Grow an airport</b><span>${!ok ? `Finish the first shift at ${AIRPORTS[0].name} to open` : s.run ? `Day ${s.run.day}: carry on` : 'Start with one runway. Choose what to add after every day.'}</span></button>`; }
function growMenu() { const s = data().grow; if (!s.run) { growNew(); return; }
  show(`<div class="card"><h2>Grow an airport</h2><p>Day ${s.run.day}, ${pax(s.run.score)} passengers so far.</p><button class="btn go" data-go>Carry on</button><button class="btn" data-new>Start a new airport</button><button class="btn" data-back>All airports</button></div>`, true); on('[data-go]', growDay); on('[data-back]', home); let sure = false; on('[data-new]', b => { if (!sure) { sure = true; b.textContent = 'Tap again to close this airport'; return; } growNew(); }); }
function growNew() { data().grow.run = Grow.fresh(Date.now() % 1e6 + 1); save(); growDay(); }
// The saved run is the morning of a day or the choice after it, so leaving part way through a day only loses that day.
function growDay() { run = structuredClone(data().grow.run); if (run.choosing) { growPick(); return; } const d = Grow.day(run); port = d.airport; index = GROW; g = new Game(d.airport, d.shift, { seed: d.seed, strikes: run.strikes, pace: set().slow ? .75 : 1 }); play_(); note(run.day === 1 ? 'Day 1. One runway and a few light planes.' : `Day ${run.day}`, '', 2.6); }
const strikesText = n => n ? `${n} of ${STRIKES} mistakes used` : 'No mistakes yet';
function growEnd() {
  const s = data().grow; run.score += g.score; run.planes += g.landed + g.departed; run.strikes = g.strikes;
  if (!g.won) { const record = run.score > s.best, was = s.best; s.best = Math.max(s.best, run.score); s.day = Math.max(s.day, run.day); s.run = null; save(); const next = Grow.nextRank(run.score);
    show(`<div class="card"><h2>${record ? 'New record' : 'Airport closed'}</h2><p>${NAMES[g.why] || ''} That was the third mistake.</p><div class="paxes"><b>${pax(run.score)}</b><span>passengers</span></div><div class="row"><span>It grew into</span><b>${Grow.rank(run.score)}</b></div><div class="row"><span>Reached</span><b>Day ${run.day}</b></div><div class="row"><span>Planes handled</span><b>${run.planes}</b></div>${record ? '' : `<div class="row"><span>Your best</span><b>${pax(was)}</b></div>`}${next ? `<p class="goal">${next[1]} at ${pax(next[0])} passengers</p>` : ''}<div class="duo"><button class="btn go" data-again>Start a new airport</button><button class="btn" data-out>All airports</button></div></div>`, true); on('[data-again]', growNew); on('[data-out]', home); return; }
  run.choosing = true; s.run = structuredClone(run); save(); growPick();
}
function growPick() {
  const s = data().grow, cards = Grow.offer(run), next = Grow.nextRank(run.score), low = Grow.RANKS.filter(r => run.score >= r[0]).pop()[0], n = k => run.picks[k] || 0, pick = k => { delete run.choosing; Grow.choose(run, k); s.run = run; save(); growDay(); if (k && k !== 'safety') note(`${Grow.PICKS[k].name}: ${Grow.PICKS[k].deal ? 'first planes today' : 'open'}`, '', 3, 2); };
  g = null;
  show(`<div class="card pickcard"><h2>${cards.length ? 'What comes next?' : `Day ${run.day} done`}</h2><p>Day ${run.day} done. ${strikesText(run.strikes)}.</p><div class="rank"><b>${pax(run.score)} passengers</b><span>${next ? `${next[1]} at ${pax(next[0])}` : Grow.rank(run.score)}</span><i style="--p:${next ? (run.score - low) / (next[0] - low) : 1}"></i></div>
  <div class="picks">${cards.map(k => { const c = Grow.PICKS[k]; return `<button class="pick ${c.deal ? 'deal' : ''}" data-k="${k}">${c.deal ? `<img src="art/${k === 'jets' ? 'jet' : 'heavy'}.png" alt="">` : `<svg viewBox="0 0 44 44" aria-hidden="true">${ICON[k]}</svg>`}<span><b>${c.name}${n(k) ? ' 2' : ''}</b><small>${n(k) && k === 'jets' ? 'More jets, and fewer light planes.' : n(k) && k === 'heavies' ? 'More heavy jets, and fewer light planes.' : c.text}</small></span></button>`; }).join('')}</div>${cards.length ? '' : '<button class="btn go" data-on>Next day</button>'}<button class="link" data-out>Save and leave</button></div>`, true);
  on('[data-out]', home);
  on('.pick', b => pick(b.dataset.k)); on('[data-on]', () => pick(null));
}
function shifts(a) {
  g = null; preload(a); const n = done(a);
  show(`<div class="card"><h2>${a.name}</h2><p>${a.blurb}</p>${a.shifts.map((s, i) => { const ok = i === 0 || set().all || data().stars[key(a, i - 1)]; return `<button class="shift" data-s="${i}" ${ok ? '' : 'disabled'}><span><b>${s.name}</b><small>${ok ? s.planes + ' planes' : 'Finish the shift before'}</small></span>${starText(data().stars[key(a, i)] || 0)}</button>`; }).join('')}
  <button class="shift" data-s="-1" ${n >= 2 || set().all ? '' : 'disabled'}><span><b>Endless</b><small>${n >= 2 || set().all ? (data().best[a.id] ? `Best: ${data().best[a.id]} planes` : 'How many can you handle?') : 'Finish two shifts'}</small></span></button><button class="btn" data-back>All airports</button></div>`, true); $('#game').hidden = true;
  on('.shift', b => start(a, +b.dataset.s)); on('[data-back]', home);
}
function start(a, i) {
  port = a; index = i; const s = i < 0 ? a.endless : a.shifts[i]; g = new Game(a, s, { seed: i < 0 ? Date.now() % 1e9 : s.seed, pace: set().slow ? .75 : 1 }); play_();
  if (i !== 0 || a !== AIRPORTS[0]) note(i < 0 ? `${a.name}: endless` : `${a.name}: ${s.name}`, '', 2.4);
}
function play_() { // clears the page for the game that was just made
  preload(port); pens.clear(); paused = false; fast = false; hold = 0; ended = 0; view.pops = []; screen.innerHTML = ''; screen.className = ''; $('#game').hidden = false; $('#note').className = ''; noteUntil = 0; hud(true); fit();
}
function how(back) { show(`<div class="card"><h2>How to play</h2><ul class="how"><li>Put your finger on a plane and draw a line through the <b>green arrows</b> to land it.</li><li style="--c:#58c4ff">Draw from a waiting plane to the gate with the <b>same letter</b>. It takes off when the runway is clear, then follows your line.</li><li style="--c:#a9b3b5">Draw again at any time. The bold line is what the plane will fly; tight bends are widened.</li><li style="--c:#ffb43a">An amber or red ring means two planes are about to get too close.</li><li style="--c:#fff">The ring round a waiting plane’s letter is its time to leave. Arriving planes count down their last seconds. <b>Late planes cost the third star</b>, but don’t end the shift.</li><li style="--c:#cf3641">Three mistakes end the shift: planes too close, fuel run out, or a flight never sent off.</li><li style="--c:#a9b3b5">If the runway is still busy, a landing plane flies past. That isn’t a mistake, but you have to bring it round again.</li></ul><button class="btn go" data-ok>Got it</button></div>`, true); on('[data-ok]', back); }
function settings(back) {
  const s = set(), box = (k, t) => `<label class="set"><span>${t}</span><input type="checkbox" data-k="${k}" ${s[k] ? 'checked' : ''}></label>`;
  show(`<div class="card"><h2>Settings</h2><p></p>${box('sound', 'Sound')}<label class="set"><span>Volume</span><input type="range" min="0" max="100" value="${s.volume}" data-v aria-label="Volume"></label>${box('slow', 'Slower planes')}${box('shake', 'Screen shake and falling snow')}${box('all', 'Open every airport')}<button class="btn go" data-ok>Done</button>${g ? '' : '<button class="btn" data-erase>Erase my progress</button>'}</div>`, true);
  screen.querySelectorAll('[data-k]').forEach(b => b.onchange = () => { s[b.dataset.k] = b.checked; if (b.dataset.k === 'slow' && g) g.pace = s.slow ? .75 : 1; save(); sound(); }); const v = screen.querySelector('[data-v]'); v.oninput = () => { s.volume = +v.value; sound(); }; v.onchange = () => { save(); play('snap'); }; on('[data-ok]', back);
  let sure = false; on('[data-erase]', b => { if (!sure) { sure = true; b.textContent = 'Tap again to erase stars and records'; return; } erase(); home(); });
}
const sound = () => setSound(set().volume / 100, set().sound);
function pause() { if (!g || g.over) return; letGo(); paused = true; show(`<div class="card"><h2>Paused</h2><p>${index === GROW ? `Grow an airport: day ${run.day}` : `${port.name}: ${index < 0 ? 'endless' : port.shifts[index].name}`}</p><button class="btn go" data-go>Keep playing</button><button class="btn" data-again>${index === GROW ? 'Start this day again' : 'Start this shift again'}</button><button class="btn" data-how>How to play</button><button class="btn" data-set>Settings</button><button class="btn" data-out>Leave</button></div>`, true); on('[data-go]', resume); on('[data-again]', () => index === GROW ? growDay() : start(port, index)); on('[data-how]', () => how(pause)); on('[data-set]', () => settings(pause)); on('[data-out]', () => index === GROW ? home() : shifts(port)); }
function resume() { paused = false; screen.innerHTML = ''; screen.className = ''; last = performance.now(); }
function result() {
  if (index === GROW) { growEnd(); return; }
  const s = data(), end = index < 0, n = g.landed + g.departed, k = key(port, index), at = AIRPORTS.indexOf(port); let head, sub, record = false, opened = null, grows = false; // grows: this win just opened Grow an airport
  if (end) { record = n > (s.best[port.id] || 0); if (record) s.best[port.id] = n; head = record ? 'New record' : 'Shift over'; sub = `You handled ${n} planes. ${record ? '' : `Your best is ${s.best[port.id]}.`}`; }
  else if (g.won) { const before = AIRPORTS.map((_, i) => isOpen(i)); grows = !growOpen(); s.stars[k] = Math.max(s.stars[k] || 0, g.stars()); head = g.stars() === 3 ? 'Perfect shift' : 'Shift complete'; const i = AIRPORTS.findIndex((_, i) => isOpen(i) && !before[i]); if (i > 0) opened = AIRPORTS[i]; sub = opened ? `${opened.name} is now open.` : g.stars() === 3 ? g.late ? 'No mistakes, and nearly everyone on time.' : 'No mistakes, and everyone on time.' : g.strikes ? 'Finish with no mistakes for three stars.' : `${g.late} planes were late. ${g.lateLimit === 1 ? 'Only one' : `Up to ${g.lateLimit}`} can be for three stars.`; }
  else { head = 'Shift over'; sub = NAMES[g.why] || ''; }
  save(); const nextShift = g.won && !end ? (index < 2 ? [port, index + 1] : at < 5 && isOpen(at + 1) ? [AIRPORTS[at + 1], 0] : null) : null;
  show(`<div class="card end"><div><h2>${head}</h2>${g.won ? `<div class="big">${starText(g.stars())}</div>` : ''}<p>${sub}</p><div class="row"><span>Landed</span><b>${g.landed}</b></div><div class="row"><span>Sent off</span><b>${g.departed}</b></div><div class="row"><span>On time</span><b>${g.onTime} of ${end ? n : g.handled}</b></div><div class="row"><span>Mistakes</span><b>${g.strikes}</b></div><div class="row"><span>Score</span><b>${g.score.toLocaleString('en')}</b></div></div><div>${nextShift ? `<button class="btn go" data-next>${nextShift[0] === port ? 'Next: ' + port.shifts[nextShift[1]].name : 'Go to ' + nextShift[0].name}</button>` : ''}${grows ? '<button class="btn newmode" data-grow><img src="art/rivers-card.jpg" alt=""><span><b>New: Grow an airport</b>Build your own, one piece a day</span></button>' : ''}<button class="btn ${nextShift ? '' : 'go'}" data-again>${g.won ? 'Play it again' : 'Try again'}</button><button class="btn" data-out>${port.name} shifts</button></div></div>`, true);
  on('[data-next]', () => start(...nextShift)); on('[data-again]', () => start(port, index)); on('[data-out]', () => shifts(port)); on('[data-grow]', growMenu);
}

// --- what happened this frame
function react() {
  for (const e of g.drain()) switch (e.type) {
    case 'incoming': play('incoming'); break;
    case 'waiting': play('waiting'); break;
    case 'arrived': { const p = g.find(e.id); if (p && TIPS[p.kind]) tip(p.kind); break; }
    case 'landed': view.pop(e.x, e.y, `+${e.pts}`, '#fff'); play('touch'); break;
    case 'departed': { const x = Math.max(70, Math.min(W - 70, e.x)), y = Math.max(70, Math.min(H - 70, e.y)); view.pop(x, y, `+${e.pts}`, '#fff'); play('done'); break; }
    case 'takeoff': play('takeoff'); break;
    case 'goaround': { const p = g.find(e.id); if (p) view.pop(p.x, p.y, 'Runway busy', '#ffd08a'); note('Runway busy, so it flew past. Bring it round again.', 'warn', 3, 2); play('around'); break; }
    case 'late': { view.pop(e.x, e.y, 'Late', '#ffd08a'); if (index >= 0 && g.late === g.lateLimit + 1 && !g.strikes) note('Too many late planes for three stars now. The shift goes on.', '', 3.5, 1); else if (index >= 0 && !data().seen.late) { data().seen.late = 1; save(); note(`A plane is late. Up to ${g.lateLimit} can be late for three stars.`, 'warn', 4.5, 2); } break; }
    case 'cleared': note('The wind turned. Redraw the planes that were coming in.', 'warn', 3.5, 2); break;
    case 'moved': note('Strong wind: waiting planes moved to the other runway.', 'warn', 3.5, 2); break;
    case 'stormturn': note('A plane turned away from the storm. Give it a new line.', 'warn', 3, 2); break;
    case 'forecast': play('weather'); { const k = e.what === 'wind' && e.strong ? 'strong' : e.what; if (!tip(k)) note({ wind: 'Wind turning soon', strong: 'Strong wind soon', storm: 'Storm building', fog: 'Fog rolling in', plow: 'Snow plough on its way' }[k], 'warn', 3, 2); } break;
    case 'wind': note(g.wind.strong ? 'Strong wind now' : 'The wind has turned', 'warn', 2.2, 1); break;
    case 'strike': g.why = e.why; view.shake = Math.max(view.shake, .8); hold = .13; view.pop(e.x, e.y, e.why === 'close' ? 'Too close!' : e.why === 'fuel' ? 'Low fuel' : 'Cancelled', '#ff8088'); play('strike'); if (!g.over) note(`${NAMES[e.why]} ${STRIKES - g.strikes === 1 ? 'One more ends the shift.' : ''}`, 'bad', 4, 3); navigator.vibrate?.(60); break;
    case 'won': play('won'); ended = 1.1; break;
    case 'lost': play('lost'); ended = 1.7; break;
  }
  if (g.planes.some(p => p.state === 'fly' && p.warn > 1)) play('warn');
}
let shown = {}; function put(k, v, f) { if (shown[k] !== v) { shown[k] = v; f(v); } }
function hud(reset) {
  if (reset) shown = {}; const n = g.landed + g.departed;
  put('n', index === -1 ? n : `${g.handled} / ${g.total}`, v => { $('#count b').textContent = v; if (index === -1) $('#count span').textContent = 'planes handled'; });
  if (index === GROW) put('d', g.score, v => { $('#count span').innerHTML = `Day ${run.day}<em> · ${pax(run.score + v)} <u>passengers</u><svg viewBox="0 0 12 12" aria-label="passengers"><circle cx="6" cy="3.2" r="2.4"/><path d="M1.4 11.500a4.600 4.600 0 0 1 9.200 0z"/></svg></em>`; });
  if (index >= 0) put('s', g.reach(), v => { $('#count span').innerHTML = '★'.repeat(v) + `<i>${'★'.repeat(3 - v)}</i>`; $('#count span').className = 'reach'; $('#count').setAttribute('aria-label', `${v} stars still possible`); }); else $('#count span').className = '';
  put('k', g.strikes, v => { $('#strikes').innerHTML = [0, 1, 2].map(i => `<i class="${i < v ? 'on' : ''}"></i>`).join(''); $('#strikes').setAttribute('aria-label', `${v} of 3 mistakes`); });
  const w = g.pendingWind, a = (w || g.wind).ang + Math.PI / 2 - (view.wide ? Math.PI / 2 : 0), left = w ? Math.ceil(w.at - g.t) : 0; put('w', Math.round(a * 100) + '/' + left, () => { $('#needle').style.transform = `rotate(${a}rad)`; $('#wind').className = w ? 'soon' : ''; $('#wind span').textContent = w ? `turns in ${left}` : g.wind.strong ? 'strong wind' : 'wind'; $('#wind').setAttribute('aria-label', w ? `Wind changes in ${left} seconds` : 'Wind direction'); });
  put('f', fast, v => $('#fast').setAttribute('aria-pressed', v));
}
function guide() { // first shift only: show the gesture until it has been done once
  const s = data().seen; if (port !== AIRPORTS[0] || index > 1 || pens.size) return null;
  if (index === 0 && !s.land) { const p = g.planes.find(p => p.state === 'fly' && !p.land); if (!p || p.x < 20 || p.x > W - 20 || p.y < 20 || p.y > H - 20) return null; const e = g.runways[0].ends[g.runways[0].active], out = { x: e.x - e.dx * 260, y: e.y - e.dy * 260 }, end = { x: e.x - e.dx * 60, y: e.y }; note('Put your finger on the plane and draw a line through the green arrows.', '', .5, 1); return p.x * e.dx > (e.x - e.dx * 200) * e.dx ? [p, { x: Math.min(W - 60, out.x), y: e.y + (p.y < e.y ? -170 : 170) }, end] : [p, end]; }
  if (index === 1 && !s.depart) { const p = g.planes.find(p => p.state === 'hold' && !p.go); if (!p || p.clock < 1) return null; const x = g.exits[p.exit]; note(`Now draw from the waiting plane to gate ${x.n}. It takes off when the runway is clear.`, '', .5, 1); return [p, { x: Math.max(40, Math.min(W - 40, x.x)), y: x.y }]; }
  return null;
}

// --- drawing lines
const canvas = $('#field');
function refuse(pen, why) { if (!why || pen.said === why) return; pen.said = why; note(WHY[why], 'warn', 3, 2); play('no'); }
canvas.addEventListener('pointerdown', e => { if (!g || g.over || paused || (e.pointerType === 'mouse' && e.button)) return; const q = view.toField(e.clientX, e.clientY), p = g.pick(q.x, q.y, Math.max(52, 36 / view.k)); if (!p || [...pens.values()].some(v => v.id === p.id)) return; if (!g.begin(p.id, q.x, q.y)) return; try { canvas.setPointerCapture(e.pointerId); } catch { /* scripted touch */ } pens.set(e.pointerId, { id: p.id, said: '' }); play('grab'); e.preventDefault(); });
canvas.addEventListener('pointermove', e => { const pen = pens.get(e.pointerId); if (!pen || !g || paused) return; const all = e.getCoalescedEvents?.() || []; for (const m of all.length ? all : [e]) { const q = view.toField(m.clientX, m.clientY), r = g.extend(pen.id, q.x, q.y); if (r === 'land' || r === 'exit') { play('snap'); navigator.vibrate?.(12); const s = data().seen; if (r === 'land' && !s.land) { s.land = 1; save(); note('It will land by itself. Bring the next ones in the same way.', '', 4, 2); } if (r === 'exit' && !s.depart) { s.depart = 1; save(); } finish(e.pointerId); return; } refuse(pen, r); } });
function finish(pid) { const pen = pens.get(pid); if (!pen) return; pens.delete(pid); g?.end(pen.id); }
// An interrupted line never clears a waiting plane for take-off. A flying plane keeps what was drawn.
function drop(pid) { const pen = pens.get(pid); if (pen && g?.find(pen.id)?.state === 'hold') { pens.delete(pid); g.cancel(pen.id); } else finish(pid); }
for (const t of ['pointerup', 'lostpointercapture']) canvas.addEventListener(t, e => finish(e.pointerId)); canvas.addEventListener('pointercancel', e => drop(e.pointerId));
function letGo() { for (const k of [...pens.keys()]) drop(k); }

// These act on the press, not the click: right after drawing a line a browser can swallow the click. Keyboard presses still arrive as clicks.
function press(sel, f) { const b = $(sel); let at = -1e9; b.addEventListener('pointerdown', e => { if (e.button) return; e.preventDefault(); at = performance.now(); f(); }); b.addEventListener('click', () => { if (performance.now() - at > 700) f(); b.blur(); }); }
press('#pause', pause); press('#fast', () => { fast = !fast; if (g) hud(); });
addEventListener('keydown', e => { if (e.repeat || e.target.matches?.('input')) return; const k = e.key.toLowerCase(); if (k === 'm') { set().sound = !set().sound; save(); sound(); if (g) note(set().sound ? 'Sound on' : 'Sound off', '', 1.2); } if (!g || g.over) return; if (k === 'escape' || k === 'p') paused ? resume() : pause(); if (k === ' ' && !paused && e.target.tagName !== 'BUTTON') { e.preventDefault(); pause(); } if (k === 'f' && !paused) fast = !fast; });
// Leaving the tab or the window drops any line being drawn and pauses. Both events can arrive together; the second finds the game paused already.
function away() { if (!g || paused || g.over) return; for (const pen of pens.values()) g.cancel(pen.id); pens.clear(); pause(); }
document.addEventListener('visibilitychange', () => { if (document.hidden) away(); }); addEventListener('blur', away);
function fit() { view.layout(parseFloat(getComputedStyle($('#bar')).height) || 56); document.body.classList.toggle('wide', view.wide); if (g) { hud(true); preload(port); } } addEventListener('resize', fit); addEventListener('orientationchange', fit); view.c.addEventListener('contextlost', e => { e.preventDefault(); if (g) pause(); });

let last = performance.now(), frames = 0;
function advance(dt) { let left = dt * (fast ? 2 : 1); while (left > 1e-6 && !g.over) { const s = Math.min(1 / 60, left); g.step(s); left -= s; } react(); }
function frame(now) {
  requestAnimationFrame(frame); if (document.hidden) return; if (now - last < 13) return; const dt = Math.min(.05, (now - last) / 1000); last = now; frames++;
  if (!g) return; if (!paused && hold <= 0) { if (!g.over) advance(dt); } hold -= dt;
  if (g.over && ended > 0) { ended -= dt; if (ended <= 0) { result(); return; } }
  if (screen.classList.contains('over') && !paused) return;
  for (const [pid, pen] of pens) if (!g.find(pen.id) || !g.canSteer(g.find(pen.id))) finish(pid);
  const gd = paused || g.over ? null : guide(); view.draw(g, paused ? 0 : dt, { held: [...pens.values()].map(p => p.id), guide: gd, shake: set().shake && !matchMedia('(prefers-reduced-motion: reduce)').matches }); hud(); if (performance.now() > noteUntil) { $('#note').className = ''; noteRank = 0; }
}
window.tower = { get g() { return g; }, view, AIRPORTS, data, start: (i, j) => start(AIRPORTS[i], j), get frames() { return frames; }, advance: s => { let t = s; while (t > 0 && g && !g.over) { g.step(1 / 60); t -= 1 / 60; } if (g) react(); }, freeze: v => { paused = v; } };
sound(); home(); requestAnimationFrame(frame);
