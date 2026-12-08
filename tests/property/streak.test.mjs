// Daily streak and achievements (js/achievements.js): known cases plus properties over random play histories.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import fc from 'fast-check';
import { loadCDL } from '../helpers/load.mjs';

const CDL = loadCDL(), { streak, achievements, order, games } = CDL;
const RUNS = Number(process.env.FC_RUNS || 300);
const TODAY = '2026-12-07'; // a Monday
const day = n => CDL.dayKey(new Date(2026, 11, 7 - n, 12)); // n days before TODAY
const prog = (days, id = 'sudoku') => ({ [id]: { lv: {}, ls: {}, dy: Object.fromEntries(days.map(d => [d, 1])) } });

describe('daily streak: known cases', () => {
  test('counts consecutive days and does not break before today is over', () => {
    assert.deepEqual({ ...streak(prog([day(1), day(2)]), TODAY) }, { current: 2, best: 2, doneToday: false, freezes: 0 });
    assert.equal(streak(prog([day(0), day(1), day(2)]), TODAY).current, 3);
  });
  test('one missed day per week is forgiven', () => {
    const k = streak(prog([day(0), day(1), day(3)]), TODAY); // missed day(2), in last week
    assert.equal(k.current, 3); assert.equal(k.freezes, 1);
  });
  test('two missed days in a row break it', () => {
    assert.equal(streak(prog([day(3), day(4)]), TODAY).current, 0);
  });
  test('a second miss in the same week breaks it', () => {
    // day(3) Fri and day(5) Wed are both missing, same week (Mon Nov 30 to Sun Dec 6)
    assert.equal(streak(prog([day(1), day(2), day(4), day(6)]), TODAY).current, 3);
  });
  test('any game counts, and the record survives a broken streak', () => {
    const P = { ...prog([day(0)], 'sudoku'), ...prog([day(10), day(11), day(12), day(13)], 'oculta') };
    const k = streak(P, TODAY);
    assert.equal(k.current, 1); assert.equal(k.best, 4);
  });
});

describe('daily streak: properties', () => {
  const history = fc.uniqueArray(fc.integer({ min: 0, max: 60 }), { maxLength: 40 });
  test('never longer than the number of days played; the record is at least the current streak', () => {
    fc.assert(fc.property(history, h => {
      const k = streak(prog(h.map(day)), TODAY);
      return k.current <= h.length && k.best >= k.current && k.best <= h.length;
    }), { numRuns: RUNS });
  });
  test('playing today never lowers the streak, and adds one when it was not done yet', () => {
    fc.assert(fc.property(history, h => {
      const before = streak(prog(h.map(day)), TODAY), after = streak(prog([...new Set([...h, 0])].map(day)), TODAY);
      return after.doneToday && (before.doneToday ? after.current === before.current : after.current >= before.current + 1);
    }), { numRuns: RUNS });
  });
  test('splitting the same days across games changes nothing', () => {
    fc.assert(fc.property(history, fc.array(fc.constantFrom(...order), { minLength: 61, maxLength: 61 }), (h, who) => {
      const split = {}; for (const n of h) { const id = who[n]; (split[id] ||= { lv: {}, ls: {}, dy: {} }).dy[day(n)] = 1; }
      return JSON.stringify(streak(split, TODAY)) === JSON.stringify(streak(prog(h.map(day)), TODAY));
    }), { numRuns: RUNS });
  });
});

describe('achievements', () => {
  test('nothing is unlocked on a fresh start', () => {
    assert.ok(achievements({}, order, games, TODAY).every(a => !a.done && a.cur === 0));
  });
  test('progress is monotonic: solving more never takes an achievement away', () => {
    const level = fc.record({ id: fc.constantFrom(...order), t: fc.integer({ min: 0, max: 4 }), l: fc.integer({ min: 0, max: 11 }), s: fc.integer({ min: 1, max: 3 }), time: fc.integer({ min: 20, max: 900 }) });
    fc.assert(fc.property(fc.array(level, { maxLength: 80 }), fc.array(level, { maxLength: 20 }), (a, b) => {
      const build = L => { const P = {}; for (const x of L) (P[x.id] ||= { lv: {}, ls: {}, dy: {} }).lv[`${x.t}-${x.l}`] = { s: x.s, t: x.time }; return P; };
      const P1 = build(a), P2 = CDL.cloudMerge.mergeProg(P1, build(b)); // the merge keeps the best of both
      const A1 = achievements(P1, order, games, TODAY), A2 = achievements(P2, order, games, TODAY);
      return A1.every((x, k) => !x.done || A2[k].done);
    }), { numRuns: 100 });
  });
  test('the marathon needs every game on the same day', () => {
    const P = Object.fromEntries(order.map(id => [id, { lv: {}, ls: {}, dy: { [TODAY]: 1 } }]));
    assert.ok(achievements(P, order, games, TODAY).find(a => a.id === 'maratona').done);
    delete P[order[0]];
    assert.ok(!achievements(P, order, games, TODAY).find(a => a.id === 'maratona').done);
  });
});
