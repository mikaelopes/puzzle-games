// Property-based tests for the account merge (js/cloud.js). fast-check generates thousands of random progress
// states and shrinks any failure to the smallest counterexample.
// Run with: npm run test:property
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import fc from 'fast-check';
import { loadCDL, canon } from '../helpers/load.mjs';

const { merge, mergeProg, limits } = loadCDL().cloudMerge;
const RUNS = Number(process.env.FC_RUNS || 500);

// ---------- arbitraries ----------
const GAMES = ['sudoku', 'setas', 'oculta', 'rainhas'];
const levelKey = fc.tuple(fc.integer({ min: 0, max: 4 }), fc.integer({ min: 0, max: 11 })).map(([t, l]) => `${t}-${l}`);
const result = fc.record({ s: fc.integer({ min: 1, max: 3 }), t: fc.integer({ min: 1, max: 3600 }) });
const gameProg = fc.record({
  lv: fc.dictionary(levelKey, result, { maxKeys: 12 }),
  ls: fc.dictionary(fc.constantFrom('regras', 'tecnica', 'mestre'), fc.constant(1)),
  dy: fc.dictionary(fc.constantFrom('2026-12-01', '2026-12-02', '2026-12-03'), fc.constant(1)),
  tu: fc.option(fc.constantFrom(1, 2), { nil: undefined }), // first-time tutorial: 1 done, 2 skipped
  xp: fc.dictionary(fc.constantFrom('0-0', '0-1', 'd-2026-12-01', 'f-123'), fc.integer({ min: 1, max: 90 }), { maxKeys: 3 }), // extra points per puzzle
  fh: fc.dictionary(fc.constantFrom('a1', 'b2', 'c3'), fc.constant(1), { maxKeys: 2 }) // free hints spent
}).map(({ tu, xp, fh, ...g }) => ({ ...g, ...(tu ? { tu } : {}), ...(Object.keys(xp).length ? { xp } : {}), ...(Object.keys(fh).length ? { fh } : {}) }));
const prog = fc.dictionary(fc.constantFrom(...GAMES), gameProg, { maxKeys: 4 });
// a device snapshot: progress plus a few other keys (games in progress, preferences) with change times
const NOW = 1_800_000_000_000;
const otherKey = fc.constantFrom('s:sudoku:0-0', 's:setas:v2:1-3', 's:oculta:d-2026-12-01', 'last', 'ar:grid');
const snapshot = fc.record({
  p: fc.option(prog, { nil: undefined }), pt: fc.integer({ min: 1, max: 1000 }),
  other: fc.dictionary(otherKey, fc.record({ v: fc.option(fc.string({ maxLength: 8 }), { nil: undefined }), at: fc.integer({ min: 1, max: 1000 }) }))
}).map(({ p, pt, other }) => {
  const d = {}, t = {};
  if (p) { d.p = JSON.stringify(p); t.p = NOW - pt; }
  for (const [k, { v, at }] of Object.entries(other)) { t[k] = NOW - at; if (v !== undefined) d[k] = JSON.stringify(v); } // v undefined = deleted
  return { d, t };
});
const norm = p => JSON.parse(canon(mergeProg(p, {}))); // fills in empty lv/ls/dy so shapes compare
const P = s => (s.d.p ? JSON.parse(s.d.p) : {});

describe('progress merge (mergeProg)', () => {
  test('is commutative: the order devices sync in does not matter', () => {
    fc.assert(fc.property(prog, prog, (a, b) => canon(mergeProg(a, b)) === canon(mergeProg(b, a))), { numRuns: RUNS });
  });
  test('is associative: three devices converge however they pair up', () => {
    fc.assert(fc.property(prog, prog, prog, (a, b, c) => canon(mergeProg(mergeProg(a, b), c)) === canon(mergeProg(a, mergeProg(b, c)))), { numRuns: RUNS });
  });
  test('is idempotent: syncing the same data twice changes nothing', () => {
    fc.assert(fc.property(prog, a => canon(mergeProg(a, a)) === canon(norm(a))), { numRuns: RUNS });
  });
  test('never loses progress: every level, star, lesson and daily challenge survives', () => {
    fc.assert(fc.property(prog, prog, (a, b) => {
      const m = mergeProg(a, b);
      for (const src of [a, b]) for (const [g, x] of Object.entries(src)) {
        for (const [k, r] of Object.entries(x.lv)) { assert.ok(m[g].lv[k], `${g} ${k} lost`); assert.ok(m[g].lv[k].s >= r.s, `${g} ${k} lost stars`); }
        for (const k of Object.keys(x.ls)) assert.ok(m[g].ls[k]);
        for (const k of Object.keys(x.dy)) assert.ok(m[g].dy[k]);
      }
    }), { numRuns: RUNS });
  });
  test('keeps the best result: most stars, then the fastest time among those', () => {
    fc.assert(fc.property(prog, prog, (a, b) => {
      const m = mergeProg(a, b);
      for (const [g, x] of Object.entries(m)) for (const [k, r] of Object.entries(x.lv)) {
        const cands = [a[g]?.lv[k], b[g]?.lv[k]].filter(Boolean);
        const best = Math.max(...cands.map(c => c.s));
        assert.equal(r.s, best);
        assert.equal(r.t, Math.min(...cands.filter(c => c.s === best).map(c => c.t)));
      }
    }), { numRuns: RUNS });
  });
});

describe('document merge (merge)', () => {
  test('the newest change wins for every non-progress key, deletions included', () => {
    fc.assert(fc.property(snapshot, snapshot, (L, R) => {
      const m = merge(L, R, NOW);
      for (const k of new Set([...Object.keys(L.t), ...Object.keys(R.t)])) {
        if (k === 'p') continue;
        const lt = L.t[k] || 0, rt = R.t[k] || 0;
        if (lt !== rt) assert.equal(m.d[k], (rt > lt ? R : L).d[k], `key ${k}`);
        else assert.equal(canon(merge(L, R, NOW).d[k]), canon(merge(R, L, NOW).d[k]), `tie on ${k} must not depend on side`);
      }
    }), { numRuns: RUNS });
  });
  test('progress inside the document is merged, never overwritten', () => {
    fc.assert(fc.property(snapshot, snapshot, (L, R) => {
      const m = merge(L, R, NOW);
      if (!L.d.p && !R.d.p) return !m.d.p;
      return canon(JSON.parse(m.d.p)) === canon(mergeProg(P(L), P(R)));
    }), { numRuns: RUNS });
  });
  test('is idempotent: merging a result with itself is a no-op', () => {
    fc.assert(fc.property(snapshot, snapshot, (L, R) => {
      const m = merge(L, R, NOW);
      return canon(merge(m, m, NOW)) === canon(m) && canon(merge(m, null, NOW)) === canon(m);
    }), { numRuns: RUNS });
  });
  test('two devices and the server converge after a round of syncs, in any order', () => {
    // model of cloud.js: a sync reads the server, merges with the device, writes both
    const sync = (dev, srv) => { const m = merge(dev.v, srv.v, NOW); dev.v = m; srv.v = m; };
    fc.assert(fc.property(snapshot, snapshot, snapshot, fc.array(fc.constantFrom('A', 'B'), { minLength: 1, maxLength: 6 }), (a, b, s, order) => {
      const A = { v: a }, B = { v: b }, S = { v: s };
      for (const x of order) sync(x === 'A' ? A : B, S);
      sync(A, S); sync(B, S); sync(A, S); // everyone catches up
      return canon(A.v.d) === canon(B.v.d) && canon(B.v.d) === canon(S.v.d);
    }), { numRuns: RUNS });
  });
  test('always fits the Firestore limits enforced by firestore.rules', () => {
    const big = fc.integer({ min: 0, max: 3000 }).map(n => {
      const d = { p: '{}' }, t = { p: NOW };
      for (let i = 0; i < n; i++) { d['s:g:' + i] = '"' + 'x'.repeat(i % 7 === 0 ? 2000 : 20) + '"'; t['s:g:' + i] = NOW - i; }
      for (let i = 0; i < n; i++) t['s:old:' + i] = NOW - i; // deletion records
      return { d, t };
    });
    fc.assert(fc.property(big, big, (L, R) => {
      const m = merge(L, R, NOW);
      assert.ok(Object.keys(m.d).length <= 2000, 'd.size() <= 2000');
      assert.ok(Object.keys(m.t).length <= 4000, 't.size() <= 4000');
      assert.ok(JSON.stringify(m.d).length <= limits.bytes, 'bytes');
      assert.ok(m.d.p, 'progress is never dropped');
    }), { numRuns: 30 });
  });
});
