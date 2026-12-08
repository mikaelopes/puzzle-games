// Anti-tampering and robustness: whatever a player (or a broken device) puts in localStorage or in their account
// document, the sync and the app must neither crash nor let it escape its place. Fuzzing with fast-check
// (fc.anything and hand-made hostile shapes), equivalence classes and boundary values for the ranking helpers,
// and the shared utilities' contracts.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import fc from 'fast-check';
import { loadCDL, canon } from '../helpers/load.mjs';

const CDL = loadCDL(), { merge, mergeProg } = CDL.cloudMerge, { U, Store } = CDL;
vm.runInNewContext(fs.readFileSync(new URL('../../js/ranking.js', import.meta.url), 'utf8'), { CDL, window: {} });
const { weekKey, dayKey, dayScore, nickProblem, cleanNick, shownNick } = CDL.ranking._test;
const RUNS = Number(process.env.FC_RUNS || 300);
const J = x => JSON.parse(JSON.stringify(x)), localStorage = CDL._env.localStorage;

// values a hand-edited or corrupted store can hold, including keys aimed at prototypes
const HOSTILE = [null, undefined, 0, -1, NaN, Infinity, '', 'x', '{', [], [1, 2], true, { __proto__: { polluted: 1 } },
  JSON.parse('{"__proto__": {"polluted": 1}}'), { constructor: { prototype: { polluted: 1 } } }, Object.create(null)];
const hostile = fc.oneof(fc.constantFrom(...HOSTILE), fc.anything({ maxDepth: 4, withNullPrototype: true, withObjectString: true }));
// progress whose fields are anything at all, under real and hostile game ids
const wildProg = fc.dictionary(fc.constantFrom('sudoku', 'setas', '__proto__', 'constructor', 'Sudoku', 'a', 'x'.repeat(30)),
  fc.oneof(hostile, fc.record({ lv: hostile, ls: hostile, dy: hostile, tu: hostile, xp: hostile, fh: hostile, wd: hostile, ez: hostile, sn: hostile, rp: hostile })));
const clean = () => assert.equal(({}).polluted, undefined, 'Object.prototype was not touched');

// the shape every merged progress has, whatever came in
function wellFormed(p) {
  assert.equal(Object.getPrototypeOf(p), Object.getPrototypeOf(mergeProg({}, {})), 'a plain object');
  for (const [id, P] of Object.entries(p)) {
    assert.match(id, /^[a-z]{2,20}$/);
    assert.ok(!['__proto__', 'constructor', 'prototype'].includes(id));
    for (const v of Object.values(P.lv)) assert.ok([1, 2, 3].includes(v.s) && Number.isFinite(v.t) && v.t >= 0, 'levels: 1 to 3 stars and a time');
    for (const f of ['ls', 'dy', 'ez', 'sn']) for (const v of Object.values(P[f] || {})) assert.equal(v, 1);
    for (const v of Object.values(P.xp || {})) assert.ok(Number.isFinite(v) && v >= 0, 'extra points are never negative');
    for (const v of Object.values(P.fh || {})) assert.ok(Number.isFinite(v) && v >= 1, 'a spent hint always costs');
    for (const f of ['wd', 'rp']) for (const v of Object.values(P[f] || {})) assert.ok(Number.isFinite(v) && v >= 0);
    if ('tu' in P) assert.ok([1, 2].includes(P.tu));
    for (const f of Object.keys(P)) assert.ok(['lv', 'ls', 'dy', 'tu', 'xp', 'fh', 'wd', 'ez', 'sn', 'rp'].includes(f), `known field ${f}`);
  }
  JSON.parse(JSON.stringify(p));
}

describe('tampered progress (mergeProg)', () => {
  test('fuzz: never throws, always comes out well formed, never pollutes prototypes', () => {
    fc.assert(fc.property(fc.oneof(hostile, wildProg), fc.oneof(hostile, wildProg), (a, b) => { wellFormed(mergeProg(a, b)); clean(); }), { numRuns: RUNS });
  });
  test('cleaning is idempotent and keeps valid progress intact', () => {
    fc.assert(fc.property(fc.oneof(hostile, wildProg), a => { const once = mergeProg(a, {}); assert.equal(canon(mergeProg(once, {})), canon(once)); }), { numRuns: RUNS });
    const good = { sudoku: { lv: { '0-0': { s: 3, t: 40 }, 'j-2': { s: 2, t: 90, d: 1, k: 2, h: 1 } }, ls: { regras: 1 }, dy: { '2026-12-01': 1 }, tu: 1, xp: { '0-0': 100 }, fh: { a: 3 }, wd: { 'j-2': 12 }, ez: { 'j-1': 1 }, sn: { '0-4': 1 }, rp: { '0-0': 2 } } };
    assert.deepEqual(J(mergeProg(good, {})), good);
  });
  // equivalence classes of each field: valid values kept, each kind of invalid value dropped or repaired
  test('decision table of field values', () => {
    const one = (P) => J(mergeProg({ sudoku: P }, {})).sudoku;
    assert.deepEqual(one({ lv: { a: { s: 0, t: 1 }, b: { s: 4, t: 1 }, c: { s: 2.5, t: 1 }, d: { s: '3', t: 1 }, e: { s: 3, t: -1 }, f: { s: 3, t: Infinity }, g: null, h: { s: 1, t: 0 } } }).lv, { h: { s: 1, t: 0 } });
    assert.deepEqual(one({ xp: { a: -500, b: '1e9', c: NaN, d: 50, e: 0 } }).xp, { d: 50, e: 0 });
    assert.deepEqual(one({ fh: { a: -100, b: 0, c: 'x', d: 3, e: null } }).fh, { a: 1, b: 1, c: 1, d: 3 }, 'a spent hint is never refunded by editing its cost');
    assert.deepEqual(one({ tu: 3 }).tu, undefined); assert.equal(one({ tu: 2 }).tu, 2);
    assert.deepEqual(one({ rp: { a: 1.5, b: -1, c: 4 } }).rp, { c: 4 });
    assert.deepEqual(one({ ls: { ok: 1, no: 0, also: 'yes' } }).ls, { also: 1, ok: 1 });
  });
  test('hostile keys never reach a prototype', () => {
    const evil = JSON.parse('{"__proto__":{"lv":{"x":{"s":3,"t":1}}},"sudoku":{"lv":{"__proto__":{"s":3,"t":1},"constructor":{"s":3,"t":1}},"xp":{"__proto__":999}}}');
    const m = mergeProg(evil, evil);
    assert.deepEqual(J(Object.keys(m)), ['sudoku']);
    assert.deepEqual(J(Object.keys(m.sudoku.lv)), []); assert.equal(m.sudoku.xp, undefined);
    assert.equal(Object.getPrototypeOf(m.sudoku.lv), Object.getPrototypeOf(mergeProg({}, {})), 'still a plain object'); clean();
  });
  test('earning is the only way up: editing hints spent to negative values does not add hints', () => {
    const spent = P => Object.values(mergeProg({ sudoku: P }, {}).sudoku.fh || {}).reduce((a, v) => a + v, 0);
    fc.assert(fc.property(fc.dictionary(fc.string({ minLength: 1, maxLength: 5 }), fc.oneof(fc.integer({ min: -1e9, max: 1e9 }), fc.double(), fc.string())),
      fh => spent({ fh }) >= Object.keys(fh).filter(k => !['__proto__', 'constructor', 'prototype'].includes(k)).length), { numRuns: RUNS });
  });
});

describe('tampered account document (merge)', () => {
  const side = fc.oneof(hostile, fc.record({ d: fc.oneof(hostile, fc.dictionary(fc.string({ maxLength: 6 }), hostile)), t: fc.oneof(hostile, fc.dictionary(fc.string({ maxLength: 6 }), hostile)) }));
  test('fuzz: never throws, and only strings and times come out', () => {
    fc.assert(fc.property(side, side, (L, R) => {
      const m = merge(L, R, 1e12);
      for (const v of Object.values(m.d)) assert.equal(typeof v, 'string');
      for (const v of Object.values(m.t)) assert.ok(Number.isFinite(v));
      clean();
    }), { numRuns: RUNS });
  });
  test('broken progress JSON in the account does not stop the sync, and local progress survives', () => {
    const local = { d: { p: JSON.stringify({ sudoku: { lv: { '0-0': { s: 3, t: 9 } }, ls: {}, dy: {} } }) }, t: { p: 5 } };
    for (const p of ['{', 'null', '[]', '"x"', '{"sudoku":5}', '{"__proto__":{"a":1}}']) {
      const m = merge(local, { d: { p }, t: { p: 9 } }, 1e12);
      assert.deepEqual(J(JSON.parse(m.d.p)).sudoku.lv['0-0'], { s: 3, t: 9 }, p);
    }
  });
  test('a non-string value in the account cannot replace a local one', () => {
    const m = merge({ d: { last: '"sudoku"' }, t: { last: 1 } }, { d: { last: { evil: 1 } }, t: { last: 9 } }, 1e12);
    assert.equal(m.d.last, '"sudoku"');
  });
});

describe('storage (Store)', () => {
  test('a corrupted value reads as the default instead of crashing', () => {
    for (const raw of ['{', 'undefined', '<html>', '\u0000']) { localStorage.setItem('cdl:zz', raw); assert.equal(Store.get('zz', 'dflt'), 'dflt'); }
    localStorage.removeItem('cdl:zz');
  });
  test('a full storage (quota error) is swallowed: the game goes on', () => {
    const set = localStorage.setItem; localStorage.setItem = () => { throw new Error('QuotaExceededError'); };
    try { assert.doesNotThrow(() => Store.set('zz', { a: 1 })); } finally { localStorage.setItem = set; }
  });
});

describe('ranking helpers', () => {
  // equivalence classes and boundaries of a nickname
  test('nickname: 2 to 20 allowed characters', () => {
    assert.ok(CDL.words && CDL.words.nickBlocked, 'js/filter.js is loaded');
    for (const ok of ['Ab', 'x'.repeat(20), 'Ana Lógica', 'joão_2', 'A.B-C', 'Ñandú', 'Rafa99', 'Viaduto']) assert.equal(nickProblem(ok), '', ok);
    for (const bad of ['', 'A', 'x'.repeat(21), '<script>', 'a"b', "a'b", 'a&b', 'a/b', 'a\nb', '😀😀', ' '.repeat(3) + '‮', 'a\u0000b',
      ' Ana', 'Ana ', 'A  B', 'A..B', '_Ana', 'Ana-', 'a​b', 'ab‮', 'аdmin', 'Анна', '名字', 'Ａｎａ', 'á́́b'])
      assert.notEqual(nickProblem(bad), '', JSON.stringify(bad));
  });
  test('nickname: insults, slurs and staff names are refused, however they are spelled', () => {
    const bad = ['puta', 'PUTA', 'put4', 'p.u.t.a', 'p_u_t_a', 'filhodaputa', 'Caralho', 'c4r4lh0', 'karalho', 'porrrra', 'v1ado',
      'viadinho', 'Hitler88', 'Nazista', 'nigger', 'Arrombado', 'Buceta', 'fdp', 'admin', 'Admin 2', 'Suporte Oficial', 'Moderador'];
    for (const v of bad) assert.notEqual(nickProblem(v), '', v);
    assert.match(nickProblem('admin'), /reservado/);
    assert.match(nickProblem('puta'), /outro apelido/);
    // names that merely contain a bad stem, and neutral words about who someone is, stay allowed
    for (const v of ['Computador', 'Deputado', 'Disputa', 'Temporada', 'Viaduto', 'Babacar', 'Cunha', 'Gay Gamer', 'Lésbica Lógica',
      'Trans Ana', 'Therapist', 'Rafa99', 'Marcos', 'Ana Paula', 'Cássio', 'Pietra'])
      assert.equal(nickProblem(v), '', v);
  });
  test('nickname: the form tidies spacing and Unicode form before checking', () => {
    assert.equal(cleanNick('  Ana \t  Lógica '), 'Ana Lógica');
    assert.equal(cleanNick('João'), 'João'); // decomposed ã becomes one character
    assert.equal(nickProblem(cleanNick('João')), '');
    assert.notEqual(nickProblem('João'), '', 'a decomposed name is not stored as is');
  });
  test('nickname: the list hides names that would not pass now', () => {
    assert.equal(shownNick('Ana'), 'Ana');
    for (const v of ['puta', 'admin', '<b>x</b>', 'аdmin', 42, undefined]) assert.equal(shownNick(v), 'Jogador', String(v));
  });
  test('every nickname the ranking writes into the page goes through U.esc', () => {
    const src = fs.readFileSync(new URL('../../js/ranking.js', import.meta.url), 'utf8');
    const spots = [...src.matchAll(/\$\{([^{}]*nick[^{}]*)\}/gi)].map(m => m[1]);
    assert.ok(spots.length >= 3);
    for (const e of spots) assert.match(e, /U\.esc\(/, e);
  });
  test('nickname: every word the server refuses is also refused by the page', () => {
    const rules = fs.readFileSync(new URL('../../firestore.rules', import.meta.url), 'utf8');
    const words = rules.match(/matches\('\.\*\(([a-z|]+)\)\.\*'\)/)[1].split('|');
    assert.ok(words.length >= 8);
    for (const w of words) assert.notEqual(CDL.words.nickBlocked(w), '', w);
  });
  test('fuzz: an accepted nickname never contains HTML or control characters', () => {
    fc.assert(fc.property(fc.string({ maxLength: 24, unit: 'binary' }), s => nickProblem(s) !== '' || !/[<>&"'`\u0000-\u001f\u007f-\u009f‪-‮]/.test(s)), { numRuns: RUNS * 3 });
  });
  test('the daily score orders by stars, then time, and caps the time', () => {
    assert.equal(dayScore(3, 0), 0); assert.equal(dayScore(3, 99999), 99999); assert.equal(dayScore(3, 100000), 99999);
    assert.equal(dayScore(2, 0), 100000); assert.equal(dayScore(1, 0), 200000);
    fc.assert(fc.property(fc.integer({ min: 1, max: 3 }), fc.integer({ min: 1, max: 3 }), fc.nat(200000), fc.nat(200000), (s1, s2, t1, t2) =>
      s1 > s2 ? dayScore(s1, t1) < dayScore(s2, t2) : s1 < s2 || dayScore(s1, Math.min(t1, t2)) <= dayScore(s1, Math.max(t1, t2))), { numRuns: RUNS });
  });
  test('the week key is the Monday on or before the date, at most 6 days earlier, every day of the year', () => {
    fc.assert(fc.property(fc.date({ min: new Date('2024-01-01'), max: new Date('2030-12-31'), noInvalidDate: true }), d => {
      const k = weekKey(d), m = new Date(k + 'T12:00:00');
      const day = new Date(d); day.setHours(12, 0, 0, 0);
      const gap = Math.round((day - m) / 864e5);
      return m.getDay() === 1 && gap >= 0 && gap <= 6 && /^\d{4}-\d{2}-\d{2}$/.test(k);
    }), { numRuns: RUNS });
    assert.equal(weekKey(new Date('2026-12-07T00:30:00')), '2026-12-07', 'Monday just after midnight');
    assert.equal(weekKey(new Date('2026-12-13T23:59:00')), '2026-12-07', 'Sunday night');
    assert.equal(dayKey(new Date('2026-01-05T08:00:00')), '2026-01-05');
  });
});

describe('shared utilities', () => {
  test('esc neutralises every character that can open HTML or an attribute', () => {
    fc.assert(fc.property(fc.string({ unit: 'binary' }), s => !/[<>"']|&(?!amp;|lt;|gt;|quot;|#39;)/.test(U.esc(s))), { numRuns: RUNS });
    assert.equal(U.esc('<img src=x onerror="a()">\'&'), '&lt;img src=x onerror=&quot;a()&quot;&gt;&#39;&amp;');
    assert.equal(U.esc(null), 'null'); assert.equal(U.esc(5), '5');
  });
  test('rng: same seed, same sequence; values in [0, 1); boundary seeds work', () => {
    for (const s of [0, 1, 2 ** 31 - 1, 2 ** 32 - 1, -1, 2 ** 53]) {
      const a = U.rng(s), b = U.rng(s);
      for (let i = 0; i < 200; i++) { const x = a(); assert.equal(x, b()); assert.ok(x >= 0 && x < 1); }
    }
  });
  test('int stays in range, shuffle is a permutation, pick returns a member', () => {
    fc.assert(fc.property(fc.nat(), fc.integer({ min: 1, max: 1000 }), fc.array(fc.integer(), { maxLength: 40 }), (s, n, arr) => {
      const r = U.rng(s), i = U.int(r, n);
      const sh = U.shuffle(r, arr.slice());
      return Number.isInteger(i) && i >= 0 && i < n && canon([...sh].sort((a, b) => a - b)) === canon([...arr].sort((a, b) => a - b)) && (!arr.length || arr.includes(U.pick(r, arr)));
    }), { numRuns: RUNS });
  });
  test('hashStr is a 32-bit unsigned integer and stable', () => {
    fc.assert(fc.property(fc.string({ unit: 'binary' }), s => { const h = U.hashStr(s); return h === U.hashStr(s) && Number.isInteger(h) && h >= 0 && h < 2 ** 32; }), { numRuns: RUNS });
    assert.equal(U.hashStr(''), 2166136261);
  });
  test('the game registry has no prototype: addresses like #constructor are not games', () => {
    for (const k of ['constructor', '__proto__', 'toString', 'hasOwnProperty']) assert.equal(CDL.games[k], undefined, k);
  });
});
