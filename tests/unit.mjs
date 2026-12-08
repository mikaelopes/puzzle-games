// Fast tests without a browser: account progress merge and generation for every game.
// Run with: node tests/unit.mjs
import assert from 'node:assert/strict';
import { loadCDL } from './helpers/load.mjs';
import { createRequire } from 'node:module';
const require_ = createRequire(import.meta.url);

const CDL = loadCDL();
let n = 0; const ok = (name, fn) => { fn(); n++; console.log('ok', name); };

// ---------- progress merge ----------
const { merge, mergeProg } = CDL.cloudMerge;
ok('best result of each level wins', () => {
  const a = { sudoku: { lv: { '0-0': { s: 2, t: 50 }, '0-1': { s: 3, t: 90 } }, ls: { a: 1 }, dy: { '2026-01-01': 1 } } };
  const b = { sudoku: { lv: { '0-0': { s: 3, t: 70 }, '0-1': { s: 3, t: 80 } }, ls: { b: 1 }, dy: {} }, rainhas: { lv: { '1-0': { s: 1, t: 5 } }, ls: {}, dy: {} } };
  const m = mergeProg(a, b);
  assert.deepEqual(m.sudoku.lv['0-0'], { s: 3, t: 70 });
  assert.deepEqual(m.sudoku.lv['0-1'], { s: 3, t: 80 });
  assert.deepEqual(Object.keys(m.sudoku.ls).sort(), ['a', 'b']);
  assert.ok(m.sudoku.dy['2026-01-01'] && m.rainhas.lv['1-0']);
  assert.deepEqual(mergeProg(b, a), m, 'order does not matter');
});
ok('the first-time tutorial flag survives a sync; done beats skipped', () => {
  const e = { lv: {}, ls: {}, dy: {} };
  assert.equal(mergeProg({ sudoku: { ...e, tu: 2 } }, {}).sudoku.tu, 2);
  assert.equal(mergeProg({ sudoku: { ...e, tu: 2 } }, { sudoku: { ...e, tu: 1 } }).sudoku.tu, 1);
  assert.equal(mergeProg({ sudoku: e }, { sudoku: e }).sudoku.tu, undefined);
});
ok('newest version wins, deletions included', () => {
  const now = 1e12;
  const L = { d: { 's:x': '"local"', 's:y': '"kept"' }, t: { 's:x': now - 10, 's:y': now - 5, 's:z': now - 1 } };
  const R = { d: { 's:x': '"cloud"', 's:z': '"deleted later"' }, t: { 's:x': now - 1, 's:z': now - 9 } };
  const m = merge(L, R, now);
  assert.equal(m.d['s:x'], '"cloud"');
  assert.equal(m.d['s:y'], '"kept"');
  assert.ok(!('s:z' in m.d), 'a newer deletion removes');
  assert.ok(m.t['s:z'], 'the deletion is recorded');
});
ok('first sign-in on an empty device pulls everything from the cloud', () => {
  const R = { d: { p: JSON.stringify({ sudoku: { lv: { '0-0': { s: 3, t: 9 } }, ls: {}, dy: {} } }) }, t: { p: 5 } };
  const m = merge({ d: {}, t: {} }, R);
  assert.equal(JSON.parse(m.d.p).sudoku.lv['0-0'].s, 3);
});
ok('size limit drops old games in progress, never the progress', () => {
  const d = { p: '{}' }, t = { p: 1 }; for (let i = 0; i < 20; i++) { d['s:' + i] = JSON.stringify('x'.repeat(50000)); t['s:' + i] = i + 10; }
  const m = merge({ d, t }, null);
  assert.ok(JSON.stringify(m.d).length <= 700000); assert.ok(m.d.p); assert.ok(m.d['s:19'] && !m.d['s:0']);
});

// ---------- every game generates in every tier ----------
for (const id of CDL.order) {
  const g = CDL.games[id];
  ok(`${id}: generates all ${g.tiers.length} tiers`, () => {
    for (let t = 0; t < g.tiers.length; t++) for (let s = 1; s <= 2; s++) {
      const t0 = Date.now(); const pz = g.generate(t, CDL.U.rng(CDL.U.hashStr(`${id}:${t}:${s}`)));
      assert.ok(pz, `${id} tier ${t}`); assert.ok(Date.now() - t0 < 8000, `${id} tier ${t} too slow`);
    }
  });
}
// ---------- Palavra Oculta: colours with repeated letters ----------
ok('oculta: repeated letters', () => {
  const { score } = CDL.games.oculta._test;
  assert.equal(score('arara', 'carro').join(''), '11020');
  assert.equal(score('carro', 'carro').join(''), '22222');
});
// ---------- word filter and the Sete Letras dictionary ----------
ok('filter: offensive words are refused everywhere, sensitive ones only as answers', () => {
  const { offensive, blocked } = CDL.words;
  for (const w of ['porra', 'CARALHO', 'bucetinha', 'fodendo']) assert.ok(offensive(w) && blocked(w), w);
  for (const w of ['aids', 'AIDS', 'câncer', 'estupro', 'suicídio', 'nazista', 'escravo']) assert.ok(blocked(w) && !offensive(w), w);
  for (const w of ['casa', 'cubo', 'redil', 'computador', 'caminhar']) assert.ok(!blocked(w), w);
});
ok('no answer list holds a filtered word', () => {
  const { ANS } = CDL.games.oculta._test, { WORDS } = CDL.games.letras._test;
  for (const n in ANS) assert.deepEqual([...ANS[n].filter(w => CDL.words.blocked(w))], [], `Palavra Oculta ${n} letters`);
  assert.deepEqual([...WORDS.map(([w]) => w).filter(w => CDL.words.blocked(w))], [], 'Sete Letras');
  assert.ok(!ANS[4].includes('aids') && !ANS[4].includes('foda'));
});
ok('Sete Letras dictionary: front-coded file decodes to real words, inflections included, nothing offensive', () => {
  const fs = require_('fs');
  const F = fs.readFileSync(new URL('../js/letras-ok.js', import.meta.url), 'utf8').match(/window\.LETRAS_OK = "([^"]*)"/)[1];
  const S = new Set(); let prev = '';
  for (const m of F.matchAll(/([A-Z])([a-z]*)/g)) { prev = prev.slice(0, m[1].charCodeAt(0) - 65) + m[2]; S.add(prev); }
  assert.ok(S.size > 200000, `${S.size} words`);
  for (const w of ['redil', 'falou', 'gatos', 'bonitas', 'animais', 'conhecer', 'cancer']) assert.ok(S.has(w), w);
  for (const w of ['porra', 'caralho', 'xyzw', 'casaa']) assert.ok(!S.has(w), w);
  for (const w of S) assert.ok(/^[a-z]{4,}$/.test(w) && new Set(w).size <= 7, w);
  // every answer is in the dictionary too, so a typed answer is never reported as unknown
  for (const [w] of CDL.games.letras._test.WORDS) assert.ok(S.has(w), w);
});
ok('extra points keep the best total per puzzle; free hints spent are unioned', () => {
  const e = { lv: {}, ls: {}, dy: {} };
  const m = mergeProg({ letras: { ...e, xp: { '0-0': 12, 'd-2026-12-08': 5 }, fh: { a: 1 } } }, { letras: { ...e, xp: { '0-0': 7, 'f-9': 30 }, fh: { b: 1 } } });
  assert.deepEqual({ ...m.letras.xp }, { '0-0': 12, 'd-2026-12-08': 5, 'f-9': 30 });
  assert.deepEqual(Object.keys(m.letras.fh), ['a', 'b']);
  assert.equal(mergeProg({ letras: e }, {}).letras.xp, undefined);
});
console.log(`\n${n} tests passed`);
