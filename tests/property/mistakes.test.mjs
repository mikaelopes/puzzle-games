// CDL.wordMistakes: in games typed word by word, a wrong letter counts only once its word is complete and has
// settled (stayed so for RULES.mistakes.word seconds, or another word was completed after it).
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import fc from 'fast-check';
import { loadCDL } from '../helpers/load.mjs';

const CDL = loadCDL(), env = CDL._env, WAIT = CDL.RULES.mistakes.word * 1000;
// a fake clock and timer inside the VM
let now = 1e9, timers = [];
env.Date = { now: () => now };
env.setTimeout = (fn, ms) => { timers.push({ fn, at: now + ms }); return timers.length; };
env.clearTimeout = () => {};
const tick = ms => { now += ms; };

// two crossing words: A = cells 0,1,2 and B = cells 2,3,4; the solution is ABCDE
const SOL = 'ABCDE';
function game(start = '') {
  const ent = [...start.padEnd(5, ' ')].map(c => (c === ' ' ? '' : c));
  let due = 0;
  const mk = CDL.wordMistakes([[0, 1, 2], [2, 3, 4]], () => due++);
  const count = () => mk.count(i => ent[i], i => ent[i] === SOL[i]);
  return { ent, mk, count, get due() { return due; } };
}

describe('word mistakes', () => {
  test('letters in a word still being typed never count', () => {
    const g = game(); g.count();
    g.ent[0] = 'X'; g.ent[1] = 'Y'; tick(60000);
    assert.equal(g.count(), 0);
  });
  test('a word completed wrong and fixed within the wait costs nothing', () => {
    const g = game(); g.count();
    Object.assign(g.ent, ['B', 'A', 'C']); // right letters, wrong order
    assert.equal(g.count(), 0);
    tick(WAIT - 500); Object.assign(g.ent, ['A', 'B', 'C']);
    assert.equal(g.count(), 0);
    tick(WAIT * 3); assert.equal(g.count(), 0);
  });
  test('a complete wrong word counts once the wait is over, and the app is told when', () => {
    const g = game(); g.count();
    Object.assign(g.ent, ['A', 'X', 'C']);
    assert.equal(g.count(), 0);
    assert.ok(timers.length && timers.at(-1).at - now >= WAIT, 'a recount is scheduled for the end of the wait');
    tick(WAIT); assert.equal(g.count(), 1);
  });
  test('completing another word settles the earlier one at once', () => {
    const g = game(); g.count();
    Object.assign(g.ent, ['A', 'X', 'C']); g.count();
    tick(500); g.ent[3] = 'D'; g.ent[4] = 'E';
    assert.equal(g.count(), 1, 'word A counts: B was completed after it');
  });
  test('changing a complete word restarts its wait', () => {
    const g = game(); g.count();
    Object.assign(g.ent, ['A', 'X', 'C']); g.count();
    tick(WAIT - 100); g.ent[1] = 'Y'; assert.equal(g.count(), 0);
    tick(WAIT - 100); assert.equal(g.count(), 0);
    tick(200); assert.equal(g.count(), 1);
  });
  test('words already complete when the game opens count as settled (no new mistakes on reload)', () => {
    const g = game('AXC');
    assert.equal(g.count(), 1);
  });
  test('restart forgets everything', () => {
    const g = game('AXC'); g.count();
    g.ent.fill(''); g.mk.reset();
    Object.assign(g.ent, ['A', 'X', 'C']); assert.equal(g.count(), 0);
  });
  test('property: never more than the wrong letters on the board, and never a letter of an incomplete word', () => {
    fc.assert(fc.property(fc.array(fc.tuple(fc.integer({ min: 0, max: 4 }), fc.constantFrom('', 'A', 'B', 'C', 'D', 'E', 'X'), fc.integer({ min: 0, max: 2 * WAIT })), { maxLength: 30 }), moves => {
      const g = game(); g.count();
      for (const [i, L, dt] of moves) {
        g.ent[i] = L; tick(dt);
        const c = g.count();
        const words = [[0, 1, 2], [2, 3, 4]].filter(w => w.every(k => g.ent[k]));
        const wrongInFull = new Set(words.flat().filter(k => g.ent[k] !== SOL[k])).size;
        if (c > wrongInFull) return false;
      }
      return true;
    }));
  });
});
