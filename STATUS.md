# Tower Control: status

2026-12-24. Finished first version, live at https://zach-shirley.github.io/tower-control/.

**Open it:** `npm start`, then http://127.0.0.1:5396/ (port can be changed: `node tools/serve.mjs 5400`). Pictures are in `pictures/`.

**In it:** 6 invented airports, 18 shifts of about 2 to 4 minutes, endless at each airport, 4 aircraft, turning and strong wind, storms, fog, snow ploughs. Draw to land, draw to send off. Upright and sideways are the same field turned a quarter, so difficulty is equal. Save key: `tower-control-v1`.

**Checked**
- 27 rules tests, including every shift won with three stars by an automatic player.
- 17 browser checks each at 390x844 touch, 812x375 touch and 1366x768 mouse, muted (simulated touch, not a real phone).
- About 72 frames a second at phone size on this PC.
- Difficulty, 9 to 10 plays per shift, traffic as a person gets it. Beginner bot wins: Meadow, Harbour 100%; Rivers 100, 100, 78%; Mesa 100, 89, 89%; Island 100, 78, 89%; Fjord 90, 80, 60%. A careless bot goes from 100% on the first shift to none on the last. An average bot wins 80 to 100% everywhere.
- First version was too sparse (2 to 3 planes at once). Now about 4, with 10 to 18 lines a minute.

**Known faults and limits**
- Bots spot conflicts better than people, so real difficulty is a guess.
- Small steps show rather than an even slope: Island 2 is harder for the beginner bot than Island 3.
- Red Mesa has many fly-pasts (6 to 10 a shift for bots), because either runway blocks the other.
- Leaving mid-shift loses the shift; only stars, records and settings are saved.
- Landscapes are 0.3 to 0.7 MB each, loaded one airport at a time; a plain colour shows until then. The rest download quietly a few seconds after the first visit, for offline play.
- Not tested: a real phone, Safari, or the sounds by ear.

**Needs a person:** is it fun and tense, is the pace right, do the sounds suit it?

**Before any release:** `node tools/sw.mjs` (a test fails if it was forgotten). Players see an update on the visit after it downloads. `node tests/offline.mjs` plays with the server off.
**Rebuilding art:** after moving a runway run `node tools/ports.mjs`, then `tools/ground.py` through `render-turn.sh`, then `python tools/cards.py`.
**Tools:** `balance.mjs` (win rates), `busy.mjs` (how full the sky is), `tune.mjs` and `seeds.mjs` (traffic patterns), `look.mjs` (pictures).
