// End-to-end account test: the real Firebase SDK in a real browser, talking to the local Auth and Firestore
// emulators (with the real firestore.rules). Two "devices" share one account and their progress must merge.
// Run with: npm run test:account   (starts the emulators, serves the site, runs Playwright, stops everything)
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const ROOT = path.join(__dirname, '..');
const PROJECT = 'demo-puzzle-games';
const FS = 'http://127.0.0.1:8080', AUTH = 'http://127.0.0.1:9099';
const CFG = `window.CDL_FB = ${JSON.stringify({ apiKey: 'demo-key', authDomain: `${PROJECT}.firebaseapp.com`, projectId: PROJECT, appId: 'demo-app', emulators: { auth: AUTH, host: '127.0.0.1', firestore: 8080 } })};`;
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };

// tiny static server for the site
function serve() {
  const srv = http.createServer((req, res) => {
    const p = path.join(ROOT, decodeURIComponent(new URL(req.url, 'http://x').pathname));
    if (!p.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
    const file = p.endsWith('/') ? p + 'index.html' : p;
    fs.readFile(file, (err, buf) => {
      if (err) { res.writeHead(404); return res.end(); }
      res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' }); res.end(buf);
    });
  });
  return new Promise(r => srv.listen(0, '127.0.0.1', () => r(srv)));
}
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
