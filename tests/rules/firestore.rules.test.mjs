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
  const W = 'rk/2026-12-07/p/', D = 'rd/2026-12-08/p/';
  const week = (o = {}) => ({ nick: 'Ana', pts: 30, n: 1, g: { sudoku: 30 }, at: serverTimestamp(), ...o });
  const old = Timestamp.fromDate(new Date(Date.now() - 60000));
  const seedAt = (path, data) => env.withSecurityRulesDisabled(ctx => setDoc(doc(ctx.firestore(), path), data));
  test('anyone can read the ranking, even signed out', async () => {
    await seedAt(W + 'ana', { nick: 'Ana', pts: 30, n: 1, g: {}, at: old });
    await assertSucceeds(getDocs(collection(anon(), 'rk/2026-12-07/p')));
    await assertSucceeds(getDoc(doc(anon(), D + 'ana')));
  });
  test('a player joins with one game worth at most 100 points', async () => {
    await assertSucceeds(setDoc(doc(ana(), W + 'ana'), week()));
    await assertFails(setDoc(doc(bia(), W + 'bia'), week({ pts: 101 })));
    await assertFails(setDoc(doc(bia(), W + 'bia'), week({ g: { sudoku: 30, kakuro: 1 } })));
    await assertFails(setDoc(doc(bia(), W + 'bia'), week({ n: 5 })));
  });
  test('nobody writes another player\'s entry, and signed-out visitors write nothing', async () => {
    await assertFails(setDoc(doc(ana(), W + 'bia'), week()));
    await assertFails(setDoc(doc(anon(), W + 'ana'), week()));
  });
  test('each game adds one to n and at most 100 points, one game at a time, not faster than every 10 seconds', async () => {
    await seedAt(W + 'ana', { nick: 'Ana', pts: 30, n: 1, g: { sudoku: 30 }, at: old });
    await assertFails(setDoc(doc(ana(), W + 'ana'), week({ pts: 200, n: 2 })));
    await assertFails(setDoc(doc(ana(), W + 'ana'), week({ pts: 70, n: 2, g: { sudoku: 50, kakuro: 20 } })));
    await assertFails(setDoc(doc(ana(), W + 'ana'), week({ pts: 60, n: 3 })));
    await assertFails(setDoc(doc(ana(), W + 'ana'), week({ pts: 10, n: 2 })));
    await assertSucceeds(setDoc(doc(ana(), W + 'ana'), week({ pts: 70, n: 2, g: { sudoku: 70 } })));
    await assertFails(setDoc(doc(ana(), W + 'ana'), week({ pts: 100, n: 3 }))); // too soon after the last one
  });
  test('at most 300 games a week', async () => {
    await seedAt(W + 'ana', { nick: 'Ana', pts: 9000, n: 300, g: { sudoku: 9000 }, at: old });
    await assertFails(setDoc(doc(ana(), W + 'ana'), week({ pts: 9030, n: 301, g: { sudoku: 9030 } })));
  });
  test('the nickname can change on its own, within 2 to 20 characters', async () => {
    await seedAt(W + 'ana', { nick: 'Ana', pts: 30, n: 1, g: { sudoku: 30 }, at: Timestamp.now() });
    await assertSucceeds(setDoc(doc(ana(), W + 'ana'), week({ nick: 'Ana Lógica' })));
    await assertFails(setDoc(doc(ana(), W + 'ana'), week({ nick: 'A' })));
    await assertFails(setDoc(doc(bia(), W + 'bia'), week({ nick: 'x'.repeat(21) })));
  });
  test('extra fields and a client-chosen time are rejected', async () => {
    await assertFails(setDoc(doc(ana(), W + 'ana'), { ...week(), admin: true }));
    await assertFails(setDoc(doc(ana(), W + 'ana'), week({ at: old })));
    await assertFails(setDoc(doc(ana(), 'rk/semana/p/ana'), week()));
  });
  test('daily challenge: one game at a time, own entry only, and leaving deletes it', async () => {
    await assertSucceeds(setDoc(doc(ana(), D + 'ana'), { nick: 'Ana', g: { sudoku: 95 }, at: serverTimestamp() }));
    await assertFails(setDoc(doc(bia(), D + 'bia'), { nick: 'Bia', g: { sudoku: 1, kakuro: 1 }, at: serverTimestamp() }));
    await assertFails(setDoc(doc(bia(), D + 'ana'), { nick: 'Bia', g: { sudoku: 1 }, at: serverTimestamp() }));
    await assertFails(deleteDoc(doc(bia(), D + 'ana')));
    // only the first try of each game counts: a score already there never changes
    await seedAt(D + 'cai', { nick: 'Cai', g: { sudoku: 200 }, at: old });
    const cai = () => env.authenticatedContext('cai').firestore();
    await assertFails(setDoc(doc(cai(), D + 'cai'), { nick: 'Cai', g: { sudoku: 50 }, at: serverTimestamp() }));
    await assertSucceeds(setDoc(doc(cai(), D + 'cai'), { nick: 'Cai', g: { sudoku: 200, kakuro: 80 }, at: serverTimestamp() }));
    await assertSucceeds(deleteDoc(doc(ana(), D + 'ana')));
  });
});
