// Account test in the browser against a fake Firebase (nothing goes out to the internet).
// Needs a local server in the project folder:  python3 -m http.server 8765  then  node tests/account.e2e.cjs
const { chromium } = require('playwright');
const URL0 = process.env.URL || 'http://localhost:8765/';

// Fake Firebase: same shape as the functions js/cloud.js uses. The "server" is window.__remote,
// and the Firestore rule is mimicked: only the owning uid can read and write its document.
const mock = remote => {
  window.__remote = remote || {};
  let user = JSON.parse(localStorage.getItem('mock:user') || 'null'), cbs = [];
  const fire = () => cbs.forEach(f => f(user));
  const guard = ref => { if (!user || ref.id !== user.uid) { const e = new Error('permission-denied'); e.code = 'permission-denied'; throw e; } };
  window.__fbMock = {
    initializeApp: c => ({ c }), getAuth: () => ({}), getFirestore: () => ({}),
    onAuthStateChanged: (a, f) => { cbs.push(f); setTimeout(() => f(user), 10); },
    GoogleAuthProvider: function () { this.setCustomParameters = () => { }; },
    signInWithPopup: async () => { user = { uid: 'u1', displayName: 'Ana Teste', email: 'ana@exemplo.com', photoURL: '' }; localStorage.setItem('mock:user', JSON.stringify(user)); fire(); return { user }; },
    signInWithEmailAndPassword: async (a, e, p) => { if (p !== 'segredo1') { const er = new Error(); er.code = 'auth/invalid-credential'; throw er; } user = { uid: 'u1', email: e }; fire(); return { user }; },
    createUserWithEmailAndPassword: async () => { }, sendPasswordResetEmail: async () => { },
    signOut: async () => { user = null; localStorage.removeItem('mock:user'); fire(); },
    doc: (db, col, id) => ({ col, id }), serverTimestamp: () => 'agora',
    runTransaction: async (db, fn) => fn({
      get: async ref => { guard(ref); const v = window.__remote[ref.id]; return { exists: () => !!v, data: () => JSON.parse(JSON.stringify(v)) }; },
      set: (ref, v) => { guard(ref); window.__remote[ref.id] = JSON.parse(JSON.stringify(v)); }
    })
  };
};
const CFG = 'window.CDL_FB = {"apiKey":"teste","authDomain":"x","projectId":"x","appId":"x"};';
const P = (lv) => JSON.stringify({ sudoku: { lv, ls: {}, dy: {} } });

(async () => {
  const b = await chromium.launch(); const errs = []; let fails = 0;
  const check = (c, msg) => { console.log(c ? 'ok ' : 'FAILED ', msg); if (!c) fails++; };
  async function device(remote, local) {
    const c = await b.newContext(); await c.route('**/js/firebase-config.js', r => r.fulfill({ contentType: 'text/javascript', body: CFG }));
    await c.addInitScript(mock, remote);
    if (local) await c.addInitScript(l => { if (!sessionStorage.seeded) { sessionStorage.seeded = 1; for (const [k, v] of Object.entries(l)) localStorage.setItem(k, v); } }, local);
    const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); await p.goto(URL0 + '#inicio'); await p.waitForSelector('#acct');
    return p;
  }
  // Device A: played without an account (2 Sudoku levels), signs in with Google
  const A = await device(null, { 'cdl:p': P({ '0-0': { s: 3, t: 40 }, '0-1': { s: 2, t: 60 } }), 'cdl:~t': JSON.stringify({ p: 1000 }) });
  check(await A.isVisible('[data-cl=open]'), 'signed out: the sign-in button shows');
  await A.click('[data-cl=open]'); await A.waitForSelector('[data-cl=google]:not([disabled])');
  await A.fill('input[name=e]', 'ana@exemplo.com'); await A.fill('input[name=p]', 'errada'); await A.click('[data-cl=mail-in]'); await A.waitForTimeout(100);
  check((await A.textContent('.acct-msg')).includes('incorretos'), 'wrong password shows a Portuguese error message');
  await A.click('[data-cl=google]'); await A.waitForSelector('.acct-on'); await A.waitForFunction(() => /salvo na conta/.test(document.querySelector('.acct-on').textContent));
  const remote = await A.evaluate(() => window.__remote);
  check(remote.u1 && JSON.parse(remote.u1.d.p).sudoku.lv['0-1'].s === 2, 'local progress was uploaded to the account');
  // play one more level on A: it uploads by itself
  await A.evaluate(() => { const p = CDL.Store.get('p'); p.sudoku.lv['0-2'] = { s: 1, t: 99 }; CDL.Store.set('p', p); });
  await A.waitForTimeout(1900);
  const remote2 = await A.evaluate(() => window.__remote);
  check(JSON.parse(remote2.u1.d.p).sudoku.lv['0-2'], 'a new win uploads by itself');

  // Device B: has other local progress (a better 0-1 result and one Rainhas level), signs in to the same account
  const B = await device(remote2, { 'cdl:p': JSON.stringify({ sudoku: { lv: { '0-1': { s: 3, t: 30 } }, ls: {}, dy: {} }, rainhas: { lv: { '0-0': { s: 3, t: 20 } }, ls: {}, dy: {} } }), 'cdl:~t': JSON.stringify({ p: 2000 }) });
  await B.click('[data-cl=open]'); await B.waitForSelector('[data-cl=google]:not([disabled])'); await B.click('[data-cl=google]');
  await B.waitForFunction(() => document.querySelector('.acct-on') && /salvo na conta/.test(document.querySelector('.acct-on').textContent));
  const pb = await B.evaluate(() => CDL.Store.get('p'));
  check(pb.sudoku.lv['0-0'] && pb.sudoku.lv['0-2'] && pb.sudoku.lv['0-1'].s === 3 && pb.rainhas.lv['0-0'], 'B merged: levels from both devices and the best result');
  const card = await B.$eval('.gcard[data-acc] .small.muted', e => e.textContent);
  check(/3 de/.test(card), 'home screen redrawn with merged progress: ' + card.trim());
  const rb = await B.evaluate(() => window.__remote.u1);
  check(JSON.parse(rb.d.p).rainhas, 'the account received B\'s progress');
  // another uid cannot read: the mimicked rule refuses
  const denied = await B.evaluate(async () => { try { await __fbMock.runTransaction(null, tx => tx.get({ id: 'outro' })); return false; } catch (e) { return e.code === 'permission-denied'; } });
  check(denied, 'another player\'s document is refused');

  // reload: still signed in without touching anything
  await B.reload(); await B.waitForSelector('.acct-on');
  check(true, 'after a reload, still signed in');
  // sign out and erase this device
  await B.click('[data-cl=out]'); await B.click('.modal [data-k="2"]'); await B.waitForSelector('[data-cl=open]');
  const left = await B.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('cdl:')));
  check(left.length === 0, 'sign out and erase clears the device');

  // no config (the Claude copy): no account at all
  const c = await b.newContext(); const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); await p.goto(URL0 + '#inicio'); await p.waitForSelector('.gcard');
  check(!(await p.$('[data-cl]')), 'without a config, sign-in does not show');

  check(errs.length === 0, 'no page errors ' + JSON.stringify(errs));
  await b.close(); process.exit(fails ? 1 : 0);
})();
