# Tower Control

**[Play it in your browser](https://zach-shirley.github.io/tower-control/)**, on a phone or a computer.

![Three of the airports on a phone](pictures/1-phone.jpg)

Draw a line to land each plane and send each departure to its gate, without letting any two get too close. Six invented airports, 18 shifts of two to four minutes, and an endless mode at each. In **Grow an airport** you start with one runway and choose what to add after every day.

**How to play.** Drag from a plane through the green arrows to land it. Drag from a waiting plane to the gate with the same letter; it takes off when the runway is clear. Redraw a line at any time. Planes land into the wind, so when the wind turns, the arrows move to the other end. Three mistakes end a shift. Rings show how long a plane has to be on time; late planes cost the third star. Works with touch or mouse, upright or sideways. 

**Grow an airport.** Opens after the first shift. Each day brings more planes. After it you pick one of three cards: something that helps (a second runway, a helipad, fast turn-offs, approach lights, ground crew, radar), or an airline, which brings bigger planes with more passengers and makes the sky harder. What you build shows on the field. Three mistakes in the whole run close the airport. The score is passengers; late planes bring half. The airport is saved between days.

Keys: Space or P pause, F double speed, M sound.

**Run it.** `npm start`, then open http://127.0.0.1:5396/. It is plain HTML and JavaScript with nothing to build or install.

**Checks.** `npm test` for the rules. `node tests/browser.mjs phone` (or `desktop`, `side`) plays it in a real browser; it borrows Playwright from the Airline Network folder next door. `npm run balance` lets automatic players of different skill play every shift.

**Status.** First full version, December 2026. Tested by scripts in Chromium with simulated touch and a mouse: 41 rules tests, 18 browser checks at each of three screen sizes, and a run with the server switched off. Automatic players of different skill measured the difficulty.

**Not tested.** A real phone, Safari, the sounds or the sounds by ear. Zach has played the first version; the time limits added since have only been measured with automatic players.

**Known limits.** Offline play starts working once everything has downloaded, shortly after the first visit. Leaving in the middle of a shift loses that shift. On Red Mesa planes often have to go round again, because each runway blocks the other.

**Art.** The aircraft and landscapes are modelled by the scripts in `tools/planes.py` and `tools/ground.py` and rendered in Blender. The places are invented. Sounds are made in the browser.

**Story and credits.** Zach asked for more games to build; Claude chose this one, then designed, coded and tested it. Typeface: B612, SIL Open Font License (`fonts/OFL.txt`).

All rights reserved; source is public to read.
