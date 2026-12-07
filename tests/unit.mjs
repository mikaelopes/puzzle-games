// Fast tests without a browser: account progress merge and generation for every game.
// Run with: node tests/unit.mjs
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const root = new URL('../', import.meta.url).pathname;
const mem = {};
const ctx = {
  console, performance, setTimeout, clearTimeout,
  localStorage: {
    get length() { return Object.keys(mem).length; }, key: i => Object.keys(mem)[i],
    getItem: k => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = String(v); }, removeItem: k => { delete mem[k]; }
  }
};
ctx.window = ctx; vm.createContext(ctx);
const html = fs.readFileSync(root + 'index.html', 'utf8');
for (const [, src] of html.matchAll(/<script src="(js\/[^"]+)"><\/script>/g)) {
  if (src === 'js/app.js') continue; // UI: needs a DOM
  vm.runInContext(fs.readFileSync(root + src, 'utf8'), ctx, { filename: src });
}
const { CDL } = ctx;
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
console.log(`\n${n} tests passed`);
