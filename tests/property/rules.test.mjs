// The rules of play (js/rules.js), tested with several techniques:
// - decision table: every combination of help, mistakes and Mestre+ level against an oracle written from the spec
// - boundary values: each threshold, one below and one above
// - properties (fast-check): ranges and monotonicity for any input
// - metamorphic: changing a number in RULES changes the texts that quote it, and nothing breaks
// - mutation: small edits to the star and ranking formulas (the bugs a slip of the keyboard makes) must all be
//   caught by the decision table, so the table really pins the formulas down
// - consistency between artefacts: the client's limits and firestore.rules agree
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import fc from 'fast-check';
import { loadCDL } from '../helpers/load.mjs';

const CDL = loadCDL(), R = CDL.RULES, T = CDL.ruleText;
const RUNS = Number(process.env.FC_RUNS || 500);
const SRC = fs.readFileSync(new URL('../../js/rules.js', import.meta.url), 'utf8');

// the spec, written independently of the code: 3 stars with no help and at most lim - k mistakes (never below 0);
// 2 stars with at most help2 help and err2 mistakes; 1 star otherwise
const oracle = (as, m, k) => {
  if (as === 0 && m <= Math.max(0, R.stars.lim - k)) return 3;
  if (as <= R.stars.help2 && m <= R.stars.err2) return 2;
  return 1;
};
const TABLE = [];
for (let as = 0; as <= R.stars.help2 + 2; as++) for (let m = 0; m <= R.stars.err2 + 2; m++) for (let k = 0; k <= R.stars.lim + 2; k++) TABLE.push([as, m, k]);

describe('stars (starsFor)', () => {
  test('decision table: every combination of help, mistakes and Mestre+ level matches the spec', () => {
    for (const [as, m, k] of TABLE) assert.equal(CDL.starsFor(as, m, k), oracle(as, m, k), `help ${as}, mistakes ${m}, Mestre+${k}`);
  });
  test('boundary values: each threshold, one below and one above', () => {
    const { lim, help2, err2 } = R.stars;
    assert.equal(CDL.starsFor(0, lim), 3); assert.equal(CDL.starsFor(0, lim + 1), 2);
    assert.equal(CDL.starsFor(1, 0), 2); // any help at all loses the third star
    assert.equal(CDL.starsFor(help2, err2), 2); assert.equal(CDL.starsFor(help2 + 1, 0), 1); assert.equal(CDL.starsFor(0, err2 + 1), 1);
    // Mestre+k: k fewer mistakes for 3 stars, never fewer than none
    assert.equal(CDL.starsFor(0, lim - 1, 1), 3); assert.equal(CDL.starsFor(0, lim, 1), 2);
    assert.equal(CDL.starsFor(0, 0, 99), 3); assert.equal(CDL.starsFor(0, 1, 99), 2);
  });
  test('always 1 to 3 stars, and more help or more mistakes never earn more', () => {
    const n = fc.integer({ min: 0, max: 50 });
    fc.assert(fc.property(n, n, n, n, (as, m, k, d) => {
      const s = CDL.starsFor(as, m, k);
      return s >= 1 && s <= 3 && CDL.starsFor(as + d, m, k) <= s && CDL.starsFor(as, m + d, k) <= s && CDL.starsFor(as, m, k + d) <= s;
    }), { numRuns: RUNS });
  });
});

describe('ranking points (rankPts)', () => {
  test('boundary values: the cap is reached exactly, and never passed', () => {
    const { star, tier, plus, max } = R.rank;
    assert.equal(CDL.rankPts(1, 0), star);
    assert.equal(CDL.rankPts(3, 4), Math.min(max, 3 * star + 4 * tier));
    assert.equal(CDL.rankPts(3, 4, 100), max);
  });
  test('always 1 to the maximum, and more stars, tier or Mestre+ never score less', () => {
    const s = fc.integer({ min: 1, max: 3 }), t = fc.integer({ min: 0, max: 4 }), k = fc.integer({ min: 0, max: 30 });
    fc.assert(fc.property(s, t, k, (s, t, k) => {
      const p = CDL.rankPts(s, t, k);
      return Number.isInteger(p) && p >= 1 && p <= R.rank.max && (s === 3 || CDL.rankPts(s + 1, t, k) >= p) && CDL.rankPts(s, t, k + 1) >= p;
    }), { numRuns: RUNS });
  });
});

describe('mutation testing of the formulas', () => {
  // each mutant is js/rules.js with one small change; the decision table must tell every one apart from the original
  const MUTANTS = [
    ['as === 0', 'as <= 1'], ['as === 0', 'as >= 0'], ['m <= Math.max(0, R.stars.lim - k)', 'm < Math.max(0, R.stars.lim - k)'],
    ['R.stars.lim - k', 'R.stars.lim + k'], ['R.stars.lim - k', 'R.stars.lim'], ['Math.max(0, R.stars.lim - k)', 'R.stars.lim - k + 1'],
    ['as <= R.stars.help2', 'as < R.stars.help2'], ['m <= R.stars.err2', 'm < R.stars.err2'], ['? 2 : 1', '? 2 : 2'],
    ['&& m <= R.stars.err2', '|| m <= R.stars.err2'], ['? 3 :', '? 2 :'],
    ['R.rank.star * s', 'R.rank.star * (s - 1)'], ['R.rank.tier * t', 'R.rank.tier * (t + 1)'], ['Math.min(R.rank.max', 'Math.max(R.rank.max'],
    ['R.rank.plus * k', 'R.rank.plus']
  ];
  const run = src => { const ctx = { CDL: {} }; ctx.window = ctx; vm.createContext(ctx); vm.runInContext(src, ctx); return ctx.CDL; };
  const killed = C => TABLE.some(([as, m, k]) => C.starsFor(as, m, k) !== oracle(as, m, k))
    || [[1, 0, 0], [2, 1, 0], [3, 4, 0], [3, 4, 3], [1, 2, 1], [2, 0, 2]].some(([s, t, k]) => C.rankPts(s, t, k) !== CDL.rankPts(s, t, k));
  test('the original passes the table', () => assert.ok(!killed(run(SRC))));
  for (const [from, to] of MUTANTS) {
    test(`mutant killed: "${from}" → "${to}"`, () => {
      assert.ok(SRC.includes(from), `the mutation point "${from}" is still in js/rules.js`);
      assert.ok(killed(run(SRC.replace(from, to))), 'the tests would not notice this change');
    });
  }
});

describe('texts written from the rules', () => {
  const texts = () => [...T.all().map(([a, b]) => a + ' ' + b), T.stars(), T.stars(3), T.starsShort(), T.practice('Iniciante')].join('\n');
  test('no text shows undefined, NaN or a template left unfilled', () => {
    assert.ok(!/undefined|NaN|\$\{|\[object/.test(texts()));
  });
  test('metamorphic: changing a number in the rules changes the texts that quote it', () => {
    const C = run2(), before = C.ruleText.all().map(x => x[1]).join(' ');
    for (const [path, v] of [['hints.cap', 77], ['journey.gate', 29], ['auto.max', 13], ['auto.first', 11], ['nudge.idle', 45], ['rank.max', 123], ['ring', 5], ['cost.answer', 4]]) {
      const [a, b] = path.split('.'), o = b ? C.RULES[a] : C.RULES, k = b || a, was = o[k];
      o[k] = v; const now = C.ruleText.all().map(x => x[1]).join(' ');
      assert.ok(now.includes(String(v)) && now !== before, `${path} = ${v} shows in the rule book`);
      assert.ok(!/undefined|NaN/.test(now));
      o[k] = was;
    }
    assert.equal(C.ruleText.all().map(x => x[1]).join(' '), before, 'and changing it back restores them');
  });
  test('singular and plural follow the number (1 erro, 2 erros)', () => {
    const C = run2(); C.RULES.stars.lim = 1;
    assert.match(C.ruleText.starsShort(), /até 1 erro\./); C.RULES.stars.lim = 2;
    assert.match(C.ruleText.starsShort(), /até 2 erros\./);
    assert.match(C.ruleText.stars(5), /até 0 erros/);
  });
  // a fresh copy of the rules, which tests may change freely
  function run2() { const ctx = { CDL: {} }; ctx.window = ctx; vm.createContext(ctx); vm.runInContext(SRC, ctx); return ctx.CDL; }
});

describe('the client and the server agree', () => {
  const RULES = fs.readFileSync(new URL('../../firestore.rules', import.meta.url), 'utf8');
  test('the most a game can add to the ranking is the same in js/rules.js and firestore.rules', () => {
    assert.ok(RULES.includes(`request.resource.data.pts <= ${R.rank.max}`), 'first game');
    assert.ok(RULES.includes(`d.pts <= o.pts + ${R.rank.max}`), 'later games');
  });
  test('the weekly game limit is the same', () => assert.ok(RULES.includes(`d.n <= ${R.rank.weekGames}`)));
  test('the highest daily score the client can write is the highest the rules accept', () => {
    vm.runInNewContext(fs.readFileSync(new URL('../../js/ranking.js', import.meta.url), 'utf8'), { CDL, window: {} });
    const { dayScore } = CDL.ranking._test, max = RULES.match(/g\[k\] <= (\d+)/), min = RULES.match(/g\[k\] >= (\d+)/);
    assert.ok(max && min, 'firestore.rules bounds the daily score');
    assert.equal(dayScore(1, 1e9), +max[1], 'worst: 1 star, the longest time counted');
    assert.equal(dayScore(3, 0), +min[1], 'best: 3 stars, no time');
  });
});
