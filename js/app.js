// UI: screens, progress, timer, hints and the win dialog
(() => {
  const { games, order, Store, U } = CDL;
  const LEVELS = 12, UNLOCK = 4;
  const $ = (s, e = document) => e.querySelector(s);
  const app = $('#app');
  const today = () => CDL.dayKey(new Date());
  const SITE = location.origin + location.pathname;
  const NUM = ['zero', 'um', 'dois', 'três', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove', 'dez', 'onze', 'doze', 'treze', 'catorze', 'quinze', 'dezesseis', 'dezessete', 'dezoito', 'dezenove', 'vinte', 'vinte e um', 'vinte e dois', 'vinte e três', 'vinte e quatro', 'vinte e cinco'];
  const cap = s => s[0].toUpperCase() + s.slice(1);
  const fmt = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  // progress as stored, checked field by field (js/cloud.js): a value broken or edited by hand is dropped, never fatal
  const loadProg = () => CDL.cloudMerge.mergeProg(Store.get('p', {}), {});
  let prog = loadProg();
  const gp = id => (prog[id] = prog[id] || { lv: {}, ls: {}, dy: {} });
  const saveProg = () => Store.set('p', prog);
  // levels of a difficulty: endless; LEVELS is only how many the game page shows at a time
  const doneIn = (id, t) => Object.keys(gp(id).lv).filter(k => k.startsWith(`${t}-`)).length;
  const tierOpen = (id, t) => t === 0 || doneIn(id, t - 1) >= UNLOCK;
  const lvlOpen = (id, t, l) => tierOpen(id, t) && (l === 0 || gp(id).lv[`${t}-${l - 1}`] || gp(id).lv[`${t}-${l}`]);
  const totalDone = id => Object.keys(gp(id).lv).length;
  // every player sees each game's tutorial at least once, earlier progress or not: finishing it (tu 1) or skipping it from
  // inside (tu 2) both count
  // relax opens a tier with the levels, or once the journey reached it
  const relaxOpen = (id, t) => tierOpen(id, t) || Object.entries(gp(id).lv).some(([k, r]) => k.startsWith('j-') && r.d >= t);
  const tutDone = id => !!gp(id).tu;
  const hasProg = id => { const P = gp(id); return !!(Object.keys(P.lv).length || Object.keys(P.ls).length || Object.keys(P.dy).length); };
  const stars = n => `<span class="stars" aria-label="${n} de 3 estrelas">${[1, 2, 3].map(k => `<i class="${k <= n ? 'on' : ''}">★</i>`).join('')}</span>`;
  let session = null;
  const firstOpen = (id, t) => { let l = 0; while (gp(id).lv[`${t}-${l}`]) l++; return l; };
  function nextLv(id) {
    const g = games[id];
    for (let t = g.tiers.length - 1; t >= 0; t--) if (tierOpen(id, t)) { const l = firstOpen(id, t); return [t, l, `${g.tiers[t].name} ${l + 1}`]; }
    return null;
  }
  // ---------- Journey: one endless path of phases per game ----------
  // Difficulty climbs one step per chapter (CH phases), never in a straight line: WAVE puts harder peaks ("Desafio")
  // and breathers ("Respiro"), and every chapter ends on a peak with a chest. Past the top tier the climb goes on as
  // "Mestre+k": the same puzzles with stricter stars and no free suggestion. A hard phase (lost, restarted twice, or
  // many mistakes), or two phases with few stars, make the next one a step easier ("Ajustada"); a player out of hints
  // can also swap a phase for a lighter one (ez). A phase's result keeps the tier (d) and level (k) it was played at.
  // all the numbers of the rules live in js/rules.js (CDL.RULES), which also writes their explanations (CDL.ruleText)
  const RU = CDL.RULES, RT = CDL.ruleText;
  const CH = RU.journey.ch, WAVE = RU.journey.wave, GATE = RU.journey.gate;
  const jRec = (id, n) => n >= 0 && gp(id).lv[`j-${n}`];
  const jNext = id => { let n = 0; while (jRec(id, n)) n++; return n; };
  function jInfo(id, n) {
    const max = games[id].tiers.length - 1, w = WAVE[n % CH], r = jRec(id, n), P = gp(id);
    const a = jRec(id, n - 1), b = jRec(id, n - 2), swap = !!(P.ez || {})[`j-${n}`];
    const eased = swap || !!(a && (a.h || (b && a.s + b.s <= 3)));
    const raw = Math.max(0, Math.floor(n / CH) + w - (eased ? 1 : 0));
    let t = Math.min(max, raw), k = Math.max(0, raw - max);
    if (r && r.d != null) { t = r.d; k = r.k || 0; }
    const base = Math.floor(n / CH), lvl = t + k;
    return { t, k, swap, kind: eased ? 'easy' : lvl > base ? 'peak' : lvl < base && n >= CH ? 'rest' : '', chest: n % CH === CH - 1 };
  }
  const tierName = (g, t, k) => g.tiers[t].name + (k ? `+${k}` : '');
  // stars of a chapter (12 phases) and whether the next chapter is open: GATE stars of 36 in the previous one
  const chStars = (id, c) => U.range(CH).reduce((a, i) => a + ((jRec(id, c * CH + i) || {}).s || 0), 0);
  const gateOpen = (id, n) => n < CH || n % CH || chStars(id, n / CH - 1) >= GATE;
  // ranking points of one win (js/ranking.js): 10 per star, 15 per difficulty step, 10 per Mestre+ level (100 at most)
  const KIND = { peak: ['🔥', 'Desafio'], rest: ['🍃', 'Respiro'], easy: ['🤝', 'Ajustada'] };

  function setAcc(g) { document.body.dataset.acc = g ? g.accent : ''; }
  function modal(html, btns) {
    const m = document.createElement('div'); m.className = 'modal'; m.setAttribute('role', 'dialog');
    m.innerHTML = `<div class="sheet">${html}<div class="acts">${btns.map((b, k) => `<button type="button" class="btn ${b.primary ? 'pri' : ''}" data-k="${k}">${b.label}</button>`).join('')}</div></div>`;
    m.addEventListener('click', e => { const b = e.target.closest('[data-k]'); if (b) { const x = btns[+b.dataset.k]; if (!x.keep) m.remove(); x.fn && x.fn(b); } else if (e.target === m) m.remove(); });
    document.body.appendChild(m); const f = m.querySelector('.pri') || m.querySelector('button'); f && f.focus();
  }
  // short message at the bottom of the screen, read by screen readers
  function toast(html) {
    let t = $('#toast'); if (!t) { t = document.createElement('div'); t.id = 'toast'; t.className = 'toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
    t.innerHTML = html; t.classList.add('on'); clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove('on'), 3200);
  }
  // native share sheet on phones, clipboard elsewhere
  async function share(text) {
    if (navigator.share && matchMedia('(pointer:coarse)').matches) { try { await navigator.share({ text }); return; } catch (e) { if (e.name === 'AbortError') return; } }
    try { await navigator.clipboard.writeText(text); toast('Resultado copiado. É só colar onde quiser.'); }
    catch (e) { modal(`<h2>Compartilhar</h2><p class="small muted">Copie o texto abaixo.</p><textarea class="share-txt" rows="6" readonly>${U.esc(text)}</textarea>`, [{ label: 'Fechar', primary: true }]); $('.share-txt').select(); }
  }
  const streakNow = () => CDL.streak(prog, today());
  // Hints are a currency (💡), kept as a ledger so two devices merging never double count: earnings are extra points by
  // id (max), every XP_PER_HINT of them one hint; spending is a list of ids (union), each with its cost. Everyone starts
  // with HINT_START; earnings stop at CAP hints in hand. Only new wins earn: the first win of a journey phase or a level
  // (one more for 3 stars), the first three daily challenges of a day, the daily goal, chests, event steps and rare words.
  // What help costs, and how much it weighs on the stars: a clue or a check 1, showing the answer of a step 1 more,
  // a whole answer (a word, the secret) 3.
  const XP_PER_HINT = RU.hints.per, HINT_START = RU.hints.start, CAP = RU.hints.cap, WIN_XP = RU.earn.win, DAILY_XP = RU.earn.daily, CHEST = RU.earn.chest, PERFECT = RU.earn.perfect;
  const COST = RU.cost;
  // stars: 3 with no help and at most LIM mistakes; 2 with at most 2 help points and 2·LIM+1 mistakes; 1 otherwise.
  // Mestre+ levels are stricter: fewer mistakes for 3 stars.
  const LIM = RU.stars.lim, starsFor = CDL.starsFor;
  // automatic suggestion: after this many seconds without touching the game; at most this many per puzzle and mode
  const NUDGE = RU.nudge;
  function wallet() {
    let total = 0, spent = 0;
    for (const id in prog) { const P = prog[id] || {}; for (const v of Object.values(P.xp || {})) total += v; for (const v of Object.values(P.fh || {})) spent += v || 1; }
    const earned = HINT_START + Math.floor(total / XP_PER_HINT);
    return { total, per: XP_PER_HINT, free: Math.max(0, earned - spent), next: XP_PER_HINT - (total % XP_PER_HINT) };
  }
  // the extra points a reward may still add before the player holds CAP hints
  const room = () => Math.max(0, (CAP - wallet().free) * XP_PER_HINT - (XP_PER_HINT - wallet().next));
  // ---------- Daily goal and weekly event ----------
  // Both count new wins in the journey and the daily challenge, logged per game in wd as "day|level key" ->
  // stars + 10 x (tier + Mestre+ level), so replaying the same phase the same day counts once. Rewards are extra points
  // kept in the "_" record (not a game) under ids, so they are paid once whichever device notices first.
  const RING = RU.ring, RING_XP = RU.earn.ring, EV_XP = RU.earn.event;
  const EVENTS = [
    { id: 'num', icon: '🔢', name: 'Semana dos Números', desc: 'Vença com 2 ou 3 estrelas em Sudoku, Kakuro, Contas, Nonograma, Campo Minado e Shikaku.', games: ['sudoku', 'kakuro', 'contas', 'nonograma', 'minado', 'shikaku'], min: 2, steps: [3, 6, 10] },
    { id: 'sem', icon: '🧠', name: 'Semana Sem Dica', desc: `Vença com ${CDL.ruleText.starsShort().replace(/^3 estrelas: /, '3 estrelas (').replace(/\.$/, ')')}, em qualquer jogo.`, games: null, min: 3, steps: [3, 6, 10] },
    { id: 'pal', icon: '🔤', name: 'Semana das Palavras', desc: 'Vença com 2 ou 3 estrelas em Cruzadas, Palavra Oculta, Sete Letras, Criptograma, Conexões e Quente ou Frio.', games: ['cruzadas', 'oculta', 'letras', 'criptograma', 'conexoes', 'quentefrio'], min: 2, steps: [3, 6, 10] },
    { id: 'mes', icon: '🏔️', name: 'Semana do Topo', desc: 'Vença fases Difícil ou mais pesadas, em qualquer jogo.', games: null, tier: 3, steps: [2, 4, 7] },
    { id: 'cam', icon: '🧵', name: 'Semana dos Caminhos', desc: 'Vença com 2 ou 3 estrelas em Ligar os pontos, Setas, Pontes, Interruptores, Rainhas e Sol e Lua.', games: ['caminho', 'setas', 'pontes', 'luzes', 'rainhas', 'sollua'], min: 2, steps: [3, 6, 10] },
    { id: 'var', icon: '🎨', name: 'Volta completa', desc: 'Vença em jogos diferentes: cada jogo conta uma vez.', games: null, distinct: true, steps: [3, 5, 7] },
    { id: 'inv', icon: '🕵️', name: 'Semana da Investigação', desc: 'Vença com 2 ou 3 estrelas em Detetive, Batalha Naval, Barracas, Campo Minado, Nonograma e Interruptores.', games: ['detetive', 'naval', 'barracas', 'minado', 'nonograma', 'luzes'], min: 2, steps: [3, 6, 10] }
  ];
  const monday = () => { const x = new Date(); x.setHours(12, 0, 0, 0); x.setDate(x.getDate() - (x.getDay() + 6) % 7); return x; };
  const weekDays = () => U.range(7).map(i => { const x = monday(); x.setDate(x.getDate() + i); return CDL.dayKey(x); });
  const eventNow = () => { const k = Math.round(monday().getTime() / (7 * 864e5)); return EVENTS[((k % EVENTS.length) + EVENTS.length) % EVENTS.length]; };
  function winsOn(days) {
    const S = new Set(days), out = [];
    for (const id of order) for (const [k, v] of Object.entries((prog[id] || {}).wd || {})) { const [d, w] = k.split('|'); if (S.has(d) && /^[jd]-/.test(w)) out.push({ id, d, s: v % 10, t: Math.floor(v / 10) }); }
    return out;
  }
  const ringNow = () => Math.min(RING, winsOn([today()]).length);
  function evValue(E) {
    const L = winsOn(weekDays()).filter(w => (!E.games || E.games.includes(w.id)) && w.s >= (E.min || 1) && w.t >= (E.tier || 0));
    return E.distinct ? new Set(L.map(w => w.id)).size : L.length;
  }
  // pays the daily goal and event steps reached and not yet paid; returns what was just earned
  function grant() {
    const B = prog._ = prog._ || { lv: {}, ls: {}, dy: {} }, got = [];
    const pay = (k, v, html) => { const xp = B.xp || {}; if (xp[k] != null) return; const x = Math.min(v, room()); B.xp = { ...xp, [k]: x }; got.push(html + (x < v ? ' <small>(seu estoque de dicas está cheio)</small>' : '')); };
    if (ringNow() >= RING) pay(`ring-${today()}`, RING_XP, `<span aria-hidden="true">⭕</span> Meta do dia cumprida: <b>+${RING_XP / XP_PER_HINT} 💡</b>`);
    const E = eventNow(), v = evValue(E), wk = weekDays()[0];
    E.steps.forEach((goal, i) => { if (v >= goal) pay(`ev-${wk}-${i}`, EV_XP[i], `<span aria-hidden="true">${E.icon}</span> ${E.name}, etapa ${i + 1}: <b>+${EV_XP[i] / XP_PER_HINT} 💡</b>`); });
    if (got.length) saveProg();
    return got;
  }
  function ringSVG(n) {
    const R = 26, C = 2 * Math.PI * R, seg = C / RING;
    return `<svg class="ring" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="${R}" class="ring-bg"/>${U.range(RING).map(i => `<circle cx="32" cy="32" r="${R}" class="ring-s${i < n ? ' on' : ''}" stroke-dasharray="${seg - 5} ${C - seg + 5}" stroke-dashoffset="${-i * seg}" transform="rotate(-90 32 32)"/>`).join('')}<text x="32" y="33" text-anchor="middle" dominant-baseline="central">${n}/${RING}</text></svg>`;
  }
  function todayHTML() {
    const n = ringNow(), E = eventNow(), v = evValue(E), top = E.steps[E.steps.length - 1], w = wallet();
    const left = 7 - weekDays().indexOf(today());
    return `<aside class="today" aria-label="Hoje">
      <div class="tcard ring-c">${ringSVG(n)}<div><b>Meta do dia</b><span class="small muted">${n >= RING ? 'Cumprida! Volte amanhã para outra.' : RT.ring()}</span></div></div>
      <div class="tcard ev-c"><div class="ev-h"><span class="ev-i" aria-hidden="true">${E.icon}</span><div><b>${E.name}</b><span class="small muted">${E.desc} ${left === 1 ? 'Último dia!' : `Faltam ${left} dias.`}</span></div></div>
        <div class="ev-bar" role="img" aria-label="${v} de ${top}"><i style="width:${Math.min(100, v / top * 100)}%"></i>${E.steps.map((s, i) => `<span class="ev-m${v >= s ? ' on' : ''}" style="left:${s / top * 100}%">${v >= s ? '✓' : `+${EV_XP[i] / XP_PER_HINT}💡`}</span>`).join('')}</div><span class="small">${v} de ${top}</span></div>
      <div class="tcard bal-c"><b class="bal">💡 ${w.free}</b><span class="small muted">dicas disponíveis. Ganhe mais com fases novas (3★ vale mais), desafios do dia, baús e metas. Máximo de ${CAP}.</span></div></aside>`;
  }
  // achievements are derived from progress; cdl:ach remembers which ones the player has already been told about
  const achNow = () => CDL.achievements(prog, order, games, today());
  function newAch(silent) {
    const seen = new Set(Store.get('ach', [])), fresh = achNow().filter(a => a.done && !seen.has(a.id));
    if (fresh.length) Store.set('ach', [...seen, ...fresh.map(a => a.id)].sort());
    return silent ? [] : fresh;
  }
  const achLine = list => list.map(a => `<p class="ach-new"><span aria-hidden="true">${a.icon}</span> Nova conquista: <b>${a.name}</b></p>`).join('');
  function achHTML() {
    const A = achNow(), n = A.filter(a => a.done).length;
    return `<details class="band ach-band"><summary><h2>Conquistas <span class="muted small">${n} de ${A.length}</span></h2><span class="small ach-more">Ver todas</span></summary>
      <div class="achs">${A.map(a => `<div class="ach${a.done ? ' done' : ''}"><span class="ai" aria-hidden="true">${a.icon}</span><div><b>${a.name}</b><span class="small muted">${a.desc}</span>
        ${a.done ? '<span class="small ok">Conquistada ✓</span>' : `<div class="meter" role="img" aria-label="${a.cur} de ${a.goal}"><i style="width:${a.cur / a.goal * 100}%"></i></div><span class="small muted">${a.cur} de ${a.goal}</span>`}</div></div>`).join('')}</div></details>`;
  }
  let screen = 0; // bumped on every screen change, so a game still downloading does not take over a screen opened since
  // hold: a screen the router cannot redraw (a lesson, the tutorial), kept when the account brings progress
  let hold = false;
  // the game to scroll back to on the home screen (the last game page or game left)
  let homeFocus = '';
  // every screen starts without the menu bar; the menu screens put it back (nav)
  function leave() { screen++; hold = false; homeFocus = ''; app.onclick = null; document.body.dataset.screen = 'play'; if (session) { session.stop(); session = null; } }

  // the home score line: today's challenges, the streak, the hint balance
  function scoreHTML(done) {
    const k = streakNow(), w = wallet();
    return `<div class="score" role="group" aria-label="Seu placar">
      <div><span class="fig">${done}<small>/${order.length}</small></span><span class="lbl">desafios de hoje</span></div>
      <div><span class="fig">${k.current}</span><span class="lbl">${k.current === 1 ? 'dia seguido' : 'dias seguidos'}</span></div>
      <div><span class="fig">${w.free}</span><span class="lbl">${w.free === 1 ? 'dica' : 'dicas'}</span></div></div>`;
  }
  function streakHTML() {
    const k = streakNow();
    if (!k.current && !k.best) return '';
    const msg = k.current === 0 ? 'Faça um desafio do dia para começar uma sequência.' : k.doneToday ? 'Sequência garantida hoje. Volte amanhã!' : 'Faça um desafio hoje para manter a sequência.';
    return `<div class="streak${k.doneToday ? ' ok' : ''}"><span class="fire" aria-hidden="true">🔥</span><div><b>${k.current} ${k.current === 1 ? 'dia seguido' : 'dias seguidos'}</b><span class="small muted">${msg}${k.best > k.current ? ` Recorde: ${k.best}.` : ''} Um dia perdido por semana não quebra a sequência.</span></div></div>`;
  }
  // ---------- Menus: the bar, the game groups, the profile ----------
  // the home screen groups the games by kind, so it is a few short rows instead of one long list; every game is in
  // exactly one group (tests/unit.mjs checks it)
  const CATS = [
    { id: 'numeros', name: 'Números', desc: 'Somas, contas e algarismos que não se repetem.', ids: ['sudoku', 'kakuro', 'contas'] },
    { id: 'grade', name: 'Grade e posição', desc: 'Onde fica cada peça: linhas, colunas e regiões.', ids: ['rainhas', 'sollua', 'barracas', 'naval', 'nonograma', 'minado', 'shikaku', 'detetive'] },
    { id: 'caminhos', name: 'Caminhos e peças', desc: 'Ligar, mover e acender.', ids: ['caminho', 'setas', 'pontes', 'luzes'] },
    { id: 'palavras', name: 'Palavras', desc: 'Vocabulário, dicas e letras.', ids: ['cruzadas', 'criptograma', 'conexoes', 'quentefrio', 'oculta', 'letras'] }
  ];
  CDL.cats = CATS;
  const SVG = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const NAV = [
    ['inicio', 'Início', SVG('<path d="M3 11 12 4l9 7"/><path d="M5 10v10h14V10"/>')],
    ['desafios', 'Desafios', SVG('<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>')],
    ['ranking', 'Ranking', SVG('<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4"/>')],
    ['regras', 'Regras', SVG('<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 21V5M9 7h6"/>')]
  ];
  // the player's name and avatar colour (Store 'me', synced with the account) and the theme (this device only)
  const COLORS = ['#2453c9', '#c93c1b', '#0a7f73', '#9c36b5', '#b35c00', '#2b8a3e'];
  const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
  const cleanName = v => String(v).normalize('NFC').replace(/[\u0000-\u001f\u007f-\u009f​-‏‪-‮⁦-⁩]/g, '').trim().replace(/\s+/g, ' ').slice(0, 24);
  const meNow = () => { const m = Store.get('me', {}); return { name: isObj(m) && typeof m.name === 'string' ? cleanName(m.name) : '', color: isObj(m) && COLORS.includes(m.color) ? m.color : COLORS[0] }; };
  const themeNow = () => { const t = Store.get('~theme', 'auto'); return t === 'light' || t === 'dark' ? t : 'auto'; };
  const applyTheme = t => { if (t === 'light' || t === 'dark') document.documentElement.dataset.theme = t; else delete document.documentElement.dataset.theme; };
  applyTheme(themeNow());
  function avatarHTML(size) {
    const me = meNow(), u = CDL.cloud && CDL.cloud.user, pic = u && typeof u.photoURL === 'string' && /^https:\/\//.test(u.photoURL) ? u.photoURL : '';
    const name = me.name || (u && (u.displayName || u.email)) || '';
    return `<span class="av av-${size}" style="--av:${me.color}" aria-hidden="true">${pic ? `<img src="${U.esc(pic)}" alt="" referrerpolicy="no-referrer">` : U.esc((name.trim()[0] || '?').toUpperCase())}</span>`;
  }
  // the bar: on top on wide screens, at the bottom on phones; hidden while playing (each game has its own way back)
  const navEl = document.getElementById('nav');
  let navCur = '';
  function nav(cur) {
    navCur = cur; document.body.dataset.screen = 'menu';
    if (!navEl) return;
    const d = today(), pend = order.filter(id => !gp(id).dy[d]).length;
    navEl.innerHTML = `<a class="nb-brand" href="#inicio">Quebra-Cuca</a><div class="nb-items">${NAV.map(([h, label, ic]) => `<a href="#${h}" class="nb-i"${cur === h ? ' aria-current="page"' : ''}>${ic}<span>${label}</span>${h === 'desafios' && pend ? `<b class="nb-n" title="${pend} por fazer hoje">${pend}</b>` : ''}</a>`).join('')}<a href="#perfil" class="nb-i nb-me"${cur === 'perfil' ? ' aria-current="page"' : ''}>${avatarHTML('sm')}<span>Perfil</span></a></div>`;
  }
  CDL.onAccount = () => { if (document.body.dataset.screen === 'menu') nav(navCur); };
  function gameCard(id) {
    const g = games[id], nx = jNext(id), fresh = !tutDone(id), old = fresh && hasProg(id);
    return `<article class="gcard${fresh ? ' fresh' : ''}" data-acc="${g.accent}" data-id="${id}"><a href="#${id}" class="gl"><div class="cover">${(CDL.covers || {})[id] || ''}<i class="tape"></i>${!fresh && (eventNow().games || []).includes(id) ? `<span class="badge-ev">${eventNow().icon} Evento</span>` : ''}${fresh ? `<span class="badge-new">${old ? 'Tutorial' : 'Novo'}</span>` : ''}</div><div class="gt"><h3>${g.name}</h3><p>${g.tagline}</p></div></a>
      <div class="row-btns">${fresh ? `<button type="button" class="btn pri" data-learn="${id}">${old ? 'Fazer o tutorial' : 'Aprender a jogar'}</button><span class="small muted">≈ 2 min</span>`
        : `<button type="button" class="btn pri" data-next="${id}">Jogar · Fase ${nx + 1}</button><a class="btn" href="#${id}">Abrir</a>`}</div></article>`;
  }
  // games already started first, in each group
  const byUse = ids => [...ids.filter(id => tutDone(id) || hasProg(id)), ...ids.filter(id => !tutDone(id) && !hasProg(id))];
  function bindCards() {
    app.querySelectorAll('[data-next]').forEach(b => b.onclick = () => start(b.dataset.next, 'journey', 0, jNext(b.dataset.next), undefined, '#inicio'));
    app.querySelectorAll('[data-learn]').forEach(b => b.onclick = () => learn(b.dataset.learn));
  }
  // ---------- Home ----------
  function home() {
    const focus = homeFocus; leave(); setAcc(null); nav('inicio');
    const last = Store.get('last', null); const lg = last && games[last.g];
    const d = today(), me = meNow(), started = order.some(id => tutDone(id));
    const cat0 = Store.get('~cat', ''), cat = CATS.some(c => c.id === cat0) ? cat0 : '';
    const done = order.filter(id => gp(id).dy[d]).length;
    app.innerHTML = `
      <header class="hero band">
        <div class="hero-t">
          ${me.name ? '<p class="brand">Quebra-Cuca</p>' : ''}
          <h1>${me.name ? `Olá, ${U.esc(me.name)}!` : 'Quebra-Cuca'}</h1>
          <p class="lead">${cap(NUM[order.length] || String(order.length))} jogos de lógica com fases sem fim, grátis e sem anúncios. Cada jogo começa com um tutorial de três passos.</p>
          ${started ? scoreHTML(done) : ''}
          <div class="row-btns">${lg ? `<button type="button" class="btn pri big" id="cont">Continuar ${lg.name}: ${U.esc(last.label)}</button>` : ''}<a class="btn big" href="#desafios">Desafios de hoje: ${done} de ${order.length}</a></div>
        </div>
        ${started ? todayHTML() : ''}
      </header>
      <section class="band games-s" aria-labelledby="h-games">
        <div class="games-h"><h2 id="h-games">${order.length} jogos</h2>
          <div class="cats" role="group" aria-label="Tipos de jogo">${[['', 'Todos'], ...CATS.map(c => [c.id, c.name])].map(([k, n]) => `<button type="button" class="chip" data-cat="${k}" aria-pressed="${k === cat}">${n}</button>`).join('')}</div></div>
        ${(cat ? CATS.filter(c => c.id === cat) : CATS).map(c => `<section class="cat" aria-labelledby="h-${c.id}"><div class="cat-h"><h3 id="h-${c.id}">${c.name} <span class="muted small">${c.ids.length} jogos</span></h3><p class="small muted">${c.desc}</p></div>
          <div class="games${cat ? '' : ' row'}">${byUse(c.ids).map(gameCard).join('')}</div></section>`).join('')}
      </section>`;
    const c = $('#cont'); if (c) c.onclick = () => start(last.g, last.mode, last.t, last.l, last.seed, '#inicio');
    app.querySelectorAll('[data-cat]').forEach(b => b.onclick = () => { Store.set('~cat', b.dataset.cat); home(); const h = $('#h-games'); if (h) h.scrollIntoView({ block: 'start' }); });
    bindCards();
    // back from a game: its card, in the group the player was looking at
    const fc = focus && app.querySelector(`.gcard[data-id="${focus}"]`);
    if (fc) fc.scrollIntoView({ block: 'center' }); else scrollTo(0, 0);
  }
  // ---------- Daily challenges ----------
  function dailies() {
    leave(); setAcc(null); nav('desafios');
    const d = today();
    app.innerHTML = `<section class="band daily" aria-labelledby="h-daily">
        <div class="daily-h"><div><h1 id="h-daily">Desafios de hoje</h1><p class="small muted">${new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })}. Um por jogo, dificuldade média. Em cada jogo, o tutorial vem antes da primeira partida.</p></div><div class="daily-side">${streakHTML()}</div></div>
        ${scoreHTML(order.filter(id => gp(id).dy[d]).length)}
        ${CATS.map(c => `<h2 class="h3">${c.name}</h2><div class="drows">${c.ids.map(id => { const g = games[id], ok = gp(id).dy[d], fresh = !tutDone(id); return `<button type="button" class="trow" data-acc="${g.accent}" data-daily="${id}"><span class="mini">${g.thumb}</span><span class="tn">${g.name}</span><span class="${ok ? 'ok' : 'go'}">${fresh ? (hasProg(id) ? 'Tutorial + jogar' : 'Aprender + jogar') : ok ? `Feito ${stars(ok.s)}` : 'Jogar'}</span></button>`; }).join('')}</div>`).join('')}
      </section>`;
    app.querySelectorAll('[data-daily]').forEach(b => b.onclick = () => start(b.dataset.daily, 'daily', 2, 0, undefined, '#desafios'));
    scrollTo(0, 0);
  }
  // ---------- Profile ----------
  function profile() {
    leave(); setAcc(null); nav('perfil');
    const me = meNow(), u = CDL.cloud && CDL.cloud.user, th = themeNow(), R = Store.get('rank', null), nick = isObj(R) && typeof R.nick === 'string' ? R.nick : '';
    const wins = order.reduce((a, id) => a + Object.keys(gp(id).lv).length, 0), A = achNow();
    app.innerHTML = `<div class="band prof">
      <header class="prof-h">${avatarHTML('lg')}<div><h1>${me.name ? U.esc(me.name) : 'Seu perfil'}</h1><p class="muted">Seu placar, seu nome e suas preferências.</p></div></header>
      <div class="score" role="group" aria-label="Seu placar"><div><span class="fig">${wins}</span><span class="lbl">${wins === 1 ? 'fase vencida' : 'fases vencidas'}</span></div><div><span class="fig">${A.filter(a => a.done).length}<small>/${A.length}</small></span><span class="lbl">conquistas</span></div><div><span class="fig">${streakNow().best}</span><span class="lbl">dias seguidos, recorde</span></div></div>
      <div class="pgrid">
      <section class="pcard"><h2>Conta</h2>${CDL.cloud ? '<div class="acct" id="acct"></div>' : '<p class="muted">As contas não estão ativas nesta versão do site. O progresso fica salvo neste navegador.</p>'}</section>
      <section class="pcard"><h2>Nome e avatar</h2><form id="me-f" class="me-f"><label>Como quer ser chamado<input name="name" maxlength="24" value="${U.esc(me.name)}" autocomplete="given-name"></label>
        <fieldset class="sws"><legend>Cor do avatar</legend>${COLORS.map((c, i) => `<label class="sw" style="--av:${c}"><input type="radio" name="color" value="${c}"${c === me.color ? ' checked' : ''}><span class="sr">Cor ${i + 1}</span></label>`).join('')}</fieldset>
        <p class="small muted">${u && u.photoURL ? 'A foto vem da sua conta Google.' : 'Entrando com uma conta Google, a foto dela aparece no avatar.'} O nome aparece só para você; no ranking vale o apelido.</p>
        <div class="row-btns"><button type="submit" class="btn pri">Salvar</button><span class="small me-msg" aria-live="polite"></span></div></form></section>
      <section class="pcard"><h2>Aparência</h2><fieldset class="seg"><legend>Tema</legend>${[['auto', 'Automático'], ['light', 'Claro'], ['dark', 'Escuro']].map(([k, n]) => `<label><input type="radio" name="theme" value="${k}"${k === th ? ' checked' : ''}><span>${n}</span></label>`).join('')}</fieldset><p class="small muted">Automático usa o visual escuro do fliperama; escolha Claro para o papel lilás. Vale só neste aparelho.</p></section>
      <section class="pcard"><h2>Ranking</h2><p>${nick ? `Você participa como <b>${U.esc(nick)}</b>.` : 'Você não participa. Participar é opcional: só o apelido e os pontos aparecem para os outros.'}</p><a class="btn" href="#ranking">${nick ? 'Mudar apelido ou sair' : 'Participar do ranking'}</a></section>
      </div></div>${achHTML()}`;
    if (CDL.cloud) CDL.cloud.mount($('#acct'));
    app.querySelectorAll('input[name=theme]').forEach(r => r.onchange = () => { Store.set('~theme', r.value); applyTheme(r.value); });
    const f = $('#me-f');
    f.querySelectorAll('input[name=color]').forEach(r => r.onchange = () => { Store.set('me', { ...meNow(), color: r.value }); profile(); });
    f.onsubmit = e => { e.preventDefault(); Store.set('me', { name: cleanName(f.name.value), color: meNow().color }); profile(); const m = app.querySelector('.me-msg'); if (m) m.textContent = 'Salvo.'; };
    scrollTo(0, 0);
  }

  // ---------- Game page ----------
  // the game's page, in three tabs: the journey (#id), the classic levels and relax (#id/fases), the school (#id/escola)
  const TABS = [['', 'Jornada'], ['fases', 'Fases clássicas'], ['escola', 'Escola']];
  function hub(id, tab = '') {
    leave(); homeFocus = id; const g = games[id]; setAcc(g); nav('inicio'); const P = gp(id), on = tutDone(id) || hasProg(id);
    const body = {
      '': () => on ? statsHTML(id) + jBoxHTML(id, false) : `<section class="band"><p class="muted">A jornada abre depois do tutorial: são fases sem fim, cada uma um pouco mais difícil.</p></section>`,
      fases: () => `<section class="band"><h2>Por dificuldade</h2><p class="muted">Níveis sem fim em cada dificuldade, para treinar o que quiser. ${RT.practice(g.tiers[RU.practiceTier].name)}</p>
        ${g.tiers.map((T, t) => {
          const open = tierOpen(id, t), L = g.lessons.find(x => x.id === T.lesson), p0 = Math.floor(firstOpen(id, t) / LEVELS) * LEVELS, nd = doneIn(id, t);
          return `<div class="tier${open ? '' : ' locked'}"><div class="tier-h"><h3>${T.name} <span class="muted small">${nd} ${nd === 1 ? 'resolvido' : 'resolvidos'}${p0 ? ` · níveis ${p0 + 1} a ${p0 + LEVELS}` : ''}</span></h3><p class="small muted">${T.desc}${L ? ` Lição: <a href="#" data-lsid="${L.id}">${L.title}</a>.` : ''}${open ? '' : ` Resolva ${UNLOCK} níveis de ${g.tiers[t - 1].name} para abrir.`}</p></div>
          <div class="levels">${U.range(LEVELS).map(i => p0 + i).map(l => { const r = P.lv[`${t}-${l}`], o = lvlOpen(id, t, l); return `<button type="button" class="lv${r ? ' done' : ''}" data-t="${t}" data-l="${l}" ${o ? '' : 'disabled'} aria-label="Nível ${l + 1}${r ? ', ' + r.s + ' estrelas' : ''}">${l + 1}${r ? stars(r.s) : ''}</button>`; }).join('')}</div></div>`;
        }).join('')}
      </section>
      <section class="band"><h2>Modo relax</h2><p class="muted">${RT.relax()}</p>
        <div class="row-btns">${g.tiers.map((T, t) => `<button type="button" class="btn" data-free="${t}"${relaxOpen(id, t) ? '' : ` disabled title="Abre com ${UNLOCK} níveis de ${g.tiers[Math.max(0, t - 1)].name} ou na jornada"`}>${T.name}</button>`).join('')}</div>
      </section>`,
      escola: () => `<section class="band"><h2>Escola <span class="muted small">${Object.keys(P.ls).length} de ${g.lessons.length} lições</span></h2><p class="muted">Comece pelas regras. Cada lição termina com um botão para praticar.</p>
        <div class="lessons">${g.lessons.map((L, k) => `<button type="button" class="lcard${P.ls[L.id] ? ' done' : ''}" data-ls="${k}"><span class="n">${k + 1}</span><span>${L.title}<small>${g.tiers[L.tier].name}</small></span>${P.ls[L.id] ? '<span class="ok">✓</span>' : ''}</button>`).join('')}</div></section>`
    };
    app.innerHTML = `
      <header class="band hub-h"><div class="hub-nav"><a href="#inicio" class="back">← Início</a><a href="#ranking/${id}" class="back">🏆 Ranking</a></div><div class="hub-t"><div class="thumb">${g.thumb}</div><div><h1>${g.name}</h1><p class="lead">${g.tagline}</p></div></div>
        <nav class="htabs" aria-label="Seções de ${g.name}">${TABS.map(([k, n]) => `<a href="#${id}${k ? '/' + k : ''}"${k === tab ? ' aria-current="page"' : ''}>${n}</a>`).join('')}</nav></header>
      ${tutDone(id) ? '' : `<section class="band learn-c"><h2>${hasProg(id) ? `Falta o tutorial de ${g.name}` : `Primeira vez em ${g.name}?`}</h2><p>${hasProg(id) ? 'Todo jogador vê o tutorial uma vez: as regras, como vencer e uma partida de treino. Se já souber jogar, é só pular. Depois, o jogo segue de onde você parou.' : 'Em 3 passos rápidos: as regras, como vencer e uma partida de treino com dicas.'}</p><div class="row-btns"><button type="button" class="btn pri big" data-learn>${hasProg(id) ? 'Fazer o tutorial' : 'Aprender a jogar'}</button></div></section>`}
      ${body[tab]()}`;
    app.onclick = e => {
      if (e.target.closest('[data-learn]')) return learn(id);
      if (e.target.closest('[data-jall]')) { const b = $('.jbox'); b.outerHTML = jBoxHTML(id, true); return; }
      const jn = e.target.closest('[data-j]'); if (jn) return start(id, 'journey', 0, +jn.dataset.j);
      const ls = e.target.closest('[data-ls]'), lsid = e.target.closest('[data-lsid]'), lv = e.target.closest('[data-l]'), fr = e.target.closest('[data-free]'), dy = e.target.closest('[data-daily]');
      if (ls || lsid) { e.preventDefault(); lesson(id, ls ? +ls.dataset.ls : g.lessons.findIndex(x => x.id === lsid.dataset.lsid)); }
      else if (lv) start(id, 'track', +lv.dataset.t, +lv.dataset.l);
      else if (fr) start(id, 'free', +fr.dataset.free, 0, Date.now() >>> 0);
      else if (dy) start(id, 'daily', 2, 0);
    };
    scrollTo(0, 0);
  }

  // per-game numbers: they live on the game page, not on the home screen
  function statsHTML(id) {
    const g = games[id], P = gp(id), n = jNext(id), inCh = n % CH, d = today(), k = streakNow();
    const st = Object.values(P.lv).reduce((a, r) => a + r.s, 0);
    const tierOf = (k, r) => k.startsWith('j-') ? r.d : +k.split('-')[0];
    const best = g.tiers.map((T, t) => { const ts = Object.entries(P.lv).filter(([k, r]) => tierOf(k, r) === t).map(([, r]) => r.t); return ts.length ? `<li><span>${T.name}</span><b>${fmt(Math.min(...ts))}</b></li>` : ''; }).join('');
    const week = U.range(7).map(i => { const x = new Date(); x.setDate(x.getDate() - 6 + i); const key = CDL.dayKey(x); return `<i class="${P.dy[key] ? 'on' : ''}" title="${x.toLocaleDateString('pt-BR', { weekday: 'short', day: 'numeric' })}"></i>`; }).join('');
    const nDays = U.range(7).filter(i => { const x = new Date(); x.setDate(x.getDate() - i); return P.dy[CDL.dayKey(x)]; }).length;
    return `<section class="band stats" aria-labelledby="h-stats"><h2 id="h-stats">Seu progresso</h2><div class="stat-row">
      <div class="stat"><b>${n} <small>${n === 1 ? 'fase' : 'fases'}</small></b><span>na jornada, capítulo ${Math.floor(n / CH) + 1}</span><div class="meter" role="img" aria-label="${inCh} de ${CH} fases até o próximo baú"><i style="width:${inCh / CH * 100}%"></i></div><span class="small muted">🎁 Baú em ${CH - inCh} ${CH - inCh === 1 ? 'fase' : 'fases'}</span></div>
      <div class="stat"><b>${st}</b><span>estrelas</span></div>
      <div class="stat"><span>Melhor tempo</span>${best ? `<ul class="best">${best}</ul>` : '<span class="small muted">Resolva uma fase para registrar.</span>'}</div>
      <div class="stat"><span>Desafio do dia</span><b class="dstat">${P.dy[d] ? 'Hoje: feito ✓' : 'Hoje: pendente'}</b><div class="week" role="img" aria-label="${nDays} de 7 desafios nos últimos 7 dias">${week}</div>${k.current ? `<span class="small muted">🔥 ${k.current} ${k.current === 1 ? 'dia seguido' : 'dias seguidos'} no app</span>` : ''}</div>
    </div><div class="row-btns"><button type="button" class="btn pri" data-daily>Desafio do dia (${g.tiers[2].name})${P.dy[d] ? ' ✓' : ''}</button><button type="button" class="btn" data-j="${n}">Jogar a fase ${n + 1}</button></div></section>`;
  }
  // the journey map: a winding path of phases, from a few behind the current one to a few ahead
  const JX = [50, 72, 82, 72, 50, 28, 18, 28];
  function jBoxHTML(id, all) {
    const P = gp(id), cur = jNext(id), a = all ? 0 : Math.max(0, cur - 4), b = cur + 6;
    let y = 30, html = '', pts = [];
    for (let n = a; n <= b; n++) {
      if (n % CH === 0) { html += `<p class="jcap" style="top:${y - 6}px">Capítulo ${n / CH + 1} · ${(I0 => tierName(games[id], I0.t, I0.k))(jInfo(id, n + 1))}${gateOpen(id, n) ? '' : ` · 🔒 ${GATE}★ no anterior`}</p>`; y += 50; }
      const I = jInfo(id, n), r = jRec(id, n), x = JX[n % JX.length], st = r ? 'done' : n === cur ? 'cur' : 'lock', K = KIND[I.kind];
      const got = (P.xp || {})[`cap-${n}`];
      pts.push([x, y]);
      html += `<button type="button" class="jn ${st}${I.kind ? ' ' + I.kind : ''}" style="left:${x}%;top:${y}px" data-j="${n}" ${st === 'lock' ? 'disabled' : ''} aria-label="Fase ${n + 1}, ${tierName(games[id], I.t, I.k)}${K ? ', ' + K[1] : ''}${r ? `, ${r.s} estrelas` : n === cur ? ', a próxima' : ''}${I.chest ? got ? ', baú aberto' : ', com baú' : ''}"><b>${n + 1}</b>${r ? stars(r.s) : ''}${K ? `<span class="jt" aria-hidden="true">${K[0]}</span>` : ''}${I.chest ? `<span class="jc" aria-hidden="true">${got ? '✅' : '🎁'}</span>` : ''}</button>`;
      y += 86;
    }
    const path = (list, from, to) => list.slice(from, to + 1).map(([x, yy], i, L) => i ? `C${L[i - 1][0]} ${L[i - 1][1] + 43} ${x} ${yy - 43} ${x} ${yy}` : `M${x} ${yy}`).join(' ');
    const ci = Math.max(0, cur - a);
    return `<section class="band jbox" aria-labelledby="h-jor"><h2 id="h-jor">Jornada <span class="muted small">fase ${cur + 1} · capítulo ${Math.floor(cur / CH) + 1}</span></h2>
      <p class="muted">${RT.journey()}</p>
      <div class="row-btns"><button type="button" class="btn pri big" data-j="${cur}">Jogar a fase ${cur + 1}</button>${a > 0 ? '<button type="button" class="btn ghost" data-jall>Ver fases anteriores</button>' : ''}</div>
      <div class="jmap" style="height:${y - 30}px"><svg viewBox="0 0 100 ${y - 30}" preserveAspectRatio="none" aria-hidden="true"><path d="${path(pts, ci, pts.length - 1)}" class="jp-todo"/><path d="${path(pts, 0, ci)}" class="jp-done"/></svg>${html}</div></section>`;
  }

  // ---------- First time in a game: rules, how to win, then a guided practice game ----------
  // dest is where the player was heading (a level, the daily challenge, a friend's challenge) or { hub: 1 }
  const destLabel = (g, d) => d.hub ? `Ir para ${g.name}` : d.vs ? 'Aceitar o desafio do amigo' : d.mode === 'daily' ? 'Ir para o Desafio do dia' : d.mode === 'track' ? `Jogar ${g.tiers[d.t].name} ${d.l + 1}` : d.mode === 'journey' ? `Jogar a fase ${d.l + 1}` : `Jogar (${g.tiers[d.t].name})`;
  function goDest(id, d) {
    if (d.hub) { if (location.hash === '#' + id) route(); else location.hash = id; return; }
    start(id, d.mode, d.t, d.l, d.seed, d.from, d.vs);
  }
  function learn(id) { if (location.hash !== '#' + id) history.pushState(null, '', '#' + id); firstRun(id, { hub: 1 }); }
  function firstRun(id, dest) {
    leave(); hold = true; const g = games[id], L0 = g.lessons[0].pages[0]; let step = 0;
    const after = dest.vs ? 'o desafio do seu amigo' : dest.mode === 'daily' ? 'o Desafio do dia' : '';
    const draw = () => {
      const body = step === 0 ? `${L0.html}<div class="lfig"></div><div class="ltry"></div>`
        : `<div class="win-box"><span class="trophy" aria-hidden="true">🏆</span><p>${g.win || g.tagline}</p></div>
          <p><b>Estrelas:</b> ${RT.stars()}.</p><p><b>Dicas:</b> ${RT.help()} ${RT.wallet()} <a href="#regras">Todas as regras</a>.</p>
          <p>Agora vem uma <b>partida de treino</b>, a mais fácil. Se travar, toque em <b>Dica</b>: ela mostra onde olhar e explica o porquê.</p>${after ? `<p class="small muted">Depois do treino, vamos para ${after}.</p>` : ''}`;
      app.innerHTML = `<div class="band lesson tut"><a href="#${id}" class="back">← ${g.name}</a><p class="brand" aria-live="polite">Tutorial · passo ${step + 1} de 3</p><h1 tabindex="-1">${step ? 'Como vencer' : `Como jogar ${g.name}`}</h1>
        <div class="dots" aria-hidden="true">${[0, 1, 2].map(i => `<i class="${i === step ? 'on' : ''}"></i>`).join('')}</div>
        <div class="lbody">${body}</div>
        <div class="row-btns tut-btns">${step ? '<button type="button" class="btn" id="prev">Anterior</button>' : ''}<button type="button" class="btn pri" id="next">${step ? 'Jogar o treino' : 'Próximo'}</button><button type="button" class="btn ghost" id="skip">Já sei jogar</button></div></div>`;
      if (!step && L0.render) L0.render($('.lfig'));
      if (!step) gate(L0, $('.ltry'), ['#next'], 'tut-' + id);
      $('#next').onclick = () => { if (step) start(id, 'track', 0, 0, undefined, dest.from, null, { tut: dest }); else { step++; draw(); } };
      const pv = $('#prev'); if (pv) pv.onclick = () => { step--; draw(); };
      $('#skip').onclick = () => { gp(id).tu = 2; saveProg(); goDest(id, dest); };
      scrollTo(0, 0); $('h1').focus({ preventScroll: true });
    };
    setAcc(g); draw();
  }

  // a page with an exercise (CDL.drill) keeps its way forward closed until the player solves it, once per visit
  const solvedTry = new Set();
  function gate(p, box, sel, key) {
    if (!p.try || !box) return;
    const bs = sel.map(q => $(q)).filter(Boolean), open = () => { solvedTry.add(key); bs.forEach(b => { b.disabled = false; b.title = ''; }); };
    if (!solvedTry.has(key)) bs.forEach(b => { b.disabled = true; b.title = 'Resolva o exercício para seguir'; });
    const my = screen; loadScript('js/drill.js').then(() => { if (my === screen) CDL.drill(box, p.try, open); }, () => open());
  }
  // ---------- Lesson ----------
  function lesson(id, k) {
    leave(); hold = true; const g = games[id], L = g.lessons[k]; let page = 0;
    const draw = () => {
      const p = L.pages[page], last = page === L.pages.length - 1;
      app.innerHTML = `<div class="band lesson"><a href="#${id}/escola" class="back">← ${g.name}</a><p class="brand">Lição ${k + 1} de ${g.lessons.length}</p><h1>${L.title}</h1>
        <div class="dots">${L.pages.map((_, i) => `<i class="${i === page ? 'on' : ''}"></i>`).join('')}</div>
        <div class="lbody">${p.html}<div class="lfig"></div><div class="ltry"></div></div>
        <div class="row-btns">${page ? '<button type="button" class="btn" id="prev">Anterior</button>' : ''}${last ? `<button type="button" class="btn pri" id="fin">Concluir e praticar</button>${k < g.lessons.length - 1 ? '<button type="button" class="btn" id="nextL">Próxima lição</button>' : ''}` : '<button type="button" class="btn pri" id="next">Próxima</button>'}</div></div>`;
      if (p.render) p.render($('.lfig'));
      gate(p, $('.ltry'), ['#next', '#fin', '#nextL'], `${id}-${k}-${page}`);
      const on = (s, f) => { const b = $(s); if (b) b.onclick = f; };
      on('#prev', () => { page--; draw(); }); on('#next', () => { page++; draw(); });
      const mark = () => { gp(id).ls[L.id] = 1; saveProg(); newAch().forEach(a => toast(`${a.icon} Nova conquista: <b>${a.name}</b>`)); };
      on('#fin', () => { mark(); start(id, 'free', L.tier, 0, Date.now() >>> 0, `#${id}/escola`); });
      on('#nextL', () => { mark(); lesson(id, k + 1); });
      scrollTo(0, 0);
    };
    setAcc(g); draw();
  }

  // ---------- Play ----------
  // vs: a friend's result from a challenge link ({ time, s }), to compare on the win dialog
  // opt.tut: this is the first-time practice game; it holds where the player goes next
  // data files a game declares in `need`, loaded once, in order
  const loaded = {};
  const loadScript = src => loaded[src] || (loaded[src] = new Promise((res, rej) => {
    const el = document.createElement('script'); el.src = src; el.onload = res; el.onerror = () => { delete loaded[src]; rej(new Error(src)); }; document.head.appendChild(el);
  }));
  const chain = list => (list || []).reduce((p, src) => p.then(() => loadScript(src)), Promise.resolve());
  const needs = g => chain(g.need);
  // a game's code (catalogue `src`) loads the first time the player opens it; the home screen only has the catalogue
  const loadGame = id => chain(games[id].src).then(() => { if (!games[id].play) throw new Error(id); });
  const lazy = fn => (id, ...a) => {
    if (games[id].play) return fn(id, ...a);
    leave(); const my = screen; setAcc(games[id]);
    app.innerHTML = `<div class="band"><p class="muted">Abrindo ${games[id].name}…</p></div>`;
    loadGame(id).then(() => { if (my === screen) fn(id, ...a); },
      () => { if (my === screen) app.innerHTML = `<div class="band"><p>Não consegui carregar o jogo. Verifique a conexão. <a href="#inicio">Voltar ao início</a></p></div>`; });
  };
  hub = lazy(hub); firstRun = lazy(firstRun); lesson = lazy(lesson); start = lazy(start);
  // pointing at or focusing a game on the home screen starts downloading it, so it usually opens at once
  const warm = e => { const el = e.target.closest && e.target.closest('.gcard[data-id], [data-daily]'); const id = el && (el.dataset.id || el.dataset.daily); if (id && games[id] && !games[id].play) loadGame(id).catch(() => { }); };
  document.addEventListener('pointerover', warm, { passive: true }); document.addEventListener('focusin', warm);
  let startRun = 0; // a newer start() cancels an older one still waiting for its data
  // Word games (g.answer) avoid the answers of the player's last puzzles of that game (g.recent, 20 by default):
  // Quente ou Frio would otherwise bring back a word just played, and a crossword the same words phase after phase.
  // Games with board codes (g.code/g.decode, the crossword) leave those words out while building the board; the code
  // is kept to reopen the board and goes in the challenge link, so a friend gets the very same board. The others
  // draw the seed again (seed:n1, seed:n2...) until the answers are new, or the attempt repeating least wins; that
  // seed is kept and goes in the link. The daily challenge, challenge links and the tutorial keep their own seed:
  // everyone must get the same board there. History: Store 'rw' = { game: { h: [[answers] newest first], u: { board: { s | c } } } }
  const RW = { recent: 20, boards: 40, tries: 30 };
  function fresh(g, t, sk, s0, fixed, code) {
    if (code && g.decode) try { return [g.decode(t, code), s0, code]; } catch (e) { /* a broken code: the seed's own board */ }
    if (fixed || !g.answer) { const pz = g.generate(t, U.rng(s0)); return [pz, s0, g.code ? g.code(pz) : '']; }
    const all = Store.get('rw', {}), raw = isObj(all) && isObj(all[g.id]) ? all[g.id] : {}, keep = g.recent || RW.recent;
    const R = {
      h: (Array.isArray(raw.h) ? raw.h : []).filter(a => Array.isArray(a) && a.every(x => typeof x === 'string')).slice(0, keep),
      u: Object.fromEntries(Object.entries(isObj(raw.u) ? raw.u : {}).filter(([, v]) => isObj(v) && (Number.isInteger(v.s) || typeof v.c === 'string')))
    };
    const was = R.u[sk];
    if (was) try {
      if (typeof was.c === 'string' && g.decode) return [g.decode(t, was.c), s0, was.c];
      if (Number.isInteger(was.s)) return [g.generate(t, U.rng(was.s >>> 0)), was.s >>> 0, ''];
    } catch (e) { /* drawn again below */ }
    const recent = new Set(R.h.flat());
    let best;
    if (g.decode) { const pz = g.generate(t, U.rng(s0), { avoid: recent }); best = { pz, sn: s0, c: g.code(pz) }; }
    else for (let n = 0; n < RW.tries; n++) {
      const sn = n ? U.hashStr(`${s0}:n${n}`) : s0, pz = g.generate(t, U.rng(sn));
      const rep = g.answer(pz).filter(a => recent.has(String(a))).length;
      if (!best || rep < best.rep) best = { pz, sn, rep, c: '' };
      if (!rep) break;
    }
    R.h = [g.answer(best.pz).map(String), ...R.h].slice(0, keep);
    R.u = Object.fromEntries([[sk, best.c ? { c: best.c } : { s: best.sn }], ...Object.entries(R.u).filter(([k]) => k !== sk)].slice(0, RW.boards));
    Store.set('rw', { ...(isObj(all) ? all : {}), [g.id]: R });
    return [best.pz, best.sn, best.c];
  }
  function start(id, mode, t, l, seed, from, vs, opt = {}) {
    if (!opt.tut && !tutDone(id)) return firstRun(id, { mode, t, l, seed, from, vs });
    // only what the player could open from the screens: a phase or level edited into "Continuar" (or any other way
    // in) is not a shortcut past the locks
    const I = Number.isInteger, tiers = games[id].tiers.length;
    const reach = { journey: () => I(l) && l >= 0 && l <= jNext(id), track: () => I(t) && t >= 0 && t < tiers && I(l) && l >= 0 && !!lvlOpen(id, t, l),
      daily: () => true, free: () => I(t) && t >= 0 && t < tiers };
    if (!opt.tut && !(reach[mode] && reach[mode]())) return hub(id, 'fases');
    // where the back arrow leads (from): the screen the game was opened from, else the game page's tab of this mode
    const tut = opt.tut, g = games[id], backTo = from || `#${id}${mode === 'track' || mode === 'free' ? '/fases' : ''}`;
    const backName = { '#inicio': 'Início', '#desafios': 'Desafios' }[backTo] || g.name;
    // a new chapter opens with GATE stars in the previous one; replays (new puzzles each time) can raise them
    if (mode === 'journey' && !gateOpen(id, l)) {
      const c = l / CH - 1, have = chStars(id, c), low = U.range(CH).map(i => c * CH + i).sort((a, b) => jRec(id, a).s - jRec(id, b).s)[0];
      return modal(`<h2>Capítulo ${c + 2} trancado</h2><p>Você tem <b>${have} de ${CH * 3} ★</b> no capítulo ${c + 1}. Para abrir o próximo, são precisas <b>${GATE}</b>.</p><p class="small muted">Jogue de novo uma fase com menos estrelas: cada repetição é um quebra-cabeça novo, do mesmo tamanho.</p>`,
        [{ label: 'Agora não' }, { label: `Jogar a fase ${low + 1} de novo`, primary: true, fn: () => start(id, 'journey', 0, low, undefined, from) }]);
    }
    leave(); homeFocus = id; setAcc(g); const P0 = gp(id);
    const J = mode === 'journey' ? jInfo(id, l) : null; if (J) t = J.t; const k = J ? J.k : 0;
    const key = mode === 'journey' ? `j-${l}` : mode === 'track' ? `${t}-${l}` : mode === 'daily' ? `d-${today()}` : `f-${seed}`;
    // a phase or level already won comes back as a new puzzle of the same size: knowing the answer is no way to stars
    const rc = (J || mode === 'track') && P0.lv[key] && !tut ? ((P0.rp || {})[key] || 0) + 1 : 0;
    const daily_ = mode === 'daily', seen = !rc && !tut && (P0.sn || {})[key]; // seen in a friend's challenge: another puzzle
    const sk = `s:${id}:${g.ver ? 'v' + g.ver + ':' : ''}${key}${J ? '-' + t : ''}${rc ? '-r' + rc : seen && !daily_ ? '-s' : ''}`; // a journey phase eased later is a new puzzle
    const rs_ = rc ? `:r${rc}` : seen && !daily_ ? ':s' : '';
    let s = mode === 'journey' ? U.hashStr(`${id}:j:${l}${rs_}`) : mode === 'track' ? U.hashStr(`${id}:${t}:${l}${rs_}`) : mode === 'daily' ? U.hashStr(`${id}:dia:${today()}`) : seed;
    const tn = tierName(g, t, k);
    const label = tut ? 'Treino · Iniciante 1' : vs ? `Desafio de amigo · ${g.tiers[t].name}` : J ? `Fase ${l + 1} · ${tn}${J.kind ? ' · ' + KIND[J.kind][1] : ''}` : mode === 'track' ? `${g.tiers[t].name} · Nível ${l + 1}` : mode === 'daily' ? `Desafio do dia` : `Relax · ${g.tiers[t].name}`;
    app.innerHTML = `<div class="band"><p class="muted">Montando o quebra-cabeça…</p></div>`;
    const run = ++startRun;
    // some games keep their data in a file of their own (the crossword bank), fetched the first time they are played
    needs(g).then(() => run === startRun && setTimeout(() => {
      let pz, bcode = '';
      try { [pz, s, bcode] = fresh(g, t, sk, s, !!(tut || vs || mode === 'daily'), vs && vs.c); } catch (e) { app.innerHTML = `<div class="band"><p>Não consegui gerar este quebra-cabeça. <a href="#${id}">Voltar</a></p></div>`; return; }
      if (!tut) Store.set('last', { g: id, mode, t, l, seed, label });
      const saved0 = Store.get(sk, null), saved = saved0 && typeof saved0 === 'object' && !Array.isArray(saved0) ? saved0 : null;
      app.innerHTML = `<div class="play-top"><a href="${backTo}" class="back" aria-label="Voltar: ${backName}">←<span class="bn">&nbsp;${backName}</span></a><div class="pt"><b>${label}</b>${k ? '<span class="small muted"> · 3★ só sem erros</span>' : ''}</div><span class="timer" aria-live="off">0:00</span></div>
        <div class="tools"><button type="button" class="btn pri" id="hint">Dica</button><button type="button" class="btn" id="undo">Desfazer</button><button type="button" class="btn" id="restart">Recomeçar</button><button type="button" class="btn ghost" id="rules">Regras</button>${tut ? '<button type="button" class="btn ghost" id="skipTut">Pular treino</button>' : ''}</div>
        ${tut ? '<div class="coach-w"><div class="coach" id="coach" role="note"><span>Travou? Toque em <b>Dica</b>: ela mostra onde olhar e explica o porquê.</span><button type="button" class="coach-x" aria-label="Fechar aviso">×</button></div></div>' : ''}
        <div class="play"><div class="board"></div><aside class="side-w"><div id="say" class="say" hidden></div><div class="side"></div></aside></div>`;
      // as: help points (what hints, checks and answers weigh); m: mistakes; rs: restarts; sp: the answer was shown
      // a saved game edited by hand or broken: each number falls back to 0 rather than showing NaN or giving credit
      const n0 = v => Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0;
      let time = n0(saved && saved.time), as = n0(saved && saved.as), m = n0(saved && saved.m), rs = n0(saved && saved.rs), sp = !!(saved && saved.sp);
      let done = false, frozen = false, saveT = 0;
      // relax: free play with no stars, points or ranking, hints as many as wanted. practice: first-tier levels, where
      // hints are free and nothing is earned. challenge: the modes that earn rewards
      const relax = mode === 'free' && !vs, practice = mode === 'track' && t === 0;
      const challenge = !tut && !vs && (mode === 'journey' || mode === 'daily' || (mode === 'track' && t > 0));
      const paid = !tut && !relax && !practice; // help costs 💡 here
      const timerEl = $('.timer'), say = $('#say');
      // stuck helper: after a long pause the game's own clue shows up on its own, free. Showing the answer from it
      // still costs. Once per puzzle at most (none in the daily challenge or in Mestre+), so waiting does not solve it.
      const nMax = tut || k ? 0 : NUDGE.max[mode] ?? 1;
      let idle = 0, nudges = 0, streak = 0, lastWrong = 0, nudgeNow = false, gameRef = null, offered = false, autoOff = false;
      let tallyT = 0;
      const tally = () => {
        clearTimeout(tallyT);
        if (gameRef && gameRef.wrong && !nudgeNow) {
          const w = gameRef.wrong();
          if (w > lastWrong) { if (!relax) m += w - lastWrong; if ((streak += w - lastWrong) >= NUDGE.streak && say.hidden && !done) { streak = 0; ctx.say('<p>Confira suas últimas jogadas: algo não bate.</p>'); } } else if (w < lastWrong) streak = 0;
          lastWrong = w;
        }
        persist();
      };
      const tick = setInterval(() => {
        if (done || frozen || document.visibilityState !== 'visible') return;
        time++; timerEl.textContent = fmt(time);
        if (++idle >= NUDGE.idle) nudge();
        if (time % 15 === 0) rescue();
      }, 1000);
      const active = () => { idle = 0; };
      document.addEventListener('pointerdown', active, true); document.addEventListener('keydown', active, true);
      function nudge() {
        idle = 0;
        if (!gameRef || done || frozen || nudges >= nMax || !say.hidden) return; // a hint already on screen: leave it
        nudges++; nudgeNow = true;
        try { gameRef.hint(); } finally { nudgeNow = false; }
        if (say.hidden) return; // the game had nothing to suggest
        say.insertAdjacentHTML('afterbegin', `<p class="nudge-h"><b>💡 Sugestão grátis.</b> Parece que você parou para pensar. ${paid ? 'A pista é grátis; mostrar a resposta custa 💡.' : ''}</p>`);
      }
      // out of hints and stuck (4 minutes, two restarts, or the answer shown): offer a lighter version of the phase
      function rescue() {
        if (!J || !paid || J.swap || offered || done || !say.hidden || wallet().free > 0 || !(time >= RU.journey.swapAfter || rs >= RU.journey.swapRestarts || sp)) return;
        offered = true;
        ctx.say(`<p><b>Fase pesada?</b> Você está sem dicas. Dá para trocar por uma versão mais leve desta fase (vale até ${RU.stars.swapMax}★).</p>`,
          [{ label: 'Trocar por fase mais leve', fn: () => { const P = gp(id); P.ez = { ...(P.ez || {}), [`j-${l}`]: 1 }; saveProg(); Store.del(sk); start(id, 'journey', 0, l, undefined, from); } }, { label: 'Continuar tentando', fn: () => ctx.say('') }]);
      }
      timerEl.textContent = fmt(time);
      const persist = () => { if (!done) Store.set(sk, { st: game.getState(), time, as, m, rs, sp }); };
      const REVEAL = /^(Preencher|Marcar|Mostrar|Revelar|Tocar|Pôr|Posicionar|Colocar|Desenhar|Soltar|Enviar|Riscar|Abrir)/;
      const ctx = {
        // help: a clue or check (1), showing the answer of a step (1 more), a whole answer (3). It weighs on the stars,
        // and costs as many 💡 outside relax and practice. The automatic suggestion's clue is free.
        assist(kind = 'clue') {
          if (relax || (nudgeNow && kind === 'clue')) return;
          const c = COST[kind] || 1; as += c; persist();
          if (paid) { const P = gp(id); P.fh = { ...(P.fh || {}), [`${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`]: c }; saveProg(); drawHint(); }
        },
        // whether the player can pay for this help; if not, says how to earn more
        // what a help button costs, for its label (' · 💡3'); nothing where help is free
        price(kind = 'clue') { return paid ? ` · 💡${COST[kind] || 1}` : ''; },
        can(kind = 'clue') { if (!paid || wallet().free >= (COST[kind] || 1)) return true; noHints(); return false; },
        // a move the game knows is wrong (a mine, a wrong group, an arrow that hits): weighs on the stars, costs no 💡
        mistake(n = 1) { if (relax) return; m += n; persist(); },
        // the word games report this puzzle's extra points; the best total per puzzle is kept (journey and daily only)
        extra(n) {
          if (!(J || mode === 'daily') || vs) return;
          const P = gp(id), before = wallet().free, had = (P.xp || {})[key] || 0;
          if (n > had) { P.xp = { ...(P.xp || {}), [key]: had + Math.min(n - had, room()) }; saveProg(); }
          drawHint(); if (wallet().free > before) toast('🎁 Você ganhou <b>uma dica 💡</b>!');
        },
        extras: () => (J || mode === 'daily') && !vs ? wallet() : null,
        // the goal is met but the player may keep playing (Sete Letras): the level's time stops here
        goal() { frozen = true; timerEl.classList.add('frozen'); persist(); },
        // the answer was shown (lost or gave up): one star at most, even after restarting
        spoil() { as = Math.max(as, 3); sp = true; persist(); },
        // used by the toolbar button and by games' own "Recomeçar" buttons (after losing, for example). The daily
        // challenge's clock keeps running: its ranking is by time.
        restart() { game.restart(); rs++; if (mode !== 'daily') { time = 0; timerEl.textContent = fmt(0); } ctx.say(''); persist(); rescue(); },
        // a game's own wait for mistakes ended (CDL.wordMistakes): count now
        recount() { if (!done) tally(); },
        save() {
          clearTimeout(saveT); saveT = setTimeout(persist, 300);
          // games that know their solution report how many cells contradict it. A move that adds some is a mistake once
          // the board settles, so tapping through a wrong symbol on the way to the right one (sun, then moon) is not
          clearTimeout(tallyT); if (gameRef && gameRef.wrong && !nudgeNow) tallyT = setTimeout(tally, RU.mistakes.settle * 1000);
          // the rest is forced: offer to fill it, for free (once per puzzle; the button stays until used or dismissed)
          if (gameRef && gameRef.auto && !autoOff && !done && say.hidden && !nudgeNow) {
            const list = gameRef.auto();
            // few cells only: fewer still in the first tier, where boards are small
            if (list && list.length <= (t === 0 ? RU.auto.first : RU.auto.max)) { autoOff = true; ctx.say(`<p>Só falta o óbvio: ${list.length === 1 ? 'a última casa tem' : `as últimas ${list.length} casas têm`} uma única possibilidade.</p>`, [{ label: 'Completar', fn: () => { ctx.say(''); gameRef.fill(list); } }, { label: 'Prefiro terminar', fn: () => ctx.say('') }]); }
          }
        },
        say(html, actions = []) {
          if (!html) { say.hidden = true; say.innerHTML = ''; return; }
          say.hidden = false; say.innerHTML = `<div>${html}</div>${actions.length ? `<div class="acts">${actions.map((a, k) => `<button type="button" class="btn ${k ? '' : 'pri'}" data-x="${k}">${a.label}${paid && (a.kind || REVEAL.test(a.label)) ? ` · 💡${COST[a.kind || 'reveal']}` : ''}</button>`).join('')}</div>` : ''}`;
          // a button that applies the answer of a hint costs its own 💡
          say.querySelectorAll('[data-x]').forEach(b => b.onclick = () => {
            const a = actions[+b.dataset.x], kind = a.kind || (REVEAL.test(a.label) ? 'reveal' : null);
            if (kind) { if (!ctx.can(kind)) return; ctx.assist(kind); }
            a.fn();
          });
          if (innerWidth < 900) say.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        },
        // info: optional HTML the game adds to the win dialog (a summary, the full answer list)
        solved(info = '') {
          if (done) return; done = true; clearInterval(tick);
          ['#hint', '#undo', '#restart'].forEach(q => { const b = $(q); if (b) b.disabled = true; });
          let st = starsFor(as, m, k); if (J && J.swap) st = Math.min(st, RU.stars.swapMax);
          const P = gp(id), hard = rs >= RU.journey.swapRestarts || sp || m > RU.stars.err2;
          const first = !tut && !vs && (mode === 'daily' ? !P.dy[today()] : (J || mode === 'track') && !P.lv[key]);
          const pay = (xk, v) => { const had = (P.xp || {})[xk] || 0; if (v <= had) return 0; const x = Math.min(v - had, room()); P.xp = { ...(P.xp || {}), [xk]: had + x }; return x; };
          // win log for the daily goal and the weekly event, and the 💡 points of a new win (more stars pay the difference)
          let gain = 0, got = [];
          if (challenge && (first || rc)) {
            if (first && (J || mode === 'daily')) { const wk = `${today()}|${key}`; P.wd = { ...(P.wd || {}), [wk]: Math.max(st + 10 * (t + k), (P.wd || {})[wk] || 0) }; }
            gain = pay(`w-${key}`, WIN_XP[st] + (k ? RU.earn.plus : 0));
            if (mode === 'daily' && first && order.filter(x => x !== id && gp(x).dy[today()]).length < RU.earn.dailyCount) gain += pay(`dd-${today()}`, DAILY_XP);
          }
          if (mode === 'track' || J) {
            const prev = P.lv[key];
            if (!prev || prev.s < st || (prev.s === st && prev.t > time)) P.lv[key] = J ? { s: st, t: time, d: t, ...(k ? { k } : {}), ...(hard ? { h: 1 } : {}) } : { s: st, t: time };
            if (rc) P.rp = { ...(P.rp || {}), [key]: rc };
          }
          // the chest at the end of each chapter, and a bonus when all its phases have 3 stars
          const chest = J && J.chest && !(P.xp || {})[`cap-${l}`] && pay(`cap-${l}`, CHEST) >= 0;
          const c = J ? Math.floor(l / CH) : -1, perfect = J && jNext(id) >= (c + 1) * CH && chStars(id, c) === CH * 3 && !(P.xp || {})[`perf-${c}`] && pay(`perf-${c}`, PERFECT) >= 0;
          if (mode === 'daily') P.dy[today()] = 1;
          if (tut) { P.tu = 1; P.ls[g.lessons[0].id] = 1; }
          saveProg(); Store.del(sk); if (!tut) Store.del('last');
          if (challenge) got = grant();
          // the ranking counts the first win of each journey phase, and the first daily challenge of each day
          const ranked = first && (J || mode === 'daily') && !(daily_ && seen) && Store.get('rank', null) && CDL.cloud && CDL.cloud.user;
          if (ranked) chain(['js/ranking.js']).then(() => CDL.ranking.report({ id, s: st, t, k, time, daily: mode === 'daily' })).catch(() => { });
          const unlocked = newAch();
          if (tut) {
            // the practice was the first level: send a player who only wanted the track on to the next one
            const d = !tut.hub && tut.mode === 'track' && tut.t === 0 && tut.l === 0 ? { mode: 'track', t: 0, l: 1 } : tut;
            return setTimeout(() => modal(`<h2>Pronto!</h2><p>Você já sabe jogar <b>${g.name}</b>.</p>${stars(st)}<p>Tempo: <b>${fmt(time)}</b> · Ajudas: <b>${as}</b> · Erros: <b>${m}</b></p>${info}${achLine(unlocked)}`,
              [{ label: 'Ver as lições', fn: () => lesson(id, Math.min(1, g.lessons.length - 1)) }, { label: destLabel(g, d), primary: true, fn: () => goDest(id, d) }]), 450);
          }
          const next = J ? ['journey', 0, l + 1] : mode === 'track' ? ['track', t, l + 1] : null, nJ = J && jInfo(id, l + 1);
          const kk = mode === 'daily' ? streakNow() : null;
          const shareText = [`Quebra-Cuca · ${g.name}`, `${label} · ${fmt(time)} · ${'★'.repeat(st)}${'☆'.repeat(3 - st)} · ${as ? `${as} ajuda${as > 1 ? 's' : ''}` : 'sem ajuda'}`,
            kk && kk.current > 1 ? `🔥 ${kk.current} dias seguidos` : '', `Consegue bater? ${SITE}#vs/${id}/${t}/${s}/${time}/${st}${bcode ? '/' + bcode : ''}`].filter(Boolean).join('\n');
          // better result: more stars, then less time
          const beat = vs && (st > vs.s || (st === vs.s && time < vs.time)), tie = vs && st === vs.s && time === vs.time;
          const vsHTML = vs ? `<p class="vs-res">Você: <b>${fmt(time)}</b> ${stars(st)}<br>Amigo: <b>${fmt(vs.time)}</b> ${stars(vs.s)}</p><p class="vs-verdict"><b>${tie ? 'Empate!' : beat ? 'Você venceu o desafio!' : 'Seu amigo venceu desta vez.'}</b> Compartilhe para devolver o desafio.</p>` : '';
          const w = wallet(), earn = paid && !vs ? `<p class="small">💡 ${gain ? `+${gain} pontos de dica (a cada ${XP_PER_HINT}, uma dica). ` : first || rc ? '' : 'Repetição sem prêmio. '}Você tem <b>${w.free} ${w.free === 1 ? 'dica' : 'dicas'}</b>${w.free < CAP ? `; faltam ${w.next} pontos para a próxima` : ' (o máximo)'}.</p>` : '';
          const why = st === 3 ? '' : `<p class="small muted">${J && J.swap ? `Fase trocada por uma mais leve: vale até ${RU.stars.swapMax} estrelas. ` : ''}${sp ? RT.lose() + ' ' : ''}${RT.stars(k)}.</p>`;
          const gotHTML = got.map(x => `<p class="ach-new">${x}</p>`).join('');
          const back = () => location.hash === backTo ? route() : (location.hash = backTo.slice(1));
          if (relax) return setTimeout(() => modal(`<h2>Resolvido!</h2><p>Tempo: <b>${fmt(time)}</b></p><p class="small muted">Modo relax: sem estrelas, pontos ou ranking.</p>${info}`,
            [{ label: 'Voltar', fn: back }, { label: 'Outro no modo relax', primary: true, fn: () => start(id, 'free', t, 0, Date.now() >>> 0, from) }]), 450);
          setTimeout(() => modal(`<h2>Resolvido!</h2>${stars(st)}<p>Tempo: <b>${fmt(time)}</b> · Ajudas: <b>${as}</b> · Erros: <b>${m}</b></p>${why}${earn}${gotHTML}${kk ? `<p class="streak-won">🔥 <b>${kk.current} ${kk.current === 1 ? 'dia seguido' : 'dias seguidos'}</b> de desafio do dia</p>` : ''}${ranked ? `<p class="small">🏆 +${CDL.rankPts(st, t, k)} pontos no <a href="#ranking">ranking da semana</a></p>` : ''}${chest ? `<p class="ach-new"><span aria-hidden="true">🎁</span> Baú do capítulo aberto: <b>+${CHEST / XP_PER_HINT} 💡</b>!</p>` : ''}${perfect ? `<p class="ach-new"><span aria-hidden="true">💯</span> Capítulo perfeito: <b>+${PERFECT / XP_PER_HINT} 💡</b>!</p>` : ''}${info}${vsHTML}${achLine(unlocked)}`,
            [{ label: 'Compartilhar', keep: true, fn: () => share(shareText) }, { label: 'Voltar', fn: back },
              next ? { label: J ? `Fase ${l + 2}${nJ.kind ? ' ' + KIND[nJ.kind][0] : ''}` : 'Próximo nível', primary: true, fn: () => start(id, ...next, undefined, from) } : { label: 'Jogar no modo relax', primary: true, fn: () => start(id, 'free', t, 0, Date.now() >>> 0, from) }]), 450);
        }
      };
      const game = g.play({ board: $('.board'), side: $('.side') }, pz, ctx);
      // a saved board the game cannot read starts over instead of breaking the level
      if (saved && saved.st) try { game.setState(saved.st); } catch (e) { Store.del(sk); game.restart(); }
      gameRef = game; lastWrong = game.wrong ? game.wrong() : 0;
      const hintB = $('#hint');
      function drawHint() {
        if (!paid) { hintB.textContent = 'Dica'; hintB.title = tut ? '' : relax ? 'Dicas à vontade no modo relax' : 'Dicas grátis no primeiro nível'; return; }
        const n = wallet().free; hintB.textContent = `Dica · 💡${n}`; hintB.title = `Uma pista custa ${COST.clue} 💡; mostrar a resposta, mais ${COST.reveal}. Você tem ${n}.`; hintB.classList.toggle('empty', !n);
      }
      function noHints() {
        modal(`<h2>Sem dicas 💡</h2><p>${RT.earn()}</p><p class="small muted">${RT.nudge()} ${RT.swap()} No modo relax e no ${g.tiers[RU.practiceTier].name}, as dicas são à vontade.</p>`, [{ label: 'Continuar tentando', primary: true }]);
      }
      hintB.onclick = () => { if (!ctx.can('clue')) return; game.hint(); };
      drawHint();
      if (tut) {
        const coach = $('#coach'), hb = $('#hint'); let idle = 0, shown = 1;
        hb.classList.add('pulse');
        const hide = () => { coach.hidden = true; hb.classList.remove('pulse'); clearTimeout(idle); };
        // after 20 s without a move, the tip comes back once
        const wait = () => { clearTimeout(idle); idle = setTimeout(() => { if (shown < 2 && !done) { shown++; coach.hidden = false; hb.classList.add('pulse'); } }, 20000); };
        hb.addEventListener('click', hide); coach.querySelector('.coach-x').onclick = hide;
        $('.board').addEventListener('pointerdown', () => { if (!coach.hidden) { coach.hidden = true; hb.classList.remove('pulse'); } wait(); });
        wait();
        $('#skipTut').onclick = () => { gp(id).tu = 2; saveProg(); Store.del(sk); goDest(id, tut); };
        const stop0 = () => clearTimeout(idle); addEventListener('hashchange', stop0, { once: true });
      }
      $('#undo').onclick = () => game.undo();
      // restarting clears the board (and the timer, except in the daily challenge); help already used still counts
      $('#restart').onclick = () => modal(`<h2>Recomeçar?</h2><p>Tudo o que você preencheu neste quebra-cabeça será apagado${mode === 'daily' ? '. No desafio do dia, o tempo continua contando' : ' e o tempo volta a zero'}. Ajudas e erros continuam contando.</p>`, [{ label: 'Cancelar' }, { label: 'Recomeçar', primary: true, fn: () => ctx.restart() }]);
      $('#rules').onclick = () => modal(`<h2>Regras: ${g.name}</h2>${g.lessons[0].pages[0].html}<h3>Estrelas e dicas</h3><p class="small">${RT.stars(k)}. ${paid ? RT.help() : relax ? RT.relax() : ''}</p>`, [{ label: 'Abrir a escola', fn: () => lesson(id, 0) }, { label: 'Fechar', primary: true }]);
      session = { stop() { if (tallyT) tally(); clearInterval(tick); document.removeEventListener('pointerdown', active, true); document.removeEventListener('keydown', active, true); persist(); game.destroy(); } };
      scrollTo(0, 0);
    }, 30), () => { if (run === startRun) app.innerHTML = `<div class="band"><p>Não consegui carregar o jogo. Verifique a conexão. <a href="#${id}">Voltar</a></p></div>`; });
  }

  // a challenge link: the same board a friend solved, and the result to beat
  function challenge(id, t, seed, vs) {
    const g = games[id]; home();
    modal(`<h2>Desafio de um amigo</h2><p>Um amigo resolveu um <b>${g.name}</b> (${g.tiers[t].name}) em <b>${fmt(vs.time)}</b> ${stars(vs.s)}.</p><p>Você joga exatamente o mesmo quebra-cabeça. Consegue fazer melhor?</p>`,
      [{ label: 'Agora não', fn: () => history.replaceState(null, '', '#inicio') }, { label: 'Aceitar', primary: true, fn: () => { history.replaceState(null, '', '#' + id); start(id, 'free', t, 0, seed, null, vs); } }]);
  }
  // the tab title: the page, then the site's name
  const SITE_NAME = 'Quebra-Cuca';
  function pageTitle(h) {
    const id = h.split('/')[0], named = { regras: 'Regras', desafios: 'Desafios de hoje', perfil: 'Perfil', ranking: 'Ranking' };
    const t = named[id] || (games[id] && games[id].name);
    document.title = t ? `${t} | ${SITE_NAME}` : `${SITE_NAME}, jogos de lógica grátis`;
  }
  function route() {
    const h = location.hash.slice(1);
    document.querySelectorAll('.modal').forEach(m => m.remove());
    const vs = h.match(/^vs\/([a-z]+)\/(\d)\/(\d{1,10})\/(\d{1,6})\/([1-3])(?:\/([0-9a-z]{4,200}))?$/);
    if (vs && games[vs[1]] && +vs[2] < games[vs[1]].tiers.length) {
      // a link may not open a daily challenge, a journey phase or a level before its time: those boards are for later
      const pl = planned(vs[1], +vs[3] >>> 0);
      if (pl === 'future') { home(); return modal('<h2>Link inválido</h2><p>Este link abre o desafio do dia de uma data que ainda não chegou.</p>', [{ label: 'Fechar', primary: true, fn: () => history.replaceState(null, '', '#inicio') }]); }
      // the same board as one of the player's own unplayed phases or levels: that one will come as another puzzle
      if (pl) { const P = gp(vs[1]); P.sn = { ...(P.sn || {}), [pl]: 1 }; saveProg(); }
      return challenge(vs[1], +vs[2], +vs[3] >>> 0, { time: +vs[4], s: +vs[5], ...(vs[6] ? { c: vs[6] } : {}) });
    }
    pageTitle(h);
    const rk = h.match(/^ranking(?:\/([a-z]+))?$/); if (rk) return rankScreen(rk[1]);
    if (h === 'regras') return rulesScreen();
    if (h === 'desafios') return dailies();
    if (h === 'perfil') return profile();
    const gh = h.match(/^([a-z]+)(?:\/(fases|escola))?$/);
    if (gh && games[gh[1]]) hub(gh[1], gh[2] || ''); else home();
  }
  // what a challenge link's board is for the player: a daily challenge still to come ('future'), or the key of one of
  // their own phases or levels not played yet
  function planned(id, seed) {
    const g = games[id], P = gp(id);
    for (let i = 0; i <= 60; i++) { const x = new Date(); x.setDate(x.getDate() + i); if (U.hashStr(`${id}:dia:${CDL.dayKey(x)}`) === seed) return i ? 'future' : `d-${today()}`; }
    for (let n = jNext(id), top = n + 120; n < top; n++) if (U.hashStr(`${id}:j:${n}`) === seed) return `j-${n}`;
    for (let t = 0; t < g.tiers.length; t++) for (let l = 0, top = firstOpen(id, t) + 120; l < top; l++) if (!P.lv[`${t}-${l}`] && U.hashStr(`${id}:${t}:${l}`) === seed) return `${t}-${l}`;
    return '';
  }
  // every rule of play, written from js/rules.js
  function rulesScreen() {
    leave(); setAcc(null); nav('regras');
    app.innerHTML = `<div class="band rules-p"><h1>Regras gerais</h1><p class="muted">Estas regras valem para todos os jogos. As regras de cada jogo ficam na Escola dele.</p>
      <section class="how"><h2>Como você aprende</h2>
        <div class="steps"><div><b>Escola</b><p>Cada jogo tem lições curtas. As de Sudoku e Shikaku mostram exemplos tirados de jogos reais, gerados na hora.</p></div>
        <div><b>Jornada</b><p>${RT.journey()}</p></div>
        <div><b>Dicas que ensinam</b><p>A dica aponta onde olhar e qual técnica usar. ${RT.help()}</p></div></div>
        <p class="small muted">Sem conta, o progresso fica salvo só neste navegador. Com conta, ele acompanha você em qualquer aparelho.</p></section>
      ${RT.all().map(([t, x]) => `<section><h2>${t}</h2><p>${x}</p></section>`).join('')}</div>`;
    scrollTo(0, 0);
  }
  function rankScreen(gid) {
    leave(); setAcc(null); nav('ranking'); const my = screen;
    app.innerHTML = '<div class="band"><p class="muted">Abrindo o ranking…</p></div>';
    chain(['js/filter.js', 'js/ranking.js']).then(() => { if (my === screen) CDL.ranking.show(app, gid); }, () => { if (my === screen) app.innerHTML = '<div class="band"><p>Não consegui abrir o ranking. Verifique a conexão. <a href="#inicio">Voltar ao início</a></p></div>'; });
    scrollTo(0, 0);
  }
  // the account brought progress from another device: reload it and redraw (without interrupting an open game, a
  // lesson or the tutorial)
  CDL.refresh = force => { prog = loadProg(); newAch(true); if (!(session || hold) || force) route(); };
  addEventListener('hashchange', route);
  // links to the current address (e.g. back from a game to its page) do not fire hashchange
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href^="#"]');
    if (!a || e.ctrlKey || e.metaKey || e.shiftKey) return;
    const h = a.getAttribute('href');
    if (h === location.hash || (h === '#inicio' && !games[location.hash.slice(1)])) { e.preventDefault(); if (h === '#inicio' && location.hash !== h) location.hash = h; else route(); }
  });
  addEventListener('pagehide', leave);
  // first run of this version: what was already earned is not "new"
  if (Store.get('ach', null) === null) newAch(true);
  route();
})();
