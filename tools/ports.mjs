// Hands runway positions to the Blender script. Run it after moving a runway: node tools/ports.mjs
import fs from 'node:fs'; import { AIRPORTS } from '../src/airports.js'; fs.writeFileSync('art/airports.json', JSON.stringify(AIRPORTS.map(({ id, look, runways, pads = [] }) => ({ id, look, runways, pads }))));
