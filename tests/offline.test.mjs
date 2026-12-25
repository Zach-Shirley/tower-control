import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import { text } from '../tools/sw.mjs';
test('sw.js matches the files it keeps (if not: node tools/sw.mjs)', () => assert.equal(fs.readFileSync('sw.js', 'utf8'), text()));
