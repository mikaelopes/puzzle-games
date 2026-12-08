// Golden levels: track levels use fixed seeds, so "Médio 7" must stay the same puzzle forever. Players' saved
// games in progress depend on it. This test fingerprints a sample of track levels per game and fails when a
// change to a generator silently alters them.
//   Intentional change? bump `ver` in that game's register() call (old in-progress saves are then ignored),
//   then refresh the fingerprints with: npm run golden:update
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { loadCDL, canon } from '../helpers/load.mjs';

const FILE = new URL('./golden.json', import.meta.url);
const { games, order, U } = loadCDL();
const LEVELS = [0, 5, 11];
// same seed formula as js/app.js start() for track levels
const print = id => Object.fromEntries(games[id].tiers.flatMap((_, t) => LEVELS.map(l => {
  const pz = games[id].generate(t, U.rng(U.hashStr(`${id}:${t}:${l}`)));
  return [`${t}-${l}`, crypto.createHash('sha256').update(canon(pz)).digest('hex').slice(0, 16)];
})));

const current = Object.fromEntries(order.map(id => [id, { ver: games[id].ver || 1, levels: print(id) }]));
if (process.env.UPDATE_GOLDEN) { fs.writeFileSync(FILE, JSON.stringify(current, null, 2) + '\n'); console.log('golden.json updated'); }
const golden = JSON.parse(fs.readFileSync(FILE, 'utf8'));

for (const id of order) {
  test(`${id}: track levels are unchanged`, () => {
    const g = golden[id], c = current[id];
    assert.ok(g, `${id} has no golden entry: run npm run golden:update`);
    const changed = Object.keys(c.levels).filter(k => c.levels[k] !== g.levels[k]);
    if (!changed.length) return;
    assert.notEqual(c.ver, g.ver, `${id}: levels ${changed.join(', ')} changed but ver is still ${c.ver}. ` +
      `Players' saved games would load onto a different board: bump ver in the game's file (${games[id].src.at(-1)}).`);
    assert.fail(`${id}: ver bumped to ${c.ver}; confirm the new levels with npm run golden:update`);
  });
}
