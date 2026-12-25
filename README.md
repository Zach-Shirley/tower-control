# Tower Control

Draw a line to land each plane and send each departure to its gate, without letting any two get too close. Six invented airports, 18 shifts of two to four minutes, and an endless mode at each.

**How to play.** Drag from a plane through the green arrows to land it. Drag from a waiting plane to the gate with the same letter; it takes off when the runway is clear. Redraw a line at any time. Planes land into the wind, so when the wind turns, the arrows move to the other end. Three mistakes end a shift. Works with touch or mouse, upright or sideways. Keys: Space or P pause, F double speed, M sound.

**Run it.** `npm start`, then open http://127.0.0.1:5396/. It is plain HTML and JavaScript with nothing to build or install.

**Checks.** `npm test` for the rules. `node tests/browser.mjs phone` (or `desktop`, `side`) plays it in a real browser; it borrows Playwright from the Airline Network folder next door. `npm run balance` lets automatic players of different skill play every shift.

**Art.** The aircraft and landscapes are modelled by the scripts in `tools/planes.py` and `tools/ground.py` and rendered in Blender. The places are invented. Sounds are made in the browser.

**Credits.** Made by Zach Shirley with Claude. Typeface: B612, SIL Open Font License (`fonts/OFL.txt`).

All rights reserved; source is public to read.
