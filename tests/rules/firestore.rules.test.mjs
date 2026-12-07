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
