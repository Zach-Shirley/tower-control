const KEY = 'tower-control-v1', fresh = () => ({ stars: {}, best: {}, seen: {}, grow: { run: null, best: 0, day: 0 }, set: { sound: true, volume: 60, slow: false, shake: true, all: false } });
let d = fresh(); try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && typeof s === 'object') d = { ...d, ...s, set: { ...d.set, ...s.set }, grow: { ...d.grow, ...s.grow } }; } catch { /* start fresh */ }
export const data = () => d;
export function save() { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch { /* private mode: play on without saving */ } }
export function erase() { const set = d.set; d = fresh(); d.set = { ...set, all: false }; save(); }
