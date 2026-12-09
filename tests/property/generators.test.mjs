// Property-based tests for the puzzle generators: for random seeds, every puzzle must be reproducible and must
// satisfy its game's contract (unique solution, solvable by logic, consistent clues...). Each game's own solver
// is the oracle. Run with: npm run test:property   (FC_RUNS=50 for a deeper run)
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import fc from 'fast-check';
import { loadCDL, canon } from '../helpers/load.mjs';

const CDL = loadCDL(), { games, order, U } = CDL;
const RUNS = Number(process.env.FC_RUNS || 6);
const seed = fc.integer({ min: 1, max: 2 ** 31 - 1 });
const tier = fc.integer({ min: 0, max: 4 });
const gen = (id, t, s) => games[id].generate(t, U.rng(s));

describe('every game', () => {
  for (const id of order) {
    test(`${id}: the same seed always builds the same puzzle`, () => {
      fc.assert(fc.property(tier, seed, (t, s) => canon(gen(id, t, s)) === canon(gen(id, t, s))), { numRuns: RUNS });
    });
  }
});

// game-specific contracts, checked with the game's own solver
const contracts = {
  sudoku: (pz, g) => {
    assert.equal(g._test.brute(pz.grid, 2).count, 1, 'exactly one solution');
    assert.ok(g._test.logic(pz.grid).solved, 'solvable by logic, no guessing');
  },
  shikaku: (pz, g) => {
    assert.ok(g._test.solveLogic(pz).solved, 'solvable by logic');
    assert.equal(pz.clues.reduce((a, c) => a + c.n, 0), pz.w * pz.h, 'areas add up to the grid');
  },
  rainhas: (pz, g) => {
    assert.equal(g._test.count(pz.n, pz.reg).cnt, 1, 'exactly one solution');
    assert.ok(g._test.logic(pz.n, pz.reg).solved, 'solvable by logic');
  },
  sollua: (pz, g) => assert.ok(g._test.logic(pz.n, pz.given, pz.signs, 3), 'solvable by logic'),
  nonograma: (pz, g) => {
    const r = g._test.logic(pz.n, pz.clues);
    assert.ok(r.ok, 'solvable line by line');
    assert.equal(JSON.stringify([...r.g]), JSON.stringify([...pz.sol].map(Number)), 'logic finds the intended picture');
  },
  caminho: (pz, g) => {
    const s = g._test.solve(pz, 2, 5e6);
    assert.ok(!s.aborted && s.count === 1, 'exactly one path');
    assert.equal(s.sol.join(), pz.path.join(), 'the unique path is the intended one');
  },
  detetive: (pz, g) => assert.equal(g._test.solve(pz, pz.clues, 2, 1e7).count, 1, 'exactly one placement'),
  setas: (pz, g) => {
    assert.ok(g._test.layers(pz) < 999, 'every arrow can eventually leave');
    const cells = pz.arrows.flatMap(a => a.cells);
    assert.equal(new Set(cells).size, cells.length, 'arrows never overlap');
    assert.ok(pz.arrows.every(a => a.cells.length >= 2), 'no one-cell arrows');
  },
  minado: (pz, g) => {
    assert.equal(new Set(pz.mines).size, pz.mines.length, 'no repeated mines');
    assert.ok(!pz.mines.includes(pz.start), 'the opening cell is safe');
    assert.ok(g._test.logic(pz, 3).solved, 'solvable from the opening without guessing');
  },
  letras: (pz, g) => {
    const letters = [pz.center, ...pz.outer];
    assert.equal(new Set(letters).size, 7, 'seven different letters');
    assert.ok(pz.words.every(w => w.length >= 4 && w.includes(pz.center) && [...w].every(c => letters.includes(c))), 'every answer uses the centre and only the seven letters');
    assert.ok(pz.words.some(w => letters.every(c => w.includes(c))), 'at least one word uses all seven letters');
    assert.equal(pz.words.join(), g._test.wordsFor(letters, pz.center).join(), 'no common word is missing from the answers');
    assert.ok(g.tiers[pz.t].min <= pz.words.length && pz.words.length <= g.tiers[pz.t].max, 'word count fits the tier');
    assert.ok(pz.words.every(w => !CDL.words.blocked(w)), 'no offensive or sensitive answer');
    assert.ok(g._test.assign(g.tiers[pz.t].goals, pz.words, letters).met, 'the goals can be met with common words');
  },
  kakuro: (pz, g) => {
    const cand = g._test.startCand(pz);
    assert.ok(g._test.propagate(pz, cand) && g._test.solvedBy(pz, cand), 'solvable by logic from the sums and the givens');
    for (const R of pz.runs) {
      assert.equal(cand.length && R.cells.reduce((a, i) => a + Math.log2(cand[i]), 0), R.sum, 'the logic finds digits adding up to every clue');
      assert.equal(new Set(R.cells.map(i => pz.sol[i])).size, R.cells.length, 'no repeated digit in a run');
      assert.ok(R.cells.length >= 2 && R.cells.length <= 9, 'runs of 2 to 9 cells');
    }
  },
  pontes: (pz, g) => {
    const { E, lo, solved } = g._test.solve(pz);
    assert.ok(solved, 'solvable by logic, so the solution is unique');
    assert.equal(JSON.stringify([...lo]), JSON.stringify(pz.sol), 'the logic finds the intended bridges');
    pz.isl.forEach((x, k) => assert.equal(E.reduce((a, e, j) => a + (e.a === k || e.b === k ? pz.sol[j] : 0), 0), x.n, 'each island gets its number of bridges'));
    E.forEach((e, j) => { if (pz.sol[j]) assert.ok(e.cross.every(f => !pz.sol[f]), 'bridges never cross'); });
    const seen = new Set([0]), q = [0];
    while (q.length) { const k = q.pop(); E.forEach((e, j) => { if (!pz.sol[j]) return; const o = e.a === k ? e.b : e.b === k ? e.a : -1; if (o >= 0 && !seen.has(o)) { seen.add(o); q.push(o); } }); }
    assert.equal(seen.size, pz.isl.length, 'every island is reachable');
  },
  naval: (pz, g) => {
    const { n } = pz, N = n * n, st = new Uint8Array(N);
    g._test.engine(pz, st);
    assert.ok(g._test.solved(pz, st), 'solvable by logic from the counts and the revealed cells');
    const ships = [...st.keys()].filter(i => st[i] === 2);
    assert.equal(JSON.stringify(ships), JSON.stringify(pz.sol), 'the logic finds the intended fleet');
    const on = new Set(pz.sol);
    for (let y = 0; y < n; y++) assert.equal([...on].filter(i => (i / n | 0) === y).length, pz.rows[y], 'row counts match');
    for (let x = 0; x < n; x++) assert.equal([...on].filter(i => i % n === x).length, pz.cols[x], 'column counts match');
    for (const i of on) for (const [a, b] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) { const y = (i / n | 0) + a, x = i % n + b; if (y >= 0 && y < n && x >= 0 && x < n) assert.ok(!on.has(y * n + x), 'ships never touch diagonally'); }
    const seen = new Set(), sizes = [];
    for (const i of on) { if (seen.has(i)) continue; let L = 0; const q = [i]; seen.add(i); while (q.length) { const c = q.pop(); L++; for (const d of [-n, n]) if (on.has(c + d) && !seen.has(c + d)) { seen.add(c + d); q.push(c + d); } for (const d of [-1, 1]) if ((c % n) + d >= 0 && (c % n) + d < n && on.has(c + d) && !seen.has(c + d)) { seen.add(c + d); q.push(c + d); } } sizes.push(L); }
    assert.equal(JSON.stringify(sizes.sort()), JSON.stringify([...pz.fleet].sort()), 'the ships are exactly the fleet');
    assert.ok(Object.keys(pz.given).length <= pz.fleet.length, 'few revealed cells');
  },
  barracas: (pz, g) => {
    const { n } = pz, N = n * n, st = new Uint8Array(N), trees = new Set(pz.trees);
    g._test.engine(pz, st);
    assert.ok(g._test.solved(pz, st), 'solvable by logic from the counts alone, so the answer is unique');
    const tents = [...st.keys()].filter(i => st[i] === 2);
    assert.equal(JSON.stringify(tents), JSON.stringify(pz.sol), 'the logic finds the intended tents');
    assert.equal(tents.length, pz.trees.length, 'one tent per tree');
    for (let y = 0; y < n; y++) assert.equal(tents.filter(i => (i / n | 0) === y).length, pz.rows[y], 'row counts match');
    for (let x = 0; x < n; x++) assert.equal(tents.filter(i => i % n === x).length, pz.cols[x], 'column counts match');
    const on = new Set(tents);
    for (const i of tents) { assert.ok(!trees.has(i), 'no tent on a tree'); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const y = (i / n | 0) + a, x = i % n + b; if ((a || b) && y >= 0 && y < n && x >= 0 && x < n) assert.ok(!on.has(y * n + x), 'tents never touch'); } }
    const adj = (t, i) => Math.abs(t - i) === n || (Math.abs(t - i) === 1 && (t / n | 0) === (i / n | 0));
    const match = new Map(), aug = (t, seen) => tents.some(i => { if (!adj(t, i) || seen.has(i)) return false; seen.add(i); if (!match.has(i) || aug(match.get(i), seen)) { match.set(i, t); return true; } return false; });
    assert.ok(pz.trees.every(t => aug(t, new Set())), 'every tree gets its own tent next to it');
  },
  contas: (pz, g) => {
    const { n } = pz, cand = g._test.fullCand(n);
    g._test.propagate(pz, cand);
    assert.ok(g._test.solvedBy(cand), 'solvable by logic from the cages alone, so the answer is unique');
    assert.equal(JSON.stringify(cand.map(m => Math.log2(m))), JSON.stringify(pz.sol), 'the logic finds the intended grid');
    for (let k = 0; k < n; k++) {
      assert.equal(new Set(pz.sol.slice(k * n, k * n + n)).size, n, 'every row has each number once');
      assert.equal(new Set(pz.sol.filter((_, i) => i % n === k)).size, n, 'every column has each number once');
    }
    const cover = pz.cages.flatMap(c => c.cells).sort((a, b) => a - b);
    assert.equal(JSON.stringify(cover), JSON.stringify([...Array(n * n).keys()]), 'the cages cover the grid exactly once');
    for (const c of pz.cages) {
      assert.ok(g._test.fits(c, c.cells.map(i => pz.sol[i])), 'every cage adds up');
      assert.ok(c.cells.length <= 4 && (c.op !== '-' && c.op !== '/' || c.cells.length === 2), 'subtraction and division take two cells');
      const seen = new Set([c.cells[0]]), q = [c.cells[0]];
      while (q.length) { const i = q.pop(); for (const j of c.cells) if (!seen.has(j) && (Math.abs(i - j) === n || (Math.abs(i - j) === 1 && (i / n | 0) === (j / n | 0)))) { seen.add(j); q.push(j); } }
      assert.equal(seen.size, c.cells.length, 'cages are connected');
    }
  },
  luzes: (pz, g) => {
    const { n } = pz;
    assert.equal(JSON.stringify(g._test.solve(n, new Array(n * n).fill(0))), '[]', 'the board size has a unique answer for every pattern');
    assert.equal(JSON.stringify(g._test.solve(n, pz.lights)), JSON.stringify(pz.sol), 'the solver finds exactly the touches the puzzle was built from');
    assert.equal(pz.sol.length, g.tiers[pz.t].k, 'the tier\'s number of touches');
    const st = pz.lights.slice(); pz.sol.forEach(i => g._test.press(n, st, i));
    assert.ok(st.every(v => !v), 'those touches turn every light off');
    assert.ok(pz.lights.some(v => v), 'something is lit to begin with');
  },
  oculta: (pz, g) => {
    assert.ok(g._test.ANS[g.tiers[pz.t].n].includes(pz.w), 'the answer is in the answer list');
    assert.ok(!CDL.words.blocked(pz.w), 'no offensive or sensitive answer');
  },
  criptograma: pz => {
    assert.ok(Object.entries(pz.enc).every(([a, b]) => a !== b), 'no letter maps to itself');
    assert.equal(new Set(Object.values(pz.enc)).size, 26, 'the substitution is a permutation');
  }
};
describe('game contracts', () => {
  for (const [id, check] of Object.entries(contracts)) {
    test(`${id}: every generated puzzle honours its contract`, () => {
      fc.assert(fc.property(tier, seed, (t, s) => { check(gen(id, t, s), games[id]); }), { numRuns: RUNS });
    });
  }
});

// boundary values of the seed: the extremes of the 32-bit range the app's hashes produce, in every tier
const EDGE = [0, 2 ** 32 - 1];
describe('boundary seeds', () => {
  for (const id of order) {
    test(`${id}: every tier builds a valid puzzle from the smallest and largest seeds`, () => {
      for (let t = 0; t < games[id].tiers.length; t++) for (const s of EDGE) {
        const pz = gen(id, t, s);
        assert.ok(pz && typeof pz === 'object', `tier ${t}, seed ${s}`);
        assert.equal(canon(pz), canon(gen(id, t, s)), 'reproducible');
        if (contracts[id]) contracts[id](pz, games[id]);
      }
    });
  }
});

// word games name their answers (js/app.js uses them so a word just played is not drawn again)
describe('answers of word games', () => {
  const ids = order.filter(id => games[id].answer);
  test('the word games declare them', () => assert.deepEqual([...ids].sort(), ['conexoes', 'criptograma', 'cruzadas', 'letras', 'oculta', 'quentefrio']));
  for (const id of ids) test(`${id}: a non-empty list of distinct, non-empty strings, the same for the same seed`, () => {
    fc.assert(fc.property(fc.integer({ min: 0, max: games[id].tiers.length - 1 }), fc.integer({ min: 0, max: 2 ** 31 }), (t, s) => {
      const a = games[id].answer(games[id].generate(t, U.rng(s)));
      return Array.isArray(a) && a.length > 0 && a.every(x => typeof x === 'string' && x) && new Set(a).size === a.length
        && canon(a) === canon(games[id].answer(games[id].generate(t, U.rng(s))));
    }), { numRuns: 15 });
  });
});

// crosswords: words met lately are left out, and a board travels as a short code (challenge links, reopening)
describe('crossword avoid and board codes', () => {
  const g = games.cruzadas, ans = pz => pz.words.map(e => e.ans);
  test('the seed alone still gives the same board (no avoid, nothing changes)', () => {
    assert.equal(canon(g.generate(2, U.rng(7))), canon(g.generate(2, U.rng(7), {})));
  });
  test('words to avoid are left out while the bank has enough others', () => {
    fc.assert(fc.property(fc.integer({ min: 0, max: 4 }), fc.integer({ min: 0, max: 2 ** 31 }), (t, s) => {
      const avoid = new Set([0, 1, 2, 3, 4, 5].flatMap(k => ans(g.generate(t, U.rng(s + k + 1)))));
      return ans(g.generate(t, U.rng(s), { avoid })).every(w => !avoid.has(w));
    }), { numRuns: 20 });
  });
  test('a board survives its code', () => {
    fc.assert(fc.property(fc.integer({ min: 0, max: 4 }), fc.integer({ min: 0, max: 2 ** 31 }), (t, s) => {
      const pz = g.generate(t, U.rng(s)), c = g.code(pz);
      return /^[0-9a-z]+$/.test(c) && canon(g.decode(t, c)) === canon(pz);
    }), { numRuns: 30 });
  });
  test('a forged code is refused', () => {
    const c = g.code(g.generate(1, U.rng(3)));
    for (const bad of ['', 'x', c + 'a', c.slice(0, 5), 'zzzzza'.repeat(3), c.slice(0, 5) + c.slice(0, 5), 'AAAAa'.repeat(3), c.replace(/[ad]$/, 'q'), {}, null,
      // a word moved onto another, with a different letter where they meet
      c.slice(0, 5) + c.slice(0, 2) === c.slice(5, 7) ? 'x' : c.slice(0, 5) + c.slice(5, 7) + c.slice(2, 4) + (c[4] === 'a' ? 'a' : 'd')])
      assert.throws(() => g.decode(1, bad), JSON.stringify(bad));
  });
});
