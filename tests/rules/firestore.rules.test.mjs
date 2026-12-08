// Security tests for firestore.rules, run against the real Firestore emulator.
// Run with: npm run test:rules   (starts the emulator, runs this file, stops it)
import { readFileSync } from 'node:fs';
import { test, before, after, beforeEach, describe } from 'node:test';
import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, updateDoc, deleteDoc, serverTimestamp, collection, getDocs, Timestamp } from 'firebase/firestore';

let env;
before(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-puzzle-games',
    firestore: { rules: readFileSync(new URL('../../firestore.rules', import.meta.url), 'utf8') }
  });
});
after(() => env.cleanup());
beforeEach(() => env.clearFirestore());

const ana = () => env.authenticatedContext('ana').firestore();
const bia = () => env.authenticatedContext('bia').firestore();
const anon = () => env.unauthenticatedContext().firestore();
// a document exactly as js/cloud.js writes it
const valid = () => ({ d: { p: '{"sudoku":{"lv":{},"ls":{},"dy":{}}}' }, t: { p: 1 }, at: serverTimestamp() });
const seed = (uid, data = { d: {}, t: {}, at: Timestamp.now() }) =>
  env.withSecurityRulesDisabled(ctx => setDoc(doc(ctx.firestore(), 'progress', uid), data));

describe('ownership', () => {
  test('a player can create and read their own progress', async () => {
    await assertSucceeds(setDoc(doc(ana(), 'progress/ana'), valid()));
    await assertSucceeds(getDoc(doc(ana(), 'progress/ana')));
  });
  test('a player cannot read another player\'s progress', async () => {
    await seed('bia');
    await assertFails(getDoc(doc(ana(), 'progress/bia')));
  });
  test('a player cannot write another player\'s progress', async () => {
    await assertFails(setDoc(doc(ana(), 'progress/bia'), valid()));
    await seed('bia');
    await assertFails(updateDoc(doc(ana(), 'progress/bia'), { d: {} }));
    await assertFails(deleteDoc(doc(ana(), 'progress/bia')));
  });
  test('signed-out visitors can neither read nor write', async () => {
    await seed('ana');
    await assertFails(getDoc(doc(anon(), 'progress/ana')));
    await assertFails(setDoc(doc(anon(), 'progress/ana'), valid()));
  });
  test('nobody can list the collection, not even signed in', async () => {
    await seed('ana'); await seed('bia');
    await assertFails(getDocs(collection(ana(), 'progress')));
  });
  test('a player can delete their own progress', async () => {
    await seed('ana');
    await assertSucceeds(deleteDoc(doc(ana(), 'progress/ana')));
  });
});

describe('document shape', () => {
  test('extra top-level fields are rejected', async () => {
    await assertFails(setDoc(doc(ana(), 'progress/ana'), { ...valid(), isAdmin: true }));
  });
  test('d and t must be maps', async () => {
    await assertFails(setDoc(doc(ana(), 'progress/ana'), { ...valid(), d: 'not a map' }));
    await assertFails(setDoc(doc(ana(), 'progress/ana'), { ...valid(), t: [1, 2] }));
  });
  test('at must be the server time, not a client-chosen date', async () => {
    await assertFails(setDoc(doc(ana(), 'progress/ana'), { ...valid(), at: Timestamp.fromDate(new Date('2000-01-01')) }));
  });
  test('missing fields are rejected', async () => {
    const { d, t } = valid();
    await assertFails(setDoc(doc(ana(), 'progress/ana'), { d, t }));
  });
  test('a document with too many keys is rejected', async () => {
    const d = {}; for (let i = 0; i < 2001; i++) d['s:' + i] = '{}';
    await assertFails(setDoc(doc(ana(), 'progress/ana'), { ...valid(), d }));
  });
});

describe('other collections', () => {
  test('everything outside progress/{uid} is closed', async () => {
    await assertFails(setDoc(doc(ana(), 'scores/ana'), { best: 1 }));
    await assertFails(getDoc(doc(ana(), 'progresso/ana')));
  });
});

describe('ranking', () => {
  // the current week (its Monday) and day, as the client computes them; the rules take writes only there
  const iso = d => d.toISOString().slice(0, 10), DAY = 864e5, now = new Date();
  const monday = d => { const x = new Date(d); x.setUTCHours(12, 0, 0, 0); x.setUTCDate(x.getUTCDate() - (x.getUTCDay() + 6) % 7); return iso(x); };
  const WK = monday(now), TD = iso(now);
  const W = `rk/${WK}/p/`, D = `rd/${TD}/p/`;
  // `last`: the game this write adds; by default the last key of g, as the client writes it
  const lastOf = o => Object.keys(o.g || {}).at(-1) || 'sudoku';
  const week = (o = {}) => ({ nick: 'Ana', pts: 30, n: 1, g: { sudoku: 30 }, last: lastOf(o), at: serverTimestamp(), ...o });
  const day = (o = {}) => ({ nick: 'Ana', g: { sudoku: 95 }, last: lastOf(o), at: serverTimestamp(), ...o });
  const old = Timestamp.fromDate(new Date(Date.now() - 60000));
  const seedAt = (path, data) => env.withSecurityRulesDisabled(ctx => setDoc(doc(ctx.firestore(), path), data));
  const cai = () => env.authenticatedContext('cai').firestore();
  test('anyone can read the ranking, even signed out', async () => {
    await seedAt(W + 'ana', { nick: 'Ana', pts: 30, n: 1, g: {}, at: old });
    await assertSucceeds(getDocs(collection(anon(), `rk/${WK}/p`)));
    await assertSucceeds(getDoc(doc(anon(), D + 'ana')));
  });
  // boundary values of the first game: 1 and 100 points pass, 0 and 101 do not
  test('a player joins with one game worth 1 to 100 points', async () => {
    await assertSucceeds(setDoc(doc(ana(), W + 'ana'), week({ pts: 100, g: { sudoku: 100 } })));
    await assertSucceeds(setDoc(doc(cai(), W + 'cai'), week({ nick: 'Cai', pts: 1, g: { sudoku: 1 } })));
    await assertFails(setDoc(doc(bia(), W + 'bia'), week({ pts: 101, g: { sudoku: 101 } })));
    await assertFails(setDoc(doc(bia(), W + 'bia'), week({ pts: 0, g: { sudoku: 0 } })));
    await assertFails(setDoc(doc(bia(), W + 'bia'), week({ g: { sudoku: 30, kakuro: 1 } })));
    await assertFails(setDoc(doc(bia(), W + 'bia'), week({ n: 5 })));
    await assertFails(setDoc(doc(bia(), W + 'bia'), week({ n: 0 })));
  });
  test('tampering: the game score must equal the points, and be a game id', async () => {
    await assertFails(setDoc(doc(bia(), W + 'bia'), week({ pts: 30, g: { sudoku: 99999 } })));
    await assertFails(setDoc(doc(bia(), W + 'bia'), week({ pts: 30, g: { sudoku: '30' } })));
    await assertFails(setDoc(doc(bia(), W + 'bia'), week({ pts: 30.5, g: { sudoku: 30.5 } })));
    await assertFails(setDoc(doc(bia(), W + 'bia'), week({ pts: 30, g: { '<img src=x>': 30 } })));
    await assertFails(setDoc(doc(bia(), W + 'bia'), week({ pts: 30, g: { Sudoku: 30 } })));
    await assertFails(setDoc(doc(bia(), W + 'bia'), week({ nick: 7 })));
  });
  test('nobody writes another player\'s entry, and signed-out visitors write nothing', async () => {
    await assertFails(setDoc(doc(ana(), W + 'bia'), week()));
    await assertFails(setDoc(doc(anon(), W + 'ana'), week()));
    await seedAt(W + 'bia', { nick: 'Bia', pts: 30, n: 1, g: { sudoku: 30 }, at: old });
    await assertFails(updateDoc(doc(ana(), W + 'bia'), { nick: 'Hacker', at: serverTimestamp() }));
    await assertFails(deleteDoc(doc(ana(), W + 'bia')));
  });
  test('each game adds one to n and at most 100 points, one game at a time, not faster than every 10 seconds', async () => {
    await seedAt(W + 'ana', { nick: 'Ana', pts: 30, n: 1, g: { sudoku: 30 }, at: old });
    await assertFails(setDoc(doc(ana(), W + 'ana'), week({ pts: 200, n: 2, g: { sudoku: 200 } })));
    await assertFails(setDoc(doc(ana(), W + 'ana'), week({ pts: 70, n: 2, g: { sudoku: 50, kakuro: 20 } })));
    await assertFails(setDoc(doc(ana(), W + 'ana'), week({ pts: 60, n: 3, g: { sudoku: 60 } })));
    await assertFails(setDoc(doc(ana(), W + 'ana'), week({ pts: 10, n: 2, g: { sudoku: 10 } })));
    await assertFails(setDoc(doc(ana(), W + 'ana'), week({ pts: 30, n: 2 }))); // a game worth nothing
    await assertSucceeds(setDoc(doc(ana(), W + 'ana'), week({ pts: 70, n: 2, g: { sudoku: 70 } })));
    await assertFails(setDoc(doc(ana(), W + 'ana'), week({ pts: 100, n: 3, g: { sudoku: 100 } }))); // too soon after the last one
  });
  test('tampering: the points of a game go to that game only, and no game\'s score is lowered or removed', async () => {
    await seedAt(W + 'ana', { nick: 'Ana', pts: 50, n: 2, g: { sudoku: 30, kakuro: 20 }, at: old });
    await assertFails(setDoc(doc(ana(), W + 'ana'), week({ pts: 80, n: 3, g: { sudoku: 90, kakuro: 20 } }))); // +60 on the game, +30 total
    await assertFails(setDoc(doc(ana(), W + 'ana'), week({ pts: 80, n: 3, g: { sudoku: 30, kakuro: 20, minado: 99 } })));
    await assertFails(setDoc(doc(ana(), W + 'ana'), week({ pts: 80, n: 3, g: { sudoku: 60 } }))); // kakuro removed
    await assertSucceeds(setDoc(doc(ana(), W + 'ana'), week({ pts: 80, n: 3, g: { sudoku: 30, kakuro: 20, minado: 30 } })));
  });
  test('at most 300 games a week', async () => {
    await seedAt(W + 'ana', { nick: 'Ana', pts: 9000, n: 299, g: { sudoku: 9000 }, at: old });
    await assertSucceeds(setDoc(doc(ana(), W + 'ana'), week({ pts: 9030, n: 300, g: { sudoku: 9030 } })));
    await seedAt(W + 'bia', { nick: 'Bia', pts: 9000, n: 300, g: { sudoku: 9000 }, at: old });
    await assertFails(setDoc(doc(bia(), W + 'bia'), week({ nick: 'Bia', pts: 9030, n: 301, g: { sudoku: 9030 } })));
  });
  test('tampering: only the current week takes games, and the key must be its Monday', async () => {
    const next = monday(new Date(Date.now() + 7 * DAY)), last = monday(new Date(Date.now() - 7 * DAY));
    await assertFails(setDoc(doc(ana(), `rk/${next}/p/ana`), week()));
    await assertFails(setDoc(doc(ana(), `rk/${last}/p/ana`), week()));
    await assertFails(setDoc(doc(ana(), `rk/${iso(new Date(Date.parse(WK) + DAY))}/p/ana`), week())); // a Tuesday
    await assertFails(setDoc(doc(ana(), 'rk/2026-13-45/p/ana'), week()));
    await seedAt(`rk/${last}/p/bia`, { nick: 'Bia', pts: 30, n: 1, g: { sudoku: 30 }, at: old });
    await assertFails(setDoc(doc(bia(), `rk/${last}/p/bia`), week({ nick: 'Bia', pts: 70, n: 2, g: { sudoku: 70 } })));
    // a past entry may still be renamed (the player changed nickname)
    await assertSucceeds(updateDoc(doc(bia(), `rk/${last}/p/bia`), { nick: 'Bia B', at: serverTimestamp() }));
  });
  test('the nickname can change on its own, within 2 to 20 characters', async () => {
    await seedAt(W + 'ana', { nick: 'Ana', pts: 30, n: 1, g: { sudoku: 30 }, at: Timestamp.now() });
    // as js/ranking.js renames: only the nickname and the time
    const rename = nick => updateDoc(doc(ana(), W + 'ana'), { nick, at: serverTimestamp() });
    await assertSucceeds(rename('Ana Lógica'));
    await assertSucceeds(rename('x'.repeat(20)));
    await assertSucceeds(rename('xy'));
    await assertFails(rename('A'));
    await assertFails(rename(42));
    await assertFails(setDoc(doc(bia(), W + 'bia'), week({ nick: 'x'.repeat(21) })));
    // a rename cannot carry points with it
    await assertFails(setDoc(doc(ana(), W + 'ana'), week({ nick: 'Ana', pts: 31, g: { sudoku: 31 } })));
  });
  test('the nickname must be Latin letters and digits, and not an insult or a staff name', async () => {
    await seedAt(W + 'ana', { nick: 'Ana', pts: 30, n: 1, g: { sudoku: 30 }, at: Timestamp.now() });
    const rename = nick => updateDoc(doc(ana(), W + 'ana'), { nick, at: serverTimestamp() });
    for (const ok of ['Ñandú', 'joão_2', 'A.B-C', 'Viaduto', 'Computador', 'Ana Lógica'])
      await assertSucceeds(rename(ok));
    const bad = [
      '<b>x</b>', 'a"b', "a'b", 'x\u0000y', 'ab‮', 'a​b', 'Ana\n', ' Ana', 'Ana ', 'A  B', 'A..B', '_Ana', 'Ana-',
      'аdmin', 'Анна', 'ab😀', '名字', // Cyrillic lookalike, Cyrillic, emoji, Han
      'Admin', 'ADMIN 1', 'Moderador', 'Caralho', 'c.a.r.a.l.h.o', 'Buceta', 'Hitler88', 'Nazista', 'viado'
    ];
    for (const nick of bad) {
      await assertFails(rename(nick));
      await assertFails(setDoc(doc(bia(), W + 'bia'), week({ nick })));
      await assertFails(setDoc(doc(bia(), D + 'bia'), day({ nick })));
    }
  });
  test('extra fields and a client-chosen time are rejected', async () => {
    await assertFails(setDoc(doc(ana(), W + 'ana'), { ...week(), admin: true }));
    await assertFails(setDoc(doc(ana(), W + 'ana'), week({ at: old })));
    await assertFails(setDoc(doc(ana(), 'rk/semana/p/ana'), week()));
    await assertFails(setDoc(doc(ana(), D + 'ana'), { ...day(), pts: 1 }));
  });
  test('daily challenge: one game at a time, own entry only, and leaving deletes it', async () => {
    await assertSucceeds(setDoc(doc(ana(), D + 'ana'), day()));
    await assertFails(setDoc(doc(bia(), D + 'bia'), day({ nick: 'Bia', g: { sudoku: 1, kakuro: 1 } })));
    await assertFails(setDoc(doc(bia(), D + 'ana'), day({ nick: 'Bia', g: { sudoku: 1 } })));
    await assertFails(deleteDoc(doc(bia(), D + 'ana')));
    // only the first try of each game counts: a score already there never changes
    await seedAt(D + 'cai', { nick: 'Cai', g: { sudoku: 200 }, at: old });
    await assertFails(setDoc(doc(cai(), D + 'cai'), day({ nick: 'Cai', g: { sudoku: 50 } })));
    await assertFails(setDoc(doc(cai(), D + 'cai'), day({ nick: 'Cai', g: {} })));
    await assertSucceeds(setDoc(doc(cai(), D + 'cai'), day({ nick: 'Cai', g: { sudoku: 200, kakuro: 80 } })));
    await assertSucceeds(deleteDoc(doc(ana(), D + 'ana')));
  });
  // boundary values of a daily score: 0 (3 stars, no time) to 299999 (1 star, the longest time counted)
  test('tampering: a daily score is a whole number from 0 to 299999, for a game id', async () => {
    await assertSucceeds(setDoc(doc(ana(), D + 'ana'), day({ g: { sudoku: 0 } })));
    await assertSucceeds(setDoc(doc(cai(), D + 'cai'), day({ nick: 'Cai', g: { sudoku: 299999 } })));
    for (const g of [{ sudoku: -1 }, { sudoku: 300000 }, { sudoku: 12.5 }, { sudoku: '1' }, { '__proto__x': 1 }, { 'a b': 1 }])
      await assertFails(setDoc(doc(bia(), D + 'bia'), day({ nick: 'Bia', g })));
    await seedAt(D + 'dan', { nick: 'Dan', g: { sudoku: 200 }, at: old });
    const dan = () => env.authenticatedContext('dan').firestore();
    await assertFails(setDoc(doc(dan(), D + 'dan'), day({ nick: 'Dan', g: { sudoku: 200, kakuro: -5 } })));
  });
  test('tampering: only today\'s daily challenge takes scores', async () => {
    for (const k of [iso(new Date(Date.now() + 2 * DAY)), iso(new Date(Date.now() - 2 * DAY)), '2026-02-30x', 'hoje'])
      await assertFails(setDoc(doc(ana(), `rd/${k}/p/ana`), day()));
    // the player's local date may be a day ahead or behind UTC
    await assertSucceeds(setDoc(doc(ana(), `rd/${iso(new Date(Date.now() + 10 * 36e5))}/p/ana`), day()));
  });
});
