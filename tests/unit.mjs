// Fast tests without a browser: account progress merge and generation for every game.
// Run with: node tests/unit.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { loadCDL } from './helpers/load.mjs';
import { createRequire } from 'node:module';
const require_ = createRequire(import.meta.url);

const CDL = loadCDL();
let n = 0; const ok = (name, fn) => { fn(); n++; console.log('ok', name); };

// ---------- lesson exercises ----------
ok('every game has an exercise in its tutorial page, and every exercise can be solved', () => {
  for (const id of CDL.order) {
    const g = CDL.games[id];
    assert.ok(g.lessons[0].pages[0].try, `${id}: the tutorial page has an exercise`);
    for (const L of g.lessons) for (const p of L.pages) {
      const x = p.try; if (!x) continue;
      const where = `${id}/${L.id}`, N = (x.cells || []).length, cols = x.cols || N;
      assert.ok(x.ask && x.ok, `${where}: task and explanation`);
      assert.equal([!!x.pick, !!x.walk, !!x.opts].filter(Boolean).length, 1, `${where}: one kind of task`);
      if (x.cells) assert.equal(N % cols, 0, `${where}: full rows`);
      if (x.pick) { assert.ok(x.pick.length && x.pick.every(i => Number.isInteger(i) && i >= 0 && i < N), `${where}: picks on the board`); assert.ok(x.no, `${where}: says why a wrong cell is wrong`); }
      if (x.opts) { assert.ok(x.ans >= 0 && x.ans < x.opts.length, `${where}: answer among the options`); assert.ok(x.opts.every((_, k) => k === x.ans || (x.why || [])[k]), `${where}: every wrong option explained`); }
      if (x.walk) {
        const s = x.walk.sol, near = (a, b) => Math.abs(Math.floor(a / cols) - Math.floor(b / cols)) + Math.abs(a % cols - b % cols) === 1;
        assert.equal(new Set(s).size, N, `${where}: the path visits every cell once`);
        assert.ok(s.every((c, k) => !k || near(s[k - 1], c)), `${where}: the path moves to a neighbour each step`);
      }
    }
  }
});

// ---------- progress merge ----------
// results cross the VM boundary as plain data, so they compare by value with objects made here
const J = x => JSON.parse(JSON.stringify(x));
const merge = (...a) => J(CDL.cloudMerge.merge(...a)), mergeProg = (...a) => J(CDL.cloudMerge.mergeProg(...a));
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
ok('daily wins (wd) merge by best stars and keep every day', () => {
  const e = { lv: {}, ls: {}, dy: {} };
  const m = mergeProg({ luzes: { ...e, wd: { '2026-12-08|j-0': 2, '2026-12-07|j-3': 3 } } }, { luzes: { ...e, wd: { '2026-12-08|j-0': 3, '2026-12-08|d-2026-12-08': 1 } } });
  assert.deepEqual(JSON.parse(JSON.stringify(m.luzes.wd)), { '2026-12-07|j-3': 3, '2026-12-08|d-2026-12-08': 1, '2026-12-08|j-0': 3 });
});
ok('lighter phases, boards seen in a challenge and replay counts survive a sync', () => {
  const e = { lv: {}, ls: {}, dy: {} };
  const m = JSON.parse(JSON.stringify(mergeProg({ luzes: { ...e, ez: { 'j-3': 1 }, rp: { 'j-1': 2 } } }, { luzes: { ...e, sn: { 'j-9': 1 }, rp: { 'j-1': 1, '2-0': 1 } } })));
  assert.deepEqual(m.luzes.ez, { 'j-3': 1 }); assert.deepEqual(m.luzes.sn, { 'j-9': 1 }); assert.deepEqual(m.luzes.rp, { '2-0': 1, 'j-1': 2 });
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

// ---------- the catalogue the home screen reads is up to date with the game files ----------
const { build } = await import('../tools/catalog.mjs');
ok('js/catalog.js matches the games (run npm run catalog)', () => {
  assert.equal(fs.readFileSync(new URL('../js/catalog.js', import.meta.url), 'utf8'), build());
});

// ---------- the rules live in js/rules.js; the texts that explain them are written from it ----------
const { readme } = await import('../tools/catalog.mjs');
ok('README rules section matches js/rules.js (run npm run catalog)', () => {
  assert.equal(fs.readFileSync(new URL('../README.md', import.meta.url), 'utf8'), readme());
});
ok('the rule book quotes the numbers of the rules', () => {
  const R = CDL.RULES, T = CDL.ruleText, all = T.all().map(([a, b]) => a + ' ' + b).join(' ');
  assert.ok(T.all().every(([a, b]) => a && b && !/undefined|NaN/.test(b)));
  for (const x of [R.hints.start, R.hints.cap, R.cost.answer, R.nudge.idle, R.journey.gate, R.journey.ch, R.ring, R.auto.max, R.auto.first, R.rank.max, R.stars.swapMax])
    assert.ok(all.includes(String(x)), `rule book mentions ${x}`);
  assert.equal(CDL.starsFor(0, R.stars.lim), 3); assert.equal(CDL.starsFor(0, R.stars.lim + 1), 2);
  assert.equal(CDL.starsFor(R.stars.help2 + 1, 0), 1); assert.equal(CDL.rankPts(3, 4, 9), R.rank.max);
});
// texts must not promise rules that no longer exist: free hints in challenges, hints that keep the stars...
ok('no text describes old rules', () => {
  const stale = [/\bdica grátis/i, /não tira(m)? estrela/i, /sem erros e sem dicas/i, /dica (não|nao) custa/i, /Pedir dica/];
  const dir = new URL('../js/', import.meta.url);
  for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.js') && f !== 'rules.js')) {
    const src = fs.readFileSync(new URL(f, dir), 'utf8');
    for (const re of stale) assert.ok(!re.test(src), `${f}: ${re}`);
  }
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
ok('crossword bank: unique answers of 3-10 letters, clues that do not give the answer away, nothing filtered', () => {
  const N = w => w.normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/[^A-Z]/g, '');
  const seen = new Map(), per = [0, 0, 0, 0];
  for (const [w, clue, d] of CDL.PALAVRAS) {
    const a = N(w); per[d]++;
    assert.ok(!seen.has(a), `${w} repeats ${seen.get(a)} (same answer in the grid)`); seen.set(a, w);
    assert.ok(a.length >= 3 && a.length <= 10, `${w}: 3 to 10 letters`);
    assert.ok(!clue.split(/[^A-Za-zÀ-ÿ]+/).map(N).includes(a), `the clue of ${w} contains the answer`);
    assert.ok(!CDL.words.blocked(a.toLowerCase()), `${w} is filtered`);
    assert.ok(/^[^a-z]/.test(clue) && !/\s$/.test(clue), `${w}: clue starts with a capital letter`);
  }
  // enough words per level that the 12 levels of a tier rarely repeat one (users complained about repeats)
  assert.ok(per[1] >= 450 && per[2] >= 380 && per[3] >= 250, `words per level: ${per.slice(1)}`);
});
ok('crosswords: the 12 levels of each tier mostly use different words', () => {
  const g = CDL.games.cruzadas;
  for (let t = 0; t < g.tiers.length; t++) {
    const all = [];
    for (let l = 0; l < 12; l++) all.push(...g.generate(t, CDL.U.rng(CDL.U.hashStr(`cruzadas:${t}:${l}`))).words.map(w => w.ans));
    const distinct = new Set(all).size / all.length;
    assert.ok(distinct >= 0.8, `${g.tiers[t].name}: only ${Math.round(distinct * 100)}% different words`);
  }
});
ok('Sete Letras dictionary: front-coded file decodes to real words, inflections included, nothing offensive', () => {
  const fs = require_('fs');
  const F = fs.readFileSync(new URL('../js/letters-ok.js', import.meta.url), 'utf8').match(/window\.LETRAS_OK = "([^"]*)"/)[1];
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
ok('the home screen groups every game in exactly one kind (js/app.js CATS)', () => {
  const src = fs.readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  const block = src.slice(src.indexOf('const CATS = ['), src.indexOf('CDL.cats = CATS'));
  const ids = [...block.matchAll(/ids: \[([^\]]*)\]/g)].flatMap(m => [...m[1].matchAll(/'([a-z]+)'/g)].map(x => x[1]));
  assert.equal(ids.length, new Set(ids).size, 'no game in two kinds');
  assert.deepEqual([...ids].sort(), [...CDL.order].sort());
});
