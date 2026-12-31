# Tower Control: status

2026-12-24. Finished first version, live at https://zach-shirley.github.io/tower-control/.

**Open it:** `npm start`, then http://127.0.0.1:5396/ (port can be changed: `node tools/serve.mjs 5400`). Pictures are in `pictures/`.

**In it:** 6 invented airports, 18 shifts of about 2 to 4 minutes, endless at each airport, 4 aircraft, turning and strong wind, storms, fog, snow ploughs. Draw to land, draw to send off. Upright and sideways are the same field turned a quarter, so difficulty is equal. Save key: `tower-control-v1`.

**Checked**
- 41 rules tests, including every shift won with three stars by an automatic player.
- 18 browser checks each at 390x844 touch, 812x375 touch and 1366x768 mouse, muted (simulated touch, not a real phone).
- About 72 frames a second at phone size on this PC.
- Difficulty, 8 plays per shift, before and after the change below: beginner bot wins 94% then 91% of shifts and gets three stars in 56% then 42%; good bot wins 100% both times, three stars in 91% then 73% (same shifts compared). Lowest beginner win rates: Island 2 and 3, 63%.
- First version was too sparse (2 to 3 planes at once). Now about 4, with 10 to 18 lines a minute.

**Changed 2026-12-25 after Zach played**
- **Lines (`src/line.js`):** he crashed because a tight 180 became a full circle. The old turn aimed at the finger's position and circled when it lay inside the turning circle. Now the plane follows the drawn line's direction, counted without wrapping, so tight bends are widened the same way round. `node tools/curves.mjs`: 680 surprise loops in 1,260 lines before, 0 in 2,520 after. While drawing, faint is the finger's line and bold is the line flown.
- By design, strokes under 42 field units (about 18 px on a phone) count as a tap, and circles about 3 px across count as finger shake.
- **Time:** each shift has `due: [seconds to land, seconds to start take-off]`. Late planes cost the third star (about 1 in 10 allowed), never a mistake. Fuel is about 18% shorter and waiting 80 s, not 100, with extra room in the first four shifts.

**Added 2026-12-31: Grow an airport** (`src/grow.js`)
- Uses the Twin Rivers landscape, with its runways, a helipad, turn-offs, lights, crew and radar added by the player's choices. The saved game is each morning, or the choice after a day.
- The 18 shifts and Endless are unchanged: `Game` has a `mods` object that is plain for them (tested).

**Known faults and limits**
- Bots spot conflicts better than people, so real difficulty is a guess.
- Red Mesa has many fly-pasts (6 to 10 a shift for bots), because either runway blocks the other.
- Leaving mid-shift loses the shift; only stars, records and settings are saved.
- Landscapes are 0.3 to 0.7 MB each, loaded one airport at a time; a plain colour shows until then. The rest download quietly a few seconds after the first visit, for offline play.
- Not tested: a real phone, Safari, or the sounds by ear.

**Needs a person:** do turns now feel right, is the third star hard enough or annoying, do the sounds suit it?

**Before any release:** `node tools/sw.mjs` (a test fails if it was forgotten). Players see an update on the visit after it downloads. `node tests/offline.mjs` plays with the server off.
**Rebuilding art:** after moving a runway run `node tools/ports.mjs`, then `tools/ground.py` through `render-turn.sh`, then `python tools/cards.py`.
**Tools:** `balance.mjs` (win rates), `busy.mjs` (how full the sky is), `tune.mjs` and `seeds.mjs` (traffic patterns), `look.mjs` (pictures).
