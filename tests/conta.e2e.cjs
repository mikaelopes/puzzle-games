// Teste da conta no navegador com um Firebase simulado (nada sai para a internet).
// Precisa de um servidor local na pasta do projeto:  python3 -m http.server 8765  e depois  node tests/conta.e2e.cjs
const { chromium } = require('playwright');
const URL0 = process.env.URL || 'http://localhost:8765/';

// Firebase de mentira: mesma forma das funções usadas em js/cloud.js. O "servidor" é window.__remote,
// e a regra do Firestore é imitada: só o próprio uid lê e escreve o seu documento.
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
  const check = (c, msg) => { console.log(c ? 'ok ' : 'FALHOU ', msg); if (!c) fails++; };
  async function device(remote, local) {
    const c = await b.newContext(); await c.route('**/js/firebase-config.js', r => r.fulfill({ contentType: 'text/javascript', body: CFG }));
    await c.addInitScript(mock, remote);
    if (local) await c.addInitScript(l => { if (!sessionStorage.seeded) { sessionStorage.seeded = 1; for (const [k, v] of Object.entries(l)) localStorage.setItem(k, v); } }, local);
    const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); await p.goto(URL0 + '#inicio'); await p.waitForSelector('#acct');
    return p;
  }
  // Aparelho A: jogou sem conta (2 níveis do Sudoku), entra com Google
  const A = await device(null, { 'cdl:p': P({ '0-0': { s: 3, t: 40 }, '0-1': { s: 2, t: 60 } }), 'cdl:~t': JSON.stringify({ p: 1000 }) });
  check(await A.isVisible('[data-cl=open]'), 'sem conta: botão Entrar aparece');
  await A.click('[data-cl=open]'); await A.waitForSelector('[data-cl=google]:not([disabled])');
  await A.fill('input[name=e]', 'ana@exemplo.com'); await A.fill('input[name=p]', 'errada'); await A.click('[data-cl=mail-in]'); await A.waitForTimeout(100);
  check((await A.textContent('.acct-msg')).includes('incorretos'), 'senha errada mostra mensagem em português');
  await A.click('[data-cl=google]'); await A.waitForSelector('.acct-on'); await A.waitForFunction(() => /salvo na conta/.test(document.querySelector('.acct-on').textContent));
  const remote = await A.evaluate(() => window.__remote);
  check(remote.u1 && JSON.parse(remote.u1.d.p).sudoku.lv['0-1'].s === 2, 'progresso local subiu para a conta');
  // joga mais um nível em A: sobe sozinho
  await A.evaluate(() => { const p = CDL.Store.get('p'); p.sudoku.lv['0-2'] = { s: 1, t: 99 }; CDL.Store.set('p', p); });
  await A.waitForTimeout(1900);
  const remote2 = await A.evaluate(() => window.__remote);
  check(JSON.parse(remote2.u1.d.p).sudoku.lv['0-2'], 'nova vitória sobe sozinha');

  // Aparelho B: tem outro progresso local (melhor nota no 0-1 e um nível da Rainhas), entra na mesma conta
  const B = await device(remote2, { 'cdl:p': JSON.stringify({ sudoku: { lv: { '0-1': { s: 3, t: 30 } }, ls: {}, dy: {} }, rainhas: { lv: { '0-0': { s: 3, t: 20 } }, ls: {}, dy: {} } }), 'cdl:~t': JSON.stringify({ p: 2000 }) });
  await B.click('[data-cl=open]'); await B.waitForSelector('[data-cl=google]:not([disabled])'); await B.click('[data-cl=google]');
  await B.waitForFunction(() => document.querySelector('.acct-on') && /salvo na conta/.test(document.querySelector('.acct-on').textContent));
  const pb = await B.evaluate(() => CDL.Store.get('p'));
  check(pb.sudoku.lv['0-0'] && pb.sudoku.lv['0-2'] && pb.sudoku.lv['0-1'].s === 3 && pb.rainhas.lv['0-0'], 'B juntou: níveis dos dois aparelhos e a melhor nota');
  const card = await B.$eval('.gcard[data-acc] .small.muted', e => e.textContent);
  check(/3 de/.test(card), 'tela inicial redesenhada com o progresso juntado: ' + card.trim());
  const rb = await B.evaluate(() => window.__remote.u1);
  check(JSON.parse(rb.d.p).rainhas, 'conta recebeu o progresso de B');
  // outro uid não pode ler: a regra imitada recusa
  const denied = await B.evaluate(async () => { try { await __fbMock.runTransaction(null, tx => tx.get({ id: 'outro' })); return false; } catch (e) { return e.code === 'permission-denied'; } });
  check(denied, 'documento de outra pessoa é recusado');

  // recarregar: continua conectado sem tocar em nada
  await B.reload(); await B.waitForSelector('.acct-on');
  check(true, 'depois de recarregar, continua conectado');
  // sair e apagar deste aparelho
  await B.click('[data-cl=out]'); await B.click('.modal [data-k="2"]'); await B.waitForSelector('[data-cl=open]');
  const left = await B.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('cdl:')));
  check(left.length === 0, 'sair e apagar limpa o aparelho');

  // sem configuração (cópia do Claude): nada de conta
  const c = await b.newContext(); const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); await p.goto(URL0 + '#inicio'); await p.waitForSelector('.gcard');
  check(!(await p.$('[data-cl]')), 'sem configuração, o login não aparece');

  check(errs.length === 0, 'sem erros na página ' + JSON.stringify(errs));
  await b.close(); process.exit(fails ? 1 : 0);
})();
