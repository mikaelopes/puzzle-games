// End-to-end account test: the real Firebase SDK in a real browser, talking to the local Auth and Firestore
// emulators (with the real firestore.rules). Two "devices" share one account and their progress must merge.
// Run with: npm run test:account   (starts the emulators, serves the site, runs Playwright, stops everything)
const { chromium } = require('playwright');

const PROJECT = 'demo-puzzle-games';
const FS = 'http://127.0.0.1:8080', AUTH = 'http://127.0.0.1:9099';
const CFG = `window.CDL_FB = ${JSON.stringify({ apiKey: 'demo-key', authDomain: `${PROJECT}.firebaseapp.com`, projectId: PROJECT, appId: 'demo-app', emulators: { auth: AUTH, host: '127.0.0.1', firestore: 8080 } })};`;
const { serve } = require('./helpers/serve.cjs');

// read a document as an admin ("Bearer owner" bypasses the rules on the emulator)
async function adminRead(uid) {
  const r = await fetch(`${FS}/v1/projects/${PROJECT}/databases/(default)/documents/progress/${uid}`, { headers: { Authorization: 'Bearer owner' } });
  if (r.status === 404) return null;
  const j = await r.json(), f = j.fields || {};
  const map = m => Object.fromEntries(Object.entries((m && m.mapValue && m.mapValue.fields) || {}).map(([k, v]) => [k, v.stringValue ?? Number(v.integerValue ?? v.doubleValue)]));
  return { d: map(f.d), t: map(f.t) };
}
const level = (o, game, key) => o && o.d && o.d.p && (JSON.parse(o.d.p)[game] || { lv: {} }).lv[key];

(async () => {
  await fetch(`${FS}/emulator/v1/projects/${PROJECT}/databases/(default)/documents`, { method: 'DELETE' });
  await fetch(`${AUTH}/emulator/v1/projects/${PROJECT}/accounts`, { method: 'DELETE' });
  const srv = await serve(), URL0 = `http://127.0.0.1:${srv.address().port}/`;
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined }), errs = []; let fails = 0;
  const check = (ok, msg) => { console.log(ok ? 'ok    ' : 'FAILED', msg); if (!ok) fails++; };
  const waitFor = async (fn, ms = 10000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { const v = await fn(); if (v) return v; await new Promise(r => setTimeout(r, 200)); } return null; };

  async function device(local) {
    const ctx = await browser.newContext();
    await ctx.route('**/js/firebase-config.js', r => r.fulfill({ contentType: 'text/javascript', body: CFG }));
    await ctx.addInitScript(l => { if (!sessionStorage.seeded) { sessionStorage.seeded = 1; for (const [k, v] of Object.entries(l)) localStorage.setItem(k, v); } }, local);
    const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message));
    await p.goto(URL0 + '#inicio'); await p.waitForSelector('#acct');
    return p;
  }
  const signedIn = p => p.waitForFunction(() => { const e = document.querySelector('.acct-on'); return e && /salvo na conta/.test(e.textContent); }, null, { timeout: 15000 });
  async function openDialog(p) { await p.click('[data-cl=open]'); await p.waitForSelector('[data-cl=google]:not([disabled])', { timeout: 20000 }); }
  const EMAIL = 'ana@example.com', PASS = 'segredo123';

  // Device A played two Sudoku levels without an account, then creates one
  const A = await device({ 'cdl:p': JSON.stringify({ sudoku: { lv: { '0-0': { s: 3, t: 40 }, '0-1': { s: 2, t: 60 } }, ls: {}, dy: {} } }), 'cdl:~t': JSON.stringify({ p: 1000 }) });
  await openDialog(A);
  await A.fill('input[name=e]', EMAIL); await A.fill('input[name=p]', '123');
  await A.click('[data-cl=mail-new]');
  check(/6 caracteres/.test(await A.textContent('.acct-msg')), 'weak password is refused before reaching Firebase');
  await A.fill('input[name=p]', PASS); await A.click('[data-cl=mail-new]');
  await signedIn(A);
  const uid = await A.evaluate(() => CDL.cloud.user.uid);
  const docA = await waitFor(() => adminRead(uid));
  check(level(docA, 'sudoku', '0-1') && level(docA, 'sudoku', '0-1').s === 2, 'creating an account uploads the progress already on the device');

  // a new win on A uploads by itself
  await A.evaluate(() => { const p = CDL.Store.get('p'); p.sudoku.lv['0-2'] = { s: 1, t: 99 }; CDL.Store.set('p', p); });
  check(!!(await waitFor(async () => level(await adminRead(uid), 'sudoku', '0-2'))), 'a new win is uploaded automatically');

  // ranking: join with a nickname, wins add points (one every 10 s at most, so a quick second win waits), leaving deletes
  const rk = path => fetch(`${FS}/v1/projects/${PROJECT}/databases/(default)/documents/${path}`, { headers: { Authorization: 'Bearer owner' } }).then(r => r.status === 404 ? null : r.json());
  await A.goto(URL0 + '#ranking'); await A.waitForSelector('#rk-f');
  await A.fill('#rk-f input', 'A'); await A.click('#rk-f button');
  check(/2 a 20/.test(await A.textContent('.rk-msg')), 'a one-letter nickname is refused');
  await A.fill('#rk-f input', 'Ana Lógica'); await A.click('#rk-f button');
  await A.waitForSelector('[data-rk=leave]');
  const wk = await A.evaluate(() => CDL.ranking._test.weekKey()), dk = await A.evaluate(() => CDL.ranking._test.dayKey(new Date()));
  await A.evaluate(() => CDL.ranking.report({ id: 'sudoku', s: 3, t: 1, time: 50, daily: true }));
  const e1 = await rk(`rk/${wk}/p/${uid}`);
  check(e1 && e1.fields.nick.stringValue === 'Ana Lógica' && e1.fields.pts.integerValue === '45', 'a win adds 10 per star and 15 per difficulty step to the week');
  check(!!(await rk(`rd/${dk}/p/${uid}`)), 'a daily challenge win enters the daily ranking');
  await A.evaluate(() => CDL.ranking.report({ id: 'kakuro', s: 2, t: 0, time: 80 }));
  const e2 = await rk(`rk/${wk}/p/${uid}`);
  check(e2 && e2.fields.pts.integerValue === '65' && e2.fields.n.integerValue === '2', 'a second win right after waits for the rules\' 10 seconds and then counts');
  await A.goto(URL0 + '#inicio'); await A.goto(URL0 + '#ranking');
  check(!!(await waitFor(async () => /Ana Lógica[\s\S]*65 pts/.test(await A.textContent('#rk-list').catch(() => '')))), 'the weekly list shows the nickname and points');
  await A.click('[data-tab=day]'); await A.selectOption('#rk-g', 'sudoku');
  check(!!(await waitFor(async () => /★★★ · 0:50/.test(await A.textContent('#rk-list').catch(() => '')))), 'the daily list shows stars and time');
  A.once('dialog', d => d.accept()); await A.click('[data-rk=leave]');
  check(!!(await waitFor(async () => !(await rk(`rk/${wk}/p/${uid}`)) && !(await rk(`rd/${dk}/p/${uid}`)))), 'leaving the ranking deletes the entries');
  await A.goto(URL0 + '#inicio'); await A.waitForSelector('#acct');

  // Device B has different local progress and signs in to the same account
  const B = await device({ 'cdl:p': JSON.stringify({ sudoku: { lv: { '0-1': { s: 3, t: 30 } }, ls: {}, dy: {} }, rainhas: { lv: { '0-0': { s: 3, t: 20 } }, ls: {}, dy: {} } }), 'cdl:~t': JSON.stringify({ p: 2000 }) });
  await openDialog(B);
  await B.fill('input[name=e]', EMAIL); await B.fill('input[name=p]', 'wrong-pass'); await B.click('[data-cl=mail-in]');
  check(!!(await waitFor(async () => /incorretos/.test(await B.textContent('.acct-msg')))), 'wrong password shows a Portuguese error from the real Auth emulator');
  await B.fill('input[name=p]', PASS); await B.click('[data-cl=mail-in]');
  await signedIn(B);
  const pB = await B.evaluate(() => CDL.Store.get('p'));
  check(pB.sudoku.lv['0-0'] && pB.sudoku.lv['0-2'] && pB.sudoku.lv['0-1'].s === 3 && pB.rainhas.lv['0-0'], 'device B merged both devices and kept the best result');
  const merged = await waitFor(async () => { const d = await adminRead(uid); return d && level(d, 'rainhas', '0-0') && d; });
  check(merged && level(merged, 'sudoku', '0-1').s === 3, 'the account now holds the merged progress');

  // back on A: returning to the tab pulls B's progress
  await A.evaluate(() => CDL.cloud.sync());
  check(!!(await waitFor(() => A.evaluate(() => !!(CDL.Store.get('p').rainhas || {}).lv))), 'device A pulls what device B uploaded');

  // reload keeps the session
  await B.reload(); await signedIn(B);
  check(true, 'after a reload the player is still signed in');

  // password reset goes through the Auth emulator
  await B.click('[data-cl=out]'); await B.click('.modal [data-k="1"]'); await B.waitForSelector('[data-cl=open]');
  await openDialog(B); await B.fill('input[name=e]', EMAIL); await B.click('[data-cl=reset]');
  check(!!(await waitFor(async () => /enviamos um link/.test(await B.textContent('.acct-msg')))), 'password reset email is requested');
  const oob = await (await fetch(`${AUTH}/emulator/v1/projects/${PROJECT}/oobCodes`)).json();
  check(oob.oobCodes.some(c => c.email === EMAIL && c.requestType === 'PASSWORD_RESET'), 'the Auth emulator received the reset request');

  check(errs.length === 0, 'no page errors ' + JSON.stringify(errs));
  await browser.close(); srv.close(); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
