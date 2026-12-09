// Account and sync: sign in with Google or email (Firebase) and keep each player's progress in the cloud.
// Without a config (js/firebase-config.js empty, as in the Claude copy) none of this shows and everything stays on the device.
// The Firebase SDK is only downloaded when the player opens "Entrar" (sign in), or at startup if they signed in on this device before.
// Data: one document per player at progress/{uid}: { d: {key: json}, t: {key: time of last change}, at }.
// The Firestore rules let each player read and write only their own document.
(() => {
  const { Store, U } = CDL;
  const CFG = window.CDL_FB && window.CDL_FB.apiKey ? window.CDL_FB : null;
  const FB_V = '10.12.2', COL = 'progress', MAX = 700000, MAX_KEYS = 1800, TOMB = 90 * 864e5;

  // ---------- merge (pure, testable) ----------
  // progress: each level keeps the best result (more stars, then lower time); lessons and daily challenges are unioned
  // Keys come out sorted, so the same data always serialises to the same string whichever device merged it
  // (cloud.js compares strings to decide whether to write; unsorted output made two devices rewrite forever).
  const sorted = o => Object.fromEntries(Object.entries(o).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
  // Progress comes from this device, from the account and, in the worst case, from someone editing either by hand: every
  // field is checked on the way in, so a broken or hostile value is dropped instead of crashing the sync or the app,
  // and no key can reach an object's prototype.
  const BAD = new Set(['__proto__', 'constructor', 'prototype']);
  const obj = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {};
  const okKey = k => typeof k === 'string' && k.length > 0 && k.length <= 64 && !BAD.has(k);
  const num = (v, min, max) => typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max;
  // the entries of a map whose values pass `ok`, mapped by `f`
  const clean = (m, ok, f = v => v) => Object.fromEntries(Object.entries(obj(m)).filter(([k, v]) => okKey(k) && ok(v)).map(([k, v]) => [k, f(v)]));
  const level = v => v && typeof v === 'object' && num(v.s, 1, 3) && Number.isInteger(v.s) && num(v.t, 0, 1e9);
  const levelOut = v => { const o = { s: v.s, t: v.t }; for (const f of ['d', 'k', 'h']) if (num(v[f], 0, 1e6)) o[f] = v[f]; return o; };
  const one = () => 1;
  function cleanGame(P) {
    P = obj(P);
    return {
      lv: clean(P.lv, level, levelOut), ls: clean(P.ls, v => !!v, one), dy: clean(P.dy, v => !!v, one),
      tu: P.tu === 1 || P.tu === 2 ? P.tu : 0,
      // extra points earned (never negative); hints spent (each at least one)
      xp: clean(P.xp, v => num(v, 0, 1e9)), fh: clean(P.fh, v => v != null, v => num(v, 1, 100) ? v : 1),
      wd: clean(P.wd, v => num(v, 0, 1e6)), ez: clean(P.ez, v => !!v, one), sn: clean(P.sn, v => !!v, one),
      rp: clean(P.rp, v => num(v, 0, 1e6) && Number.isInteger(v))
    };
  }
  function mergeProg(a, b) {
    const out = {}; a = obj(a); b = obj(b);
    for (const id of [...new Set([...Object.keys(a), ...Object.keys(b)])].filter(k => /^[a-z]{2,20}$/.test(k) && !BAD.has(k)).sort()) {
      const x = cleanGame(a[id]), y = cleanGame(b[id]), lv = { ...x.lv };
      for (const [k, v] of Object.entries(y.lv)) { const p = lv[k]; if (!p || v.s > p.s || (v.s === p.s && v.t < p.t)) lv[k] = v; }
      out[id] = { lv: sorted(lv), ls: sorted({ ...x.ls, ...y.ls }), dy: sorted({ ...x.dy, ...y.dy }) };
      // first-time tutorial: 1 done, 2 skipped; either counts, and having done it beats having skipped it
      const tu = (x.tu === 1 || y.tu === 1) ? 1 : Math.max(x.tu, y.tu); if (tu) out[id].tu = tu;
      // extra points: the best total of each puzzle; free hints spent: the union of their ids
      const xp = { ...x.xp }; for (const [k, v] of Object.entries(y.xp)) xp[k] = Math.max(xp[k] || 0, v);
      if (Object.keys(xp).length) out[id].xp = sorted(xp);
      const fh = { ...x.fh, ...y.fh }; if (Object.keys(fh).length) out[id].fh = sorted(fh);
      // wins by day (daily goal and weekly event): the best stars of each day and level
      const wd = { ...x.wd }; for (const [k, v] of Object.entries(y.wd)) wd[k] = Math.max(wd[k] || 0, v);
      if (Object.keys(wd).length) out[id].wd = sorted(wd);
      // lighter phases chosen, boards seen in a friend's challenge: unions; replays of a level: the highest count
      for (const f of ['ez', 'sn']) { const u = { ...x[f], ...y[f] }; if (Object.keys(u).length) out[id][f] = sorted(u); }
      const rp = { ...x.rp }; for (const [k, v] of Object.entries(y.rp)) rp[k] = Math.max(rp[k] || 0, v);
      if (Object.keys(rp).length) out[id].rp = sorted(rp);
    }
    return out;
  }
  // everything else (games in progress, last game, preferences): the newest version wins, deletions included
  // the account document and this device's copy, checked like progress: string values, numeric times, no prototype keys
  // a key whose value is not a string is ignored altogether: its time must not pass for a deletion of the good copy
  const side = S => {
    S = obj(S); const d = clean(S.d, v => typeof v === 'string'), bad = new Set(Object.keys(obj(S.d)).filter(k => !(k in d)));
    return { d, t: clean(Object.fromEntries(Object.entries(obj(S.t)).filter(([k]) => !bad.has(k))), v => num(v, 0, 1e15)) };
  };
  const parse = s => { try { return s ? JSON.parse(s) : null; } catch (e) { return null; } };
  function merge(L, R, now = Date.now()) {
    L = side(L); R = side(R);
    const d = {}, t = {};
    for (const k of new Set([...Object.keys(L.d), ...Object.keys(R.d), ...Object.keys(L.t || {}), ...Object.keys(R.t || {})])) {
      const lt = (L.t || {})[k] || 0, rt = (R.t || {})[k] || 0;
      if (k === 'p') {
        const pa = parse(L.d.p), pb = parse(R.d.p);
        if (pa || pb) d.p = JSON.stringify(mergeProg(pa, pb)); t.p = Math.max(lt, rt); continue;
      }
      // same time on both sides: break the tie by content, never by side, so every device picks the same winner
      const lv = L.d[k], rv = R.d[k];
      const win = rt !== lt ? (rt > lt ? rv : lv) : lv === undefined ? rv : rv === undefined ? lv : (rv > lv ? rv : lv);
      if (win !== undefined) d[k] = win;
      const tt = Math.max(lt, rt); if (k in d || now - tt < TOMB) t[k] = tt;
    }
    // document limits (bytes here, key counts in firestore.rules): drop the oldest games in progress, then old deletion records
    let size = JSON.stringify(d).length, keys = Object.keys(d).length;
    if (size > MAX || keys > MAX_KEYS) for (const k of Object.keys(d).filter(k => k.startsWith('s:')).sort((a, b) => (t[a] || 0) - (t[b] || 0))) { size -= d[k].length + k.length + 6; keys--; delete d[k]; if (size <= MAX && keys <= MAX_KEYS) break; }
    const tk = Object.keys(t);
    if (tk.length > 2 * MAX_KEYS) for (const k of tk.filter(k => !(k in d)).sort((a, b) => t[a] - t[b]).slice(0, tk.length - 2 * MAX_KEYS)) delete t[k];
    return { d, t };
  }
  const same = (a, b) => JSON.stringify(a.d) === JSON.stringify(b.d);
  function readLocal() {
    const d = {}; let t = {};
    try {
      for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith('cdl:') && k[4] !== '~') d[k.slice(4)] = localStorage.getItem(k); }
      t = JSON.parse(localStorage.getItem('cdl:~t') || '{}');
    } catch (e) { }
    return { d, t };
  }
  function writeLocal(m) {
    const cur = readLocal(); let changed = false;
    try {
      for (const k of Object.keys(cur.d)) if (!(k in m.d)) { localStorage.removeItem('cdl:' + k); changed = true; }
      for (const [k, v] of Object.entries(m.d)) if (cur.d[k] !== v) { localStorage.setItem('cdl:' + k, v); changed = true; }
      localStorage.setItem('cdl:~t', JSON.stringify(m.t));
    } catch (e) { }
    return changed;
  }
  CDL.cloudMerge = { merge, mergeProg, limits: { bytes: MAX, keys: MAX_KEYS } };
  if (!CFG) return;

  // ---------- Firebase ----------
  const fb = { ready: null, m: null, auth: null, db: null, user: null };
  let state = 'out', note = '', slot = null, timer = 0, busy = false, again = false;
  function load() {
    if (fb.ready) return fb.ready;
    const base = `https://www.gstatic.com/firebasejs/${FB_V}/`;
    fb.ready = (window.__fbMock ? Promise.resolve(window.__fbMock) : Promise.all(['firebase-app', 'firebase-auth', 'firebase-firestore'].map(n => import(base + n + '.js'))).then(([a, u, f]) => ({ ...a, ...u, ...f })))
      .then(m => {
        fb.m = m; const { emulators, ...conf } = CFG; const app = m.initializeApp(conf); fb.auth = m.getAuth(app); fb.db = m.getFirestore(app);
        // tests only: the config can point the SDK at the local Firebase emulators
        if (emulators) { m.connectAuthEmulator(fb.auth, emulators.auth, { disableWarnings: true }); m.connectFirestoreEmulator(fb.db, emulators.host, emulators.firestore); }
        m.onAuthStateChanged(fb.auth, u => {
          fb.user = u;
          if (u) { Store.set('~on', 1); state = 'sync'; draw(); sync(); } else { state = 'out'; draw(); }
        });
        return fb;
      })
      .catch(e => { fb.ready = null; throw e; });
    return fb.ready;
  }
  async function sync() {
    if (!fb.user) return;
    if (busy) { again = true; return; }
    busy = true; state = 'sync'; draw();
    try {
      const m = fb.m, ref = m.doc(fb.db, COL, fb.user.uid); let merged;
      await m.runTransaction(fb.db, async tx => {
        const snap = await tx.get(ref), R = snap.exists() ? snap.data() : null;
        merged = merge(readLocal(), R ? { d: R.d || {}, t: R.t || {} } : null);
        if (!R || !same(merged, { d: R.d || {} }) || JSON.stringify(merged.t) !== JSON.stringify(R.t || {})) tx.set(ref, { d: merged.d, t: merged.t, at: m.serverTimestamp() });
      });
      if (writeLocal(merged) && CDL.refresh) CDL.refresh();
      state = 'on'; note = '';
    } catch (e) {
      state = 'err'; note = navigator.onLine === false ? 'Sem internet: o progresso fica no aparelho e sobe quando a conexão voltar.' : 'Não consegui salvar na conta agora. Vou tentar de novo.';
      clearTimeout(timer); timer = setTimeout(sync, 20000);
    }
    busy = false; draw();
    if (again) { again = false; sync(); }
  }
  Store.onChange(k => { if (fb.user && k[0] !== '~') { clearTimeout(timer); timer = setTimeout(sync, 1500); } });
  addEventListener('online', () => fb.user && sync());
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && fb.user) sync(); else if (fb.user) { clearTimeout(timer); sync(); } });
  if (Store.get('~on', 0)) load().catch(() => { });

  // ---------- UI ----------
  const MSG = {
    'auth/invalid-credential': 'E-mail ou senha incorretos.', 'auth/wrong-password': 'E-mail ou senha incorretos.', 'auth/user-not-found': 'Não há conta com este e-mail. Use "Criar conta".',
    'auth/invalid-email': 'Este e-mail não parece válido.', 'auth/email-already-in-use': 'Já existe conta com este e-mail. Use "Entrar".', 'auth/weak-password': 'A senha precisa de pelo menos 6 caracteres.',
    'auth/missing-password': 'Digite a senha.', 'auth/too-many-requests': 'Muitas tentativas. Espere um pouco e tente de novo.', 'auth/network-request-failed': 'Sem conexão com a internet.',
    'auth/unauthorized-domain': 'Este endereço ainda não foi autorizado no Firebase (Authentication → Settings → Authorized domains).',
    'auth/popup-blocked': 'O navegador bloqueou a janela do Google. Libere pop-ups para este site e tente de novo.', 'auth/operation-not-allowed': 'Este jeito de entrar não está ativado no Firebase.'
  };
  const errMsg = e => MSG[e && e.code] || 'Não deu certo. Tente de novo.';
  const name = u => u.displayName || u.email || 'Conta';
  function draw() {
    // the menu bar's avatar follows the account (js/app.js)
    if (CDL.onAccount) CDL.onAccount();
    if (!slot || !slot.isConnected) return;
    const u = fb.user;
    if (!u) { slot.innerHTML = `<button type="button" class="btn acct-in" data-cl="open"><span aria-hidden="true">☁</span> Entrar para salvar o progresso</button><p class="small muted acct-n">Sem conta, o progresso fica só neste aparelho.</p>`; return; }
    const st = state === 'sync' ? 'Sincronizando…' : state === 'err' ? note : 'Progresso salvo na conta ✓';
    const pic = u.photoURL ? `<img src="${U.esc(u.photoURL)}" alt="" referrerpolicy="no-referrer">` : `<b>${U.esc(name(u)[0].toUpperCase())}</b>`;
    slot.innerHTML = `<div class="acct-on"><span class="acct-pic">${pic}</span><span class="acct-t"><b>${U.esc(name(u))}</b><span class="small ${state === 'err' ? 'warn' : 'muted'}">${U.esc(st)}</span></span><button type="button" class="btn ghost sm" data-cl="out">Sair</button></div>`;
  }
  function dialog() {
    const m = document.createElement('div'); m.className = 'modal'; m.setAttribute('role', 'dialog'); m.setAttribute('aria-label', 'Entrar');
    m.innerHTML = `<div class="sheet acct-d"><h2>Entrar</h2><p class="small muted">Com uma conta, seu progresso, estrelas e partidas em andamento ficam salvos e aparecem em qualquer aparelho. O que você já jogou aqui é juntado à conta.</p>
      <button type="button" class="btn big acct-g" data-cl="google" disabled><svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true"><path fill="#4285F4" d="M45 24.5c0-1.6-.1-3.1-.4-4.5H24v8.5h11.8c-.5 2.8-2.1 5.1-4.4 6.7v5.6h7.1c4.2-3.9 6.5-9.6 6.5-16.3z"/><path fill="#34A853" d="M24 46c5.9 0 10.9-2 14.5-5.3l-7.1-5.6c-2 1.3-4.5 2.1-7.4 2.1-5.7 0-10.5-3.8-12.2-9H4.5v5.7C8.1 41 15.5 46 24 46z"/><path fill="#FBBC05" d="M11.8 28.2c-.4-1.3-.7-2.7-.7-4.2s.3-2.9.7-4.2v-5.7H4.5C3 17.1 2 20.4 2 24s1 6.9 2.5 9.9l7.3-5.7z"/><path fill="#EA4335" d="M24 10.8c3.2 0 6.1 1.1 8.4 3.3l6.3-6.3C34.9 4.2 29.9 2 24 2 15.5 2 8.1 7 4.5 14.1l7.3 5.7c1.7-5.2 6.5-9 12.2-9z"/></svg> Entrar com Google</button>
      <div class="acct-or"><span>ou com e-mail</span></div>
      <form class="acct-f" novalidate><label>E-mail<input type="email" name="e" autocomplete="email" required></label><label>Senha<input type="password" name="p" autocomplete="current-password" minlength="6" required></label>
      <div class="row-btns"><button type="submit" class="btn pri" data-cl="mail-in">Entrar</button><button type="button" class="btn" data-cl="mail-new">Criar conta</button><button type="button" class="btn ghost sm" data-cl="reset">Esqueci a senha</button></div></form>
      <p class="acct-msg small" aria-live="polite">Carregando…</p><div class="row-btns end"><button type="button" class="btn ghost" data-cl="close">Fechar</button></div></div>`;
    document.body.appendChild(m);
    const msg = m.querySelector('.acct-msg'), f = m.querySelector('form'), say = (t, ok) => { msg.textContent = t; msg.classList.toggle('warn', !ok); };
    const close = () => m.remove();
    load().then(() => { m.querySelector('[data-cl=google]').disabled = false; say('', true); if (fb.user) close(); }).catch(() => say('Não consegui carregar o login. Verifique a internet e tente de novo.'));
    const done = () => { close(); };
    const run = async (fn, wait) => { say(wait || 'Entrando…', true); try { await fn(); done(); } catch (e) { if (e && e.code === 'auth/popup-closed-by-user' || e && e.code === 'auth/cancelled-popup-request') return say('', true); say(errMsg(e)); } };
    m.addEventListener('click', e => {
      const b = e.target.closest('[data-cl]'); if (e.target === m) return close(); if (!b) return;
      const a = b.dataset.cl, M = fb.m, em = f.e.value.trim(), pw = f.p.value;
      if (a === 'close') return close();
      if (!M) return;
      if (a === 'google') { const p = new M.GoogleAuthProvider(); p.setCustomParameters({ prompt: 'select_account' }); run(() => M.signInWithPopup(fb.auth, p)); }
      if (a === 'mail-new') { e.preventDefault(); if (pw.length < 6) return say(MSG['auth/weak-password']); run(() => M.createUserWithEmailAndPassword(fb.auth, em, pw), 'Criando a conta…'); }
      if (a === 'reset') { if (!em) return say('Digite seu e-mail acima e toque de novo em "Esqueci a senha".'); M.sendPasswordResetEmail(fb.auth, em).then(() => say('Se existir conta com este e-mail, enviamos um link para criar uma senha nova.', true), err => say(errMsg(err))); }
    });
    f.addEventListener('submit', e => { e.preventDefault(); if (!fb.m) return; run(() => fb.m.signInWithEmailAndPassword(fb.auth, f.e.value.trim(), f.p.value)); });
  }
  function signOutDialog() {
    const m = document.createElement('div'); m.className = 'modal'; m.setAttribute('role', 'dialog');
    m.innerHTML = `<div class="sheet"><h2>Sair da conta?</h2><p>Seu progresso continua salvo na conta. Escolha o que fazer com a cópia deste aparelho:</p><div class="row-btns end"><button type="button" class="btn ghost" data-k="0">Cancelar</button><button type="button" class="btn" data-k="2">Sair e apagar deste aparelho</button><button type="button" class="btn pri" data-k="1">Sair</button></div></div>`;
    m.addEventListener('click', async e => {
      const b = e.target.closest('[data-k]'); if (e.target === m || (b && b.dataset.k === '0')) return m.remove(); if (!b) return;
      clearTimeout(timer); if (fb.user) await sync().catch(() => { });
      Store.del('~on'); await fb.m.signOut(fb.auth).catch(() => { });
      if (b.dataset.k === '2') { try { for (const k of Object.keys(localStorage)) if (k.startsWith('cdl:')) localStorage.removeItem(k); } catch (er) { } }
      m.remove(); CDL.refresh && CDL.refresh(true);
    });
    document.body.appendChild(m);
  }
  CDL.cloud = {
    mount(el) {
      slot = el; draw();
      el.addEventListener('click', e => { const b = e.target.closest('[data-cl]'); if (!b) return; if (b.dataset.cl === 'open') dialog(); if (b.dataset.cl === 'out') signOutDialog(); });
    },
    sync, get user() { return fb.user; },
    // the ranking (js/ranking.js) reads and writes through the same SDK; open() shows the sign-in dialog
    fire: () => load().then(() => fb), open: () => dialog()
  };
})();
