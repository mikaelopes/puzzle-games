// Opt-in ranking with a nickname. Loaded only on the ranking screen, or after a win when the player has joined.
// Joining needs an account; reading does not. Nothing but the chosen nickname and the points is published, and leaving
// deletes the player's entries.
// Data (rules and limits in firestore.rules):
//   rk/{monday}/p/{uid}: { nick, pts, n: games, g: {game: pts}, last: game, at }   weekly, restarts every Monday
//   rd/{day}/p/{uid}:    { nick, g: {game: score}, last: game, at }      daily challenge, score = missing stars, then seconds
(() => {
  const { Store, U, games, order } = CDL;
  const pad = n => String(n).padStart(2, '0');
  const dayKey = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const weekKey = (d = new Date()) => { const x = new Date(d); x.setHours(12, 0, 0, 0); x.setDate(x.getDate() - (x.getDay() + 6) % 7); return dayKey(x); };
  const dayScore = (s, time) => (3 - s) * 100000 + Math.min(time, 99999);
  const fmt = s => `${Math.floor(s / 60)}:${pad(s % 60)}`;
  const me = () => Store.get('rank', null); // { nick } once joined; synced with the account like the rest of the progress
  // the weeks and days this device wrote to, so leaving can delete them
  const remember = (k, v) => { const L = Store.get('rkw', []); if (!L.includes(k + '/' + v)) Store.set('rkw', [...L, k + '/' + v].slice(-60)); };
  // A nickname is public, so it is checked for shape and for content. Shape: 2 to 20 Latin letters (accents
  // included), digits, space, dot, hyphen or underscore, starting and ending with a letter or digit, no two
  // separators in a row. That rules out lookalike letters from other alphabets (a Cyrillic "а" in "admin"),
  // invisible and direction-changing characters, combining marks piled on letters, and markup. Content: no insult,
  // slur or name passing for the staff (CDL.words.nickBlocked, which sees through put4, p.u.t.a and words run
  // together). firestore.rules checks the shape and the worst words again, for writes that skip this page.
  const NICK = /^[\p{Script=Latin}\p{Nd}](?:[\p{Script=Latin}\p{Nd}]|[ ._-](?=[\p{Script=Latin}\p{Nd}])){1,19}$/u;
  const cleanNick = v => String(v).normalize('NFC').trim().replace(/\s+/g, ' ');
  function nickProblem(v) {
    if (typeof v !== 'string' || v !== cleanNick(v) || !NICK.test(v) || /[^\x20-\x7eÀ-ɏ]/.test(v))
      return 'Use de 2 a 20 letras, números, espaço, ponto, hífen ou sublinhado, começando e terminando com letra ou número.';
    if (!CDL.words || !CDL.words.nickBlocked) return 'Não consegui conferir o apelido agora. Tente de novo.';
    const b = CDL.words.nickBlocked(v);
    if (b === 'reserved') return 'Esse apelido é reservado. Escolha outro.';
    if (b) return 'Escolha outro apelido.';
    return '';
  }
  // what the list shows for a name: one that would not pass the checks (written before them, or around them) is hidden
  const shownNick = v => (CDL.words && !nickProblem(v) ? v : 'Jogador');

  // ---------- writing ----------
  let wait = Promise.resolve();
  // after each win: points for the week, and the best daily-challenge score of the day. The rules accept one game
  // every 10 seconds, so reports queue up and a refused one is tried again once.
  function report(r) { wait = wait.then(() => send(r).catch(() => new Promise(res => setTimeout(res, 11000)).then(() => send(r)).catch(() => { }))); return wait; }
  async function send({ id, s, t, k = 0, time, daily }) {
    const R = me(); if (!R || !CDL.cloud || !CDL.cloud.user) return;
    const fb = await CDL.cloud.fire(), m = fb.m, uid = fb.user.uid, add = CDL.rankPts(s, t, k);
    const wk = weekKey(), ref = m.doc(fb.db, 'rk', wk, 'p', uid);
    await m.runTransaction(fb.db, async tx => {
      const snap = await tx.get(ref), o = snap.exists() ? snap.data() : { pts: 0, n: 0, g: {} };
      tx.set(ref, { nick: R.nick, pts: o.pts + add, n: o.n + 1, g: { ...o.g, [id]: (o.g[id] || 0) + add }, last: id, at: m.serverTimestamp() });
    });
    remember('rk', wk);
    if (!daily) return;
    const dk = dayKey(new Date()), dref = m.doc(fb.db, 'rd', dk, 'p', uid), sc = dayScore(s, time);
    await m.runTransaction(fb.db, async tx => {
      const snap = await tx.get(dref), o = snap.exists() ? snap.data() : { g: {} };
      if (o.g[id] != null) return; // only the first try of the day counts
      tx.set(dref, { nick: R.nick, g: { ...o.g, [id]: sc }, last: id, at: m.serverTimestamp() });
    });
    remember('rd', dk);
  }
  // a new nickname replaces the old one on this week's and today's entries
  async function rename(nick) {
    const fb = await CDL.cloud.fire(), m = fb.m, uid = fb.user.uid;
    for (const [c, k] of [['rk', weekKey()], ['rd', dayKey(new Date())]]) {
      const ref = m.doc(fb.db, c, k, 'p', uid), snap = await m.getDoc(ref);
      if (snap.exists()) await m.updateDoc(ref, { nick, at: m.serverTimestamp() });
    }
  }
  async function leave() {
    const fb = await CDL.cloud.fire(), m = fb.m, uid = fb.user.uid;
    const L = [...new Set([...Store.get('rkw', []), 'rk/' + weekKey(), 'rd/' + dayKey(new Date())])];
    await Promise.all(L.map(x => { const [c, k] = x.split('/'); return m.deleteDoc(m.doc(fb.db, c, k, 'p', uid)).catch(() => { }); }));
    Store.del('rank'); Store.del('rkw');
  }

  // ---------- screen ----------
  const ui = { tab: 'week', game: '' };
  function show(app, gameId) {
    if (gameId && games[gameId]) { ui.game = gameId; }
    const can = !!(window.CDL_FB && window.CDL_FB.apiKey && CDL.cloud);
    const mon = new Date(weekKey() + 'T12:00:00'), sun = new Date(mon); sun.setDate(sun.getDate() + 6);
    const dm = d => d.toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' });
    app.innerHTML = `<div class="band rank"><a href="#inicio" class="back">← Início</a><h1>Ranking</h1>
      <p class="muted">Semana de ${dm(mon)} a ${dm(sun)}${dm(sun).endsWith(".") ? "" : "."} ${CDL.ruleText.rank()} Recomeça toda segunda-feira, então quem chega agora também tem chance.</p>
      <div class="rk-join" id="rk-join"></div>
      ${can ? `<div class="rk-bar"><div class="seg" role="tablist" aria-label="Tipo de ranking"><button type="button" role="tab" data-tab="week" aria-selected="${ui.tab === 'week'}">Semana</button><button type="button" role="tab" data-tab="day" aria-selected="${ui.tab === 'day'}">Desafio do dia</button></div>
        <label class="rk-sel">Jogo <select id="rk-g">${ui.tab === 'week' ? '<option value="">Todos os jogos</option>' : ''}${order.map(id => `<option value="${id}"${id === ui.game ? ' selected' : ''}>${games[id].name}</option>`).join('')}</select></label></div>
      <div id="rk-list" aria-live="polite"><p class="muted">Carregando…</p></div>` : ''}</div>`;
    joinPanel(can); if (can) list();
    app.onclick = e => {
      const tb = e.target.closest('[data-tab]'); if (tb) { ui.tab = tb.dataset.tab; if (ui.tab === 'day' && !ui.game) ui.game = order[0]; show(app); return; }
      const b = e.target.closest('[data-rk]'); if (!b) return;
      const act = b.dataset.rk;
      if (act === 'in') CDL.cloud.open();
      if (act === 'nick') { const f = document.getElementById('rk-f'); f.hidden = false; f.querySelector('input').focus(); }
      if (act === 'leave' && confirm('Sair do ranking? Seu apelido e seus pontos serão apagados.')) leave().then(() => show(app)).catch(() => alert('Não consegui sair agora. Tente de novo.'));
    };
    app.onchange = e => { if (e.target.id === 'rk-g') { ui.game = e.target.value; list(); } };
    app.onsubmit = e => {
      if (e.target.id !== 'rk-f') return; e.preventDefault();
      const v = cleanNick(e.target.nick.value), msg = e.target.querySelector('.rk-msg'), bad = nickProblem(v);
      if (bad) { msg.textContent = bad; return; }
      const was = me(); Store.set('rank', { nick: v });
      (was ? rename(v) : Promise.resolve()).catch(() => { }).then(() => show(app));
    };
    // the sign-in dialog closes on its own once the account is ready: redraw then
    if (can && !CDL.cloud.user) { const t = setInterval(() => { if (!app.querySelector('.rank')) return clearInterval(t); if (CDL.cloud.user) { clearInterval(t); show(app); } }, 800); }
  }
  function joinPanel(can) {
    const el = document.getElementById('rk-join'), R = me();
    if (!can) { el.innerHTML = '<p>O ranking precisa de contas, que não estão ativas nesta versão do site.</p>'; return; }
    if (!CDL.cloud.user) { el.innerHTML = `<p>Para aparecer no ranking, entre na sua conta e escolha um apelido. Sem participar, você ainda pode ver quem está na frente.</p><div class="row-btns"><button type="button" class="btn pri" data-rk="in">Entrar para participar</button></div>`; return; }
    // a nickname chosen before the current checks may no longer pass them (and the server refuses it): ask for a new one
    const fix = R && nickProblem(R.nick);
    const form = `<form id="rk-f" class="rk-f"${R && !fix ? ' hidden' : ''}><label>Apelido<input name="nick" maxlength="20" autocomplete="nickname" value="${R ? U.esc(R.nick) : ''}" required></label><button type="submit" class="btn pri">${R ? 'Salvar apelido' : 'Participar'}</button><p class="small rk-msg warn" aria-live="polite"></p></form>`;
    el.innerHTML = R ? `<p>Você participa como <b>${U.esc(R.nick)}</b>. ${fix ? 'Esse apelido não vale mais: escolha outro para continuar somando pontos.' : 'Suas vitórias somam pontos sozinhas.'}</p><div class="row-btns"><button type="button" class="btn" data-rk="nick">Mudar apelido</button><button type="button" class="btn ghost" data-rk="leave">Sair do ranking</button></div>${form}`
      : `<p>Escolha um apelido para participar. Só o apelido e os pontos aparecem para os outros jogadores, nunca seu nome ou e-mail. Você pode sair quando quiser, e seus dados do ranking são apagados.</p>${form}`;
  }
  async function list() {
    const box = document.getElementById('rk-list'); if (!box) return;
    try {
      const fb = await CDL.cloud.fire(), m = fb.m, uid = fb.user && fb.user.uid, day = ui.tab === 'day', g = ui.game;
      const col = m.collection(fb.db, day ? 'rd' : 'rk', day ? dayKey(new Date()) : weekKey(), 'p');
      const field = day ? `g.${g}` : g ? `g.${g}` : 'pts';
      const snap = await m.getDocs(m.query(col, m.orderBy(field, day ? 'asc' : 'desc'), m.limit(50)));
      const rows = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      const val = r => day ? `${'★'.repeat(3 - Math.floor(r.g[g] / 100000))}${'☆'.repeat(Math.floor(r.g[g] / 100000))} · ${fmt(r.g[g] % 100000)}` : g ? `${r.g[g]} pts` : `${r.pts} pts · ${r.n} ${r.n === 1 ? 'partida' : 'partidas'}`;
      if (!document.getElementById('rk-list')) return;
      box.innerHTML = rows.length ? `<ol class="rk-list">${rows.map((r, i) => `<li class="${r.id === uid ? 'me' : ''}"><span class="pos">${i + 1}</span><span class="nk">${U.esc(shownNick(r.nick))}${r.id === uid ? ' <small>(você)</small>' : ''}</span><b>${val(r)}</b></li>`).join('')}</ol>`
        : `<p class="muted">${day ? `Ninguém do ranking fez o desafio de ${games[g].name} hoje ainda.` : 'Ninguém pontuou nesta semana ainda.'} Que tal ser o primeiro?</p>`;
    } catch (e) { if (document.getElementById('rk-list')) box.innerHTML = '<p>Não consegui carregar o ranking. Verifique a internet e tente de novo.</p>'; }
  }

  CDL.ranking = { report, show, _test: { weekKey, dayKey, dayScore, nickProblem, cleanNick, shownNick } };
})();
