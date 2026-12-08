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
  let prog = Store.get('p', {});
  const gp = id => (prog[id] = prog[id] || { lv: {}, ls: {}, dy: {} });
  const saveProg = () => Store.set('p', prog);
  // levels of a difficulty: endless; LEVELS is only how many the game page shows at a time
  const doneIn = (id, t) => Object.keys(gp(id).lv).filter(k => k.startsWith(`${t}-`)).length;
  const tierOpen = (id, t) => t === 0 || doneIn(id, t - 1) >= UNLOCK;
  const lvlOpen = (id, t, l) => tierOpen(id, t) && (l === 0 || gp(id).lv[`${t}-${l - 1}`] || gp(id).lv[`${t}-${l}`]);
  const totalDone = id => Object.keys(gp(id).lv).length;
  // every player sees each game's tutorial at least once, earlier progress or not: finishing it (tu 1) or skipping it from
  // inside (tu 2) both count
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
  // Difficulty climbs one step per chapter (CH phases) and stays at the top tier after that, but never in a straight line:
  // WAVE puts a harder peak (wave > 0, "Desafio") before a breather (wave < 0, "Respiro"), as in the big puzzle apps.
  // After two phases in a row that cost hints (1 or 2 stars each, 3 at most together), the next phase comes one step
  // easier ("Ajustada"). A phase's result keeps its tier (d), so the map shows what was played.
  const CH = 12, WAVE = [-1, 0, 0, 0, 1, 0, -1, 0, 0, 1, 0, 1], CHEST = 50;
  const jRec = (id, n) => n >= 0 && gp(id).lv[`j-${n}`];
  const jNext = id => { let n = 0; while (jRec(id, n)) n++; return n; };
  function jInfo(id, n) {
    const max = games[id].tiers.length - 1, w = WAVE[n % CH], r = jRec(id, n);
    const a = jRec(id, n - 1), b = jRec(id, n - 2), eased = !!(a && b && a.s + b.s <= 3);
    let t = Math.max(0, Math.min(max, Math.floor(n / CH) + w - (eased ? 1 : 0)));
    if (r && r.d != null) t = r.d;
    const base = Math.min(max, Math.floor(n / CH));
    return { t, kind: eased ? 'easy' : t > base ? 'peak' : t < base ? 'rest' : '', chest: n % CH === CH - 1 };
  }
  // ranking points of one win (js/ranking.js): 10 per star, 5 per difficulty step
  CDL.rankPts = (s, t) => 10 * s + 5 * t;
  const KIND = { peak: ['🔥', 'Desafio'], rest: ['🍃', 'Respiro'], easy: ['🤝', 'Ajustada'] };

  function setAcc(g) { document.body.dataset.acc = g ? g.accent : ''; }
  function modal(html, btns) {
    const m = document.createElement('div'); m.className = 'modal'; m.setAttribute('role', 'dialog');
    m.innerHTML = `<div class="sheet">${html}<div class="row-btns end">${btns.map((b, k) => `<button type="button" class="btn ${b.primary ? 'pri' : ''}" data-k="${k}">${b.label}</button>`).join('')}</div></div>`;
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
  // extra points: rare but real words in the word games, kept per puzzle (xp) so replaying one never counts twice.
  // Every XP_PER_HINT of them buys a free hint, in any game, that does not cost stars; spent hints are kept by id (fh)
  // so two devices spending at the same time both count.
  const XP_PER_HINT = 50;
  // automatic suggestion: seconds without touching the game before the 1st and the 2nd, mistakes in a row, and how many
  const NUDGE = { idle: [60, 120], streak: 3, max: 2 };
  // Hints are a currency (💡): everyone starts with HINT_START, earns more by playing well (WIN_XP per first win of a
  // level, chests, the daily goal, the weekly event, rare words) and spends one per hint in the challenge modes.
  // Earnings are kept by id (max) and spending by id (union), so two devices merging never double count.
  const HINT_START = 5, WIN_XP = [0, 10, 15, 25];
  function wallet() {
    let total = 0, spent = 0;
    for (const id in prog) { const P = prog[id] || {}; for (const v of Object.values(P.xp || {})) total += v; spent += Object.keys(P.fh || {}).length; }
    const earned = HINT_START + Math.floor(total / XP_PER_HINT);
    return { total, per: XP_PER_HINT, free: Math.max(0, earned - spent), next: XP_PER_HINT - (total % XP_PER_HINT) };
  }
  // ---------- Daily goal and weekly event ----------
  // Both count wins in the challenge modes (journey, levels, daily challenge), logged per game in wd as
  // "day|level key" -> stars, so replaying the same level the same day counts once. Rewards are extra points kept in the
  // "_" record (not a game) under ids, so they are paid once whichever device notices first.
  const RING = 3, RING_XP = 100;
  const EVENTS = [
    { id: 'num', icon: '🔢', name: 'Semana dos Números', desc: 'Vença partidas de Sudoku, Kakuro, Contas, Nonograma, Campo Minado e Shikaku.', games: ['sudoku', 'kakuro', 'contas', 'nonograma', 'minado', 'shikaku'], steps: [3, 8, 15] },
    { id: 'pal', icon: '🔤', name: 'Semana das Palavras', desc: 'Vença partidas de Cruzadas, Palavra Oculta, Sete Letras, Criptograma, Conexões e Quente ou Frio.', games: ['cruzadas', 'oculta', 'letras', 'criptograma', 'conexoes', 'quentefrio'], steps: [3, 8, 15] },
    { id: 'sem', icon: '🧠', name: 'Semana Sem Ajuda', desc: 'Vença partidas de qualquer jogo com 3 estrelas, sem dicas.', games: null, perfect: true, steps: [3, 8, 15] },
    { id: 'cam', icon: '🧵', name: 'Semana dos Caminhos', desc: 'Vença partidas de Ligar os pontos, Setas, Pontes, Interruptores, Rainhas e Sol e Lua.', games: ['caminho', 'setas', 'pontes', 'luzes', 'rainhas', 'sollua'], steps: [3, 8, 15] },
    { id: 'var', icon: '🎨', name: 'Semana da Variedade', desc: 'Vença partidas em jogos diferentes: cada jogo conta uma vez.', games: null, distinct: true, steps: [3, 7, 12] },
    { id: 'inv', icon: '🕵️', name: 'Semana da Investigação', desc: 'Vença partidas de Detetive, Batalha Naval, Barracas, Campo Minado, Nonograma e Interruptores.', games: ['detetive', 'naval', 'barracas', 'minado', 'nonograma', 'luzes'], steps: [3, 8, 15] }
  ];
  const monday = () => { const x = new Date(); x.setHours(12, 0, 0, 0); x.setDate(x.getDate() - (x.getDay() + 6) % 7); return x; };
  const weekDays = () => U.range(7).map(i => { const x = monday(); x.setDate(x.getDate() + i); return CDL.dayKey(x); });
  const eventNow = () => { const k = Math.round(monday().getTime() / (7 * 864e5)); return EVENTS[((k % EVENTS.length) + EVENTS.length) % EVENTS.length]; };
  function winsOn(days) {
    const S = new Set(days), out = [];
    for (const id of order) for (const [k, st] of Object.entries((prog[id] || {}).wd || {})) { const [d, w] = k.split('|'); if (S.has(d) && !/^0-/.test(w)) out.push({ id, d, s: st }); }
    return out;
  }
  const ringNow = () => Math.min(RING, winsOn([today()]).length);
  function evValue(E) {
    const L = winsOn(weekDays()).filter(w => (!E.games || E.games.includes(w.id)) && (!E.perfect || w.s === 3));
    return E.distinct ? new Set(L.map(w => w.id)).size : L.length;
  }
  // pays the daily goal and event steps reached and not yet paid; returns what was just earned
  function grant() {
    const B = prog._ = prog._ || { lv: {}, ls: {}, dy: {} }, xp = { ...(B.xp || {}) }, got = [];
    if (ringNow() >= RING && !xp[`ring-${today()}`]) { xp[`ring-${today()}`] = RING_XP; got.push(`<span aria-hidden="true">⭕</span> Meta do dia cumprida: <b>+${RING_XP / XP_PER_HINT} 💡</b>`); }
    const E = eventNow(), v = evValue(E), wk = weekDays()[0];
    E.steps.forEach((goal, i) => { const k = `ev-${wk}-${i}`; if (v >= goal && !xp[k]) { xp[k] = (i + 1) * XP_PER_HINT; got.push(`<span aria-hidden="true">${E.icon}</span> ${E.name}, etapa ${i + 1}: <b>+${i + 1} 💡</b>`); } });
    if (got.length) { B.xp = xp; saveProg(); }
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
      <div class="tcard ring-c">${ringSVG(n)}<div><b>Meta do dia</b><span class="small muted">${n >= RING ? 'Cumprida! Volte amanhã para outra.' : `Vença ${RING} partidas hoje (jornada, desafio do dia ou níveis acima do primeiro). Prêmio: ${RING_XP / XP_PER_HINT} 💡.`}</span></div></div>
      <div class="tcard ev-c"><div class="ev-h"><span class="ev-i" aria-hidden="true">${E.icon}</span><div><b>${E.name}</b><span class="small muted">${E.desc} ${left === 1 ? 'Último dia!' : `Faltam ${left} dias.`}</span></div></div>
        <div class="ev-bar" role="img" aria-label="${v} de ${top}"><i style="width:${Math.min(100, v / top * 100)}%"></i>${E.steps.map((s, i) => `<span class="ev-m${v >= s ? ' on' : ''}" style="left:${s / top * 100}%">${v >= s ? '✓' : `+${i + 1}💡`}</span>`).join('')}</div><span class="small">${v} de ${top}</span></div>
      <div class="tcard bal-c"><b class="bal">💡 ${w.free}</b><span class="small muted">dicas disponíveis. Ganhe mais vencendo fases (3★ vale mais), abrindo baús e cumprindo metas.</span></div></aside>`;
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
  function leave() { screen++; app.onclick = null; if (session) { session.stop(); session = null; } }

  function streakHTML() {
    const k = streakNow();
    if (!k.current && !k.best) return '';
    const msg = k.current === 0 ? 'Faça um desafio do dia para começar uma sequência.' : k.doneToday ? 'Sequência garantida hoje. Volte amanhã!' : 'Faça um desafio hoje para manter a sequência.';
    return `<div class="streak${k.doneToday ? ' ok' : ''}"><span class="fire" aria-hidden="true">🔥</span><div><b>${k.current} ${k.current === 1 ? 'dia seguido' : 'dias seguidos'}</b><span class="small muted">${msg}${k.best > k.current ? ` Recorde: ${k.best}.` : ''} Um dia perdido por semana não quebra a sequência.</span></div></div>`;
  }
  // ---------- Home ----------
  function home() {
    leave(); setAcc(null);
    const last = Store.get('last', null); const lg = last && games[last.g];
    const d = today();
    app.innerHTML = `
      <header class="hero band">
        <div class="hero-t">
          <p class="brand">Caderno de Lógica</p>
          <h1>Quebra-cabeças de lógica, grátis e sem anúncios.</h1>
          <p class="lead">${cap(NUM[order.length] || String(order.length))} jogos com níveis infinitos. Na primeira vez em cada jogo, um tutorial rápido ensina a jogar e a vencer.</p>
          ${lg ? `<button type="button" class="btn pri big" id="cont">Continuar: ${lg.name} · ${last.label}</button>` : ''}
          <div class="acct" id="acct"></div>
        </div>
        ${order.some(id => tutDone(id)) ? todayHTML() : ''}
      </header>
      <section class="band games-s" aria-labelledby="h-games"><h2 id="h-games">Jogos</h2>
        <div class="games">${[...order.filter(id => tutDone(id) || hasProg(id)), ...order.filter(id => !tutDone(id) && !hasProg(id))].map(id => {
          const g = games[id], nx = jNext(id), fresh = !tutDone(id), old = fresh && hasProg(id);
          return `<article class="gcard${fresh ? ' fresh' : ''}" data-acc="${g.accent}" data-id="${id}"><a href="#${id}" class="gl"><div class="cover">${(CDL.covers || {})[id] || ''}<i class="tape"></i>${!fresh && (eventNow().games || []).includes(id) ? `<span class="badge-ev">${eventNow().icon} Evento</span>` : ''}${fresh ? `<span class="badge-new">${old ? 'Tutorial' : 'Novo'}</span>` : ''}</div><div class="gt"><h3>${g.name}</h3><p>${g.tagline}</p></div></a>
          <div class="row-btns">${fresh ? `<button type="button" class="btn pri" data-learn="${id}">${old ? 'Fazer o tutorial' : 'Aprender a jogar'}</button><span class="small muted">≈ 2 min</span>`
            : `<button type="button" class="btn pri" data-next="${id}">Jogar · Fase ${nx + 1}</button><a class="btn" href="#${id}">Abrir</a>`}</div></article>`;
        }).join('')}</div>
      </section>
      <section class="band daily" aria-labelledby="h-daily">
        <div class="daily-h"><div><h2 id="h-daily">Desafios de hoje</h2><p class="small muted">${new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })} · um por jogo, dificuldade média. Em cada jogo, o tutorial vem antes da primeira partida.</p></div><div class="daily-side">${streakHTML()}<a class="btn" href="#ranking">🏆 Ranking da semana</a></div></div>
        <div class="drows">${order.map(id => { const g = games[id], ok = gp(id).dy[d], fresh = !tutDone(id); return `<button type="button" class="trow" data-acc="${g.accent}" data-daily="${id}"><span class="mini">${g.thumb}</span><span class="tn">${g.name}</span><span class="${ok ? 'ok' : 'go'}">${fresh ? (hasProg(id) ? 'Tutorial + jogar' : 'Aprender + jogar') : ok ? 'Feito ✓' : 'Jogar'}</span></button>`; }).join('')}</div>
      </section>
      ${achHTML()}
      <section class="band how">
        <h2>Como o app ensina</h2>
        <div class="steps"><div><b>Escola</b><p>Cada jogo tem lições curtas. As de Sudoku e Shikaku mostram exemplos tirados de jogos reais, gerados na hora.</p></div>
        <div><b>Jornada</b><p>Fases sem fim em cada jogo. A dificuldade sobe a cada capítulo, com desafios e respiros, e se ajusta quando uma fase pesa.</p></div>
        <div><b>Dicas que ensinam</b><p>A dica aponta onde olhar e qual técnica usar antes de revelar a resposta. Sem dicas, 3 estrelas.</p></div></div>
        <p class="small muted">Sem conta, o progresso fica salvo só neste navegador. Com conta, ele acompanha você em qualquer aparelho.</p>
      </section>`;
    const c = $('#cont'); if (c) c.onclick = () => start(last.g, last.mode, last.t, last.l, last.seed);
    if (CDL.cloud) CDL.cloud.mount($('#acct'));
    app.querySelectorAll('[data-daily]').forEach(b => b.onclick = () => start(b.dataset.daily, 'daily', 2, 0, undefined, 'home'));
    app.querySelectorAll('[data-next]').forEach(b => b.onclick = () => start(b.dataset.next, 'journey', 0, jNext(b.dataset.next)));
    app.querySelectorAll('[data-learn]').forEach(b => b.onclick = () => learn(b.dataset.learn));
    scrollTo(0, 0);
  }

  // ---------- Game page ----------
  function hub(id) {
    leave(); const g = games[id]; setAcc(g); const P = gp(id);
    app.innerHTML = `
      <header class="band hub-h"><div class="hub-nav"><a href="#inicio" class="back">← Início</a><a href="#ranking/${id}" class="back">🏆 Ranking</a></div><div class="hub-t"><div class="thumb">${g.thumb}</div><div><h1>${g.name}</h1><p class="lead">${g.tagline}</p></div></div></header>
      ${tutDone(id) ? '' : hasProg(id) ? `<section class="band learn-c"><h2>Falta o tutorial de ${g.name}</h2><p>Todo jogador vê o tutorial uma vez: as regras, como vencer e uma partida de treino. Se já souber jogar, é só pular. Depois, o jogo segue de onde você parou.</p><div class="row-btns"><button type="button" class="btn pri big" data-learn>Fazer o tutorial</button></div></section>`
        : `<section class="band learn-c"><h2>Primeira vez em ${g.name}?</h2><p>Em 3 passos rápidos: as regras, como vencer e uma partida de treino com dicas.</p><div class="row-btns"><button type="button" class="btn pri big" data-learn>Aprender a jogar</button></div></section>`}
      ${tutDone(id) || hasProg(id) ? statsHTML(id) : ''}
      <section class="band"><h2>Escola <span class="muted small">${Object.keys(P.ls).length} de ${g.lessons.length} lições</span></h2><p class="muted">Comece pelas regras. Cada lição termina com um botão para praticar.</p>
        <div class="lessons">${g.lessons.map((L, k) => `<button type="button" class="lcard${P.ls[L.id] ? ' done' : ''}" data-ls="${k}"><span class="n">${k + 1}</span><span>${L.title}<small>${g.tiers[L.tier].name}</small></span>${P.ls[L.id] ? '<span class="ok">✓</span>' : ''}</button>`).join('')}</div></section>
      ${tutDone(id) || hasProg(id) ? jBoxHTML(id, false) : ''}
      <section class="band"><h2>Por dificuldade</h2><p class="muted">Níveis sem fim em cada dificuldade, para treinar o que quiser.</p>
        ${g.tiers.map((T, t) => {
          const open = tierOpen(id, t), L = g.lessons.find(x => x.id === T.lesson), p0 = Math.floor(firstOpen(id, t) / LEVELS) * LEVELS, nd = doneIn(id, t);
          return `<div class="tier${open ? '' : ' locked'}"><div class="tier-h"><h3>${T.name} <span class="muted small">${nd} ${nd === 1 ? 'resolvido' : 'resolvidos'}${p0 ? ` · níveis ${p0 + 1} a ${p0 + LEVELS}` : ''}</span></h3><p class="small muted">${T.desc}${L ? ` Lição: <a href="#" data-lsid="${L.id}">${L.title}</a>.` : ''}${open ? '' : ` Resolva ${UNLOCK} níveis de ${g.tiers[t - 1].name} para abrir.`}</p></div>
          <div class="levels">${U.range(LEVELS).map(i => p0 + i).map(l => { const r = P.lv[`${t}-${l}`], o = lvlOpen(id, t, l); return `<button type="button" class="lv${r ? ' done' : ''}" data-t="${t}" data-l="${l}" ${o ? '' : 'disabled'} aria-label="Nível ${l + 1}${r ? ', ' + r.s + ' estrelas' : ''}">${l + 1}${r ? stars(r.s) : ''}</button>`; }).join('')}</div></div>`;
        }).join('')}
      </section>
      <section class="band"><h2>Modo relax</h2><p class="muted">Um quebra-cabeça novo a cada vez, na dificuldade que quiser, com dicas à vontade. Sem estrelas, pontos ou ranking: só para relaxar ou treinar.</p>
        <div class="row-btns">${g.tiers.map((T, t) => `<button type="button" class="btn" data-free="${t}">${T.name}</button>`).join('')}</div>
      </section>`;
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
      <div class="stat"><b>${n} <small>${n === 1 ? 'fase' : 'fases'}</small></b><span>na jornada · capítulo ${Math.floor(n / CH) + 1}</span><div class="meter" role="img" aria-label="${inCh} de ${CH} fases até o próximo baú"><i style="width:${inCh / CH * 100}%"></i></div><span class="small muted">🎁 Baú em ${CH - inCh} ${CH - inCh === 1 ? 'fase' : 'fases'}</span></div>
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
      if (n % CH === 0) { html += `<p class="jcap" style="top:${y - 6}px">Capítulo ${n / CH + 1} · ${games[id].tiers[jInfo(id, n + 4).t].name}</p>`; y += 50; }
      const I = jInfo(id, n), r = jRec(id, n), x = JX[n % JX.length], st = r ? 'done' : n === cur ? 'cur' : 'lock', K = KIND[I.kind];
      const got = (P.xp || {})[`cap-${n}`];
      pts.push([x, y]);
      html += `<button type="button" class="jn ${st}${I.kind ? ' ' + I.kind : ''}" style="left:${x}%;top:${y}px" data-j="${n}" ${st === 'lock' ? 'disabled' : ''} aria-label="Fase ${n + 1}, ${games[id].tiers[I.t].name}${K ? ', ' + K[1] : ''}${r ? `, ${r.s} estrelas` : n === cur ? ', a próxima' : ''}${I.chest ? got ? ', baú aberto' : ', com baú' : ''}"><b>${n + 1}</b>${r ? stars(r.s) : ''}${K ? `<span class="jt" aria-hidden="true">${K[0]}</span>` : ''}${I.chest ? `<span class="jc" aria-hidden="true">${got ? '✅' : '🎁'}</span>` : ''}</button>`;
      y += 86;
    }
    const path = (list, from, to) => list.slice(from, to + 1).map(([x, yy], i, L) => i ? `C${L[i - 1][0]} ${L[i - 1][1] + 43} ${x} ${yy - 43} ${x} ${yy}` : `M${x} ${yy}`).join(' ');
    const ci = Math.max(0, cur - a);
    return `<section class="band jbox" aria-labelledby="h-jor"><h2 id="h-jor">Jornada <span class="muted small">fase ${cur + 1} · capítulo ${Math.floor(cur / CH) + 1}</span></h2>
      <p class="muted">Fases sem fim. A dificuldade sobe a cada capítulo, com 🔥 desafios e 🍃 respiros; se duas fases seguidas pesarem, a próxima vem mais leve 🤝. A cada ${CH} fases, um baú 🎁 com uma dica grátis.</p>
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
    leave(); const g = games[id], L0 = g.lessons[0].pages[0]; let step = 0;
    const after = dest.vs ? 'o desafio do seu amigo' : dest.mode === 'daily' ? 'o Desafio do dia' : '';
    const draw = () => {
      const body = step === 0 ? `${L0.html}<div class="lfig"></div>`
        : `<div class="win-box"><span class="trophy" aria-hidden="true">🏆</span><p>${g.win || g.tagline}</p></div>
          <p><b>Estrelas:</b> ★★★ sem dicas · ★★ com até 2 dicas · ★ com mais.</p>
          <p>Agora vem uma <b>partida de treino</b>, a mais fácil. Se travar, toque em <b>Dica</b>: ela mostra onde olhar e explica o porquê.</p>${after ? `<p class="small muted">Depois do treino, vamos para ${after}.</p>` : ''}`;
      app.innerHTML = `<div class="band lesson tut"><a href="#${id}" class="back">← ${g.name}</a><p class="brand" aria-live="polite">Tutorial · passo ${step + 1} de 3</p><h1 tabindex="-1">${step ? 'Como vencer' : `Como jogar ${g.name}`}</h1>
        <div class="dots" aria-hidden="true">${[0, 1, 2].map(i => `<i class="${i === step ? 'on' : ''}"></i>`).join('')}</div>
        <div class="lbody">${body}</div>
        <div class="row-btns tut-btns">${step ? '<button type="button" class="btn" id="prev">Anterior</button>' : ''}<button type="button" class="btn pri" id="next">${step ? 'Jogar o treino' : 'Próximo'}</button><button type="button" class="btn ghost" id="skip">Já sei jogar</button></div></div>`;
      if (!step && L0.render) L0.render($('.lfig'));
      $('#next').onclick = () => { if (step) start(id, 'track', 0, 0, undefined, dest.from, null, { tut: dest }); else { step++; draw(); } };
      const pv = $('#prev'); if (pv) pv.onclick = () => { step--; draw(); };
      $('#skip').onclick = () => { gp(id).tu = 2; saveProg(); goDest(id, dest); };
      scrollTo(0, 0); $('h1').focus({ preventScroll: true });
    };
    setAcc(g); draw();
  }

  // ---------- Lesson ----------
  function lesson(id, k) {
    leave(); const g = games[id], L = g.lessons[k]; let page = 0;
    const draw = () => {
      const p = L.pages[page], last = page === L.pages.length - 1;
      app.innerHTML = `<div class="band lesson"><a href="#${id}" class="back">← ${g.name}</a><p class="brand">Lição ${k + 1} de ${g.lessons.length}</p><h1>${L.title}</h1>
        <div class="dots">${L.pages.map((_, i) => `<i class="${i === page ? 'on' : ''}"></i>`).join('')}</div>
        <div class="lbody">${p.html}<div class="lfig"></div></div>
        <div class="row-btns">${page ? '<button type="button" class="btn" id="prev">Anterior</button>' : ''}${last ? `<button type="button" class="btn pri" id="fin">Concluir e praticar</button>${k < g.lessons.length - 1 ? '<button type="button" class="btn" id="nextL">Próxima lição</button>' : ''}` : '<button type="button" class="btn pri" id="next">Próxima</button>'}</div></div>`;
      if (p.render) p.render($('.lfig'));
      const on = (s, f) => { const b = $(s); if (b) b.onclick = f; };
      on('#prev', () => { page--; draw(); }); on('#next', () => { page++; draw(); });
      const mark = () => { gp(id).ls[L.id] = 1; saveProg(); newAch().forEach(a => toast(`${a.icon} Nova conquista: <b>${a.name}</b>`)); };
      on('#fin', () => { mark(); start(id, 'free', L.tier, 0, Date.now() >>> 0); });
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
  const needs = g => (g.need || []).reduce((p, src) => p.then(() => loadScript(src)), Promise.resolve());
  // a game's code (catalogue `src`) loads the first time the player opens it; the home screen only has the catalogue
  const chain = list => (list || []).reduce((p, src) => p.then(() => loadScript(src)), Promise.resolve());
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
  function start(id, mode, t, l, seed, from, vs, opt = {}) {
    if (!opt.tut && !tutDone(id)) return firstRun(id, { mode, t, l, seed, from, vs });
    const fromHome = from === 'home', tut = opt.tut;
    leave(); const g = games[id]; setAcc(g);
    const J = mode === 'journey' ? jInfo(id, l) : null; if (J) t = J.t;
    const key = mode === 'journey' ? `j-${l}` : mode === 'track' ? `${t}-${l}` : mode === 'daily' ? `d-${today()}` : `f-${seed}`;
    const sk = `s:${id}:${g.ver ? 'v' + g.ver + ':' : ''}${key}${J ? '-' + t : ''}`; // a journey phase eased later is a new puzzle
    const s = mode === 'journey' ? U.hashStr(`${id}:j:${l}`) : mode === 'track' ? U.hashStr(`${id}:${t}:${l}`) : mode === 'daily' ? U.hashStr(`${id}:dia:${today()}`) : seed;
    const label = tut ? 'Treino · Iniciante 1' : vs ? `Desafio de amigo · ${g.tiers[t].name}` : J ? `Fase ${l + 1} · ${g.tiers[t].name}${J.kind ? ' · ' + KIND[J.kind][1] : ''}` : mode === 'track' ? `${g.tiers[t].name} · Nível ${l + 1}` : mode === 'daily' ? `Desafio do dia` : `Livre · ${g.tiers[t].name}`;
    app.innerHTML = `<div class="band"><p class="muted">Montando o quebra-cabeça…</p></div>`;
    const run = ++startRun;
    // some games keep their data in a file of their own (the crossword bank), fetched the first time they are played
    needs(g).then(() => run === startRun && setTimeout(() => {
      let pz;
      try { pz = g.generate(t, U.rng(s)); } catch (e) { app.innerHTML = `<div class="band"><p>Não consegui gerar este quebra-cabeça. <a href="#${id}">Voltar</a></p></div>`; return; }
      if (!tut) Store.set('last', { g: id, mode, t, l, seed, label });
      const saved = Store.get(sk, null);
      app.innerHTML = `<div class="play-top"><a href="${fromHome ? '#inicio' : '#' + id}" class="back" aria-label="Voltar para ${fromHome ? 'o início' : g.name}">←<span class="bn">&nbsp;${fromHome ? 'Início' : g.name}</span></a><div class="pt"><b>${label}</b></div><span class="timer" aria-live="off">0:00</span></div>
        <div class="tools"><button type="button" class="btn pri" id="hint">Dica</button><button type="button" class="btn" id="undo">Desfazer</button><button type="button" class="btn" id="restart">Recomeçar</button><button type="button" class="btn ghost" id="rules">Regras</button>${tut ? '<button type="button" class="btn ghost" id="skipTut">Pular treino</button>' : ''}</div>
        ${tut ? '<div class="coach-w"><div class="coach" id="coach" role="note"><span>Travou? Toque em <b>Dica</b>: ela mostra onde olhar e explica o porquê.</span><button type="button" class="coach-x" aria-label="Fechar aviso">×</button></div></div>' : ''}
        <div class="play"><div class="board"></div><aside class="side-w"><div id="say" class="say" hidden></div><div class="side"></div></aside></div>`;
      let time = saved ? saved.time : 0, as = saved ? saved.as : 0, done = false, frozen = false, saveT = 0;
      // relax: free play with no stars, points or ranking, hints as many as wanted. challenge: the modes that count
      const relax = mode === 'free' && !vs, challenge = !tut && !vs && (mode === 'journey' || mode === 'track' || mode === 'daily');
      const paid = !tut && !relax; // a hint costs one 💡 here
      const timerEl = $('.timer'), say = $('#say');
      // stuck helper: after a long pause, or a run of moves that contradict the solution, the game's own hint shows up
      // on its own, free (it does not cost a star). At most NUDGE.max per puzzle, so waiting is not a way to solve it.
      let idle = 0, nudges = 0, streak = 0, lastWrong = 0, nudgeNow = false, gameRef = null;
      const tick = setInterval(() => {
        if (done || frozen || document.visibilityState !== 'visible') return;
        time++; timerEl.textContent = fmt(time);
        if (++idle >= NUDGE.idle[Math.min(nudges, NUDGE.idle.length - 1)]) nudge('idle');
      }, 1000);
      const active = () => { idle = 0; };
      document.addEventListener('pointerdown', active, true); document.addEventListener('keydown', active, true);
      function nudge(why) {
        idle = 0; streak = 0;
        if (!gameRef || done || frozen || tut || nudges >= NUDGE.max || !say.hidden) return; // a hint already on screen: leave it
        nudges++; nudgeNow = true;
        try { gameRef.hint(); } finally { nudgeNow = false; }
        if (say.hidden) return; // the game had nothing to suggest
        say.insertAdjacentHTML('afterbegin', `<p class="nudge-h"><b>💡 Sugestão grátis.</b> ${why === 'idle' ? 'Parece que você parou para pensar.' : 'As últimas jogadas não batem com a solução.'} Ela não tira estrelas.</p>`);
      }
      timerEl.textContent = fmt(time);
      const persist = () => { if (!done) Store.set(sk, { st: game.getState(), time, as }); };
      let hintNow = false;
      const ctx = {
        // every hint and check counts for the stars; a hint asked with the Dica button also spends one 💡
        assist() {
          if (nudgeNow || relax) return; // the automatic suggestion is free, and relax counts nothing
          as++; persist();
          if (hintNow && paid) { hintNow = false; const P = gp(id); P.fh = { ...(P.fh || {}), [`${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`]: 1 }; saveProg(); drawHint(); }
        },
        // the word games report this puzzle's extra points; the best total per puzzle is kept
        extra(n) {
          if (relax || vs) return; // free puzzles are endless: no extra points there
          const P = gp(id), before = wallet().free;
          if (n > ((P.xp || {})[key] || 0)) { P.xp = { ...(P.xp || {}), [key]: n }; saveProg(); }
          drawHint(); if (wallet().free > before) toast('🎁 Você ganhou <b>uma dica 💡</b>!');
        },
        extras: () => wallet(),
        // the goal is met but the player may keep playing (Sete Letras): the level's time stops here
        goal() { frozen = true; timerEl.classList.add('frozen'); persist(); },
        // used by the toolbar button and by games' own "Recomeçar" buttons (after losing, for example)
        spoil() { as = Math.max(as, 3); persist(); },
        restart() { game.restart(); time = 0; timerEl.textContent = fmt(0); ctx.say(''); persist(); },
        save() {
          clearTimeout(saveT); saveT = setTimeout(persist, 300);
          // games that know their solution report how many cells contradict it: a move that adds one is a mistake
          if (gameRef && gameRef.wrong && !nudgeNow) {
            const w = gameRef.wrong();
            if (w > lastWrong) { if (++streak >= NUDGE.streak) nudge('errors'); } else streak = 0;
            lastWrong = w;
          }
        },
        say(html, actions = []) {
          if (!html) { say.hidden = true; say.innerHTML = ''; return; }
          say.hidden = false; say.innerHTML = `<div>${html}</div>${actions.length ? `<div class="row-btns">${actions.map((a, k) => `<button type="button" class="btn ${k ? '' : 'pri'}" data-x="${k}">${a.label}</button>`).join('')}</div>` : ''}`;
          say.querySelectorAll('[data-x]').forEach(b => b.onclick = () => actions[+b.dataset.x].fn());
          if (innerWidth < 900) say.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        },
        // info: optional HTML the game adds to the win dialog (a summary, the full answer list)
        solved(info = '') {
          if (done) return; done = true; clearInterval(tick);
          ['#hint', '#undo', '#restart'].forEach(q => { const b = $(q); if (b) b.disabled = true; });
          const st = as === 0 ? 3 : as <= 2 ? 2 : 1; const P = gp(id);
          const first = challenge && (mode === 'daily' ? !P.dy[today()] : !P.lv[key]);
          // win log for the daily goal and the weekly event, and the 💡 points of a level's first win (best stars count)
          let gain = 0, got = [];
          if (challenge) {
            const wk = `${today()}|${key}`; P.wd = { ...(P.wd || {}), [wk]: Math.max(st, (P.wd || {})[wk] || 0) };
            const xk = `w-${key}`, had = (P.xp || {})[xk] || 0; if (WIN_XP[st] > had) { gain = WIN_XP[st] - had; P.xp = { ...(P.xp || {}), [xk]: WIN_XP[st] }; }
          }
          if (mode === 'track' || J) { const prev = P.lv[key]; if (!prev || prev.s < st || (prev.s === st && prev.t > time)) P.lv[key] = J ? { s: st, t: time, d: t } : { s: st, t: time }; }
          // the chest at the end of each chapter: extra points worth one free hint, once
          const chest = J && J.chest && !(P.xp || {})[`cap-${l}`]; if (chest) P.xp = { ...(P.xp || {}), [`cap-${l}`]: CHEST };
          if (mode === 'daily') P.dy[today()] = 1;
          if (tut) { P.tu = 1; P.ls[g.lessons[0].id] = 1; }
          saveProg(); Store.del(sk); if (!tut) Store.del('last');
          if (challenge) got = grant();
          // the ranking counts each level once (its first win), and the daily challenge once a day
          const ranked = first && Store.get('rank', null) && CDL.cloud && CDL.cloud.user;
          if (ranked) chain(['js/ranking.js']).then(() => CDL.ranking.report({ id, s: st, t, time, daily: mode === 'daily' })).catch(() => { });
          const unlocked = newAch();
          if (tut) {
            // the practice was the first level: send a player who only wanted the track on to the next one
            const d = !tut.hub && tut.mode === 'track' && tut.t === 0 && tut.l === 0 ? { mode: 'track', t: 0, l: 1 } : tut;
            return setTimeout(() => modal(`<h2>Pronto!</h2><p>Você já sabe jogar <b>${g.name}</b>.</p>${stars(st)}<p>Tempo: <b>${fmt(time)}</b> · Dicas: <b>${as}</b></p>${info}${achLine(unlocked)}`,
              [{ label: 'Ver as lições', fn: () => lesson(id, Math.min(1, g.lessons.length - 1)) }, { label: destLabel(g, d), primary: true, fn: () => goDest(id, d) }]), 450);
          }
          const next = J ? ['journey', 0, l + 1] : mode === 'track' ? ['track', t, l + 1] : null, nJ = J && jInfo(id, l + 1);
          const k = mode === 'daily' ? streakNow() : null;
          const shareText = [`Caderno de Lógica · ${g.name}`, `${label} · ${fmt(time)} · ${'★'.repeat(st)}${'☆'.repeat(3 - st)} · ${as ? `${as} dica${as > 1 ? 's' : ''}` : 'sem dicas'}`,
            k && k.current > 1 ? `🔥 ${k.current} dias seguidos` : '', `Consegue bater? ${SITE}#vs/${id}/${t}/${s}/${time}/${st}`].filter(Boolean).join('\n');
          // better result: more stars, then less time
          const beat = vs && (st > vs.s || (st === vs.s && time < vs.time)), tie = vs && st === vs.s && time === vs.time;
          const vsHTML = vs ? `<p class="vs-res">Você: <b>${fmt(time)}</b> ${stars(st)}<br>Amigo: <b>${fmt(vs.time)}</b> ${stars(vs.s)}</p><p class="vs-verdict"><b>${tie ? 'Empate!' : beat ? 'Você venceu o desafio!' : 'Seu amigo venceu desta vez.'}</b> Compartilhe para devolver o desafio.</p>` : '';
          const w = wallet(), earn = challenge ? `<p class="small">💡 ${gain ? `+${gain} pontos de dica (a cada ${XP_PER_HINT}, uma dica). ` : ''}Você tem <b>${w.free} ${w.free === 1 ? 'dica' : 'dicas'}</b>; faltam ${w.next} pontos para a próxima.</p>` : '';
          const gotHTML = got.map(x => `<p class="ach-new">${x}</p>`).join('');
          if (relax) return setTimeout(() => modal(`<h2>Resolvido!</h2><p>Tempo: <b>${fmt(time)}</b></p><p class="small muted">Modo relax: sem estrelas, pontos ou ranking.</p>${info}`,
            [{ label: 'Voltar', fn: () => { const to = fromHome ? '#inicio' : '#' + id; location.hash === to ? route() : (location.hash = to.slice(1)); } }, { label: 'Outro no modo relax', primary: true, fn: () => start(id, 'free', t, 0, Date.now() >>> 0) }]), 450);
          setTimeout(() => modal(`<h2>Resolvido!</h2>${stars(st)}<p>Tempo: <b>${fmt(time)}</b> · Dicas e verificações: <b>${as}</b></p>${st < 3 ? '<p class="small muted">Resolva sem dicas para ganhar 3 estrelas.</p>' : ''}${earn}${gotHTML}${k ? `<p class="streak-won">🔥 <b>${k.current} ${k.current === 1 ? 'dia seguido' : 'dias seguidos'}</b> de desafio do dia</p>` : ''}${ranked ? `<p class="small">🏆 +${CDL.rankPts(st, t)} pontos no <a href="#ranking">ranking da semana</a></p>` : ''}${chest ? '<p class="ach-new"><span aria-hidden="true">🎁</span> Baú do capítulo aberto: <b>uma dica grátis</b>!</p>' : ''}${info}${vsHTML}${achLine(unlocked)}`,
            [{ label: 'Compartilhar', keep: true, fn: () => share(shareText) }, { label: 'Voltar', fn: () => { const to = fromHome ? '#inicio' : '#' + id; location.hash === to ? route() : (location.hash = to.slice(1)); } },
              next ? { label: J ? `Fase ${l + 2}${nJ.kind ? ' ' + KIND[nJ.kind][0] : ''}` : 'Próximo nível', primary: true, fn: () => start(id, ...next) } : { label: 'Outro jogo livre', primary: true, fn: () => start(id, 'free', t, 0, Date.now() >>> 0) }]), 450);
        }
      };
      const game = g.play({ board: $('.board'), side: $('.side') }, pz, ctx);
      if (saved && saved.st) game.setState(saved.st);
      gameRef = game; lastWrong = game.wrong ? game.wrong() : 0;
      const hintB = $('#hint');
      function drawHint() {
        if (!paid) { hintB.textContent = 'Dica'; hintB.setAttribute('aria-label', tut ? 'Dica' : 'Dica, à vontade no modo relax'); return; }
        const n = wallet().free; hintB.textContent = `Dica · 💡${n}`; hintB.title = `Cada dica custa 1 💡. Você tem ${n}.`; hintB.classList.toggle('empty', !n);
      }
      hintB.onclick = () => {
        if (paid && !wallet().free) return modal(`<h2>Sem dicas 💡</h2><p>Você ganha dicas vencendo fases (a primeira vitória de cada fase; 3★ vale mais), abrindo os baús da jornada, cumprindo a meta do dia e as etapas do evento da semana.</p><p class="small muted">Se você parar por um tempo ou errar várias vezes seguidas, uma sugestão grátis aparece sozinha. No modo relax, as dicas são à vontade.</p>`, [{ label: 'Continuar tentando', primary: true }]);
        hintNow = true; try { game.hint(); } finally { hintNow = false; }
      };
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
      // restarting clears the board and the timer; hints already used still count for the stars
      $('#restart').onclick = () => modal('<h2>Recomeçar?</h2><p>Tudo o que você preencheu neste quebra-cabeça será apagado e o tempo volta a zero.</p>', [{ label: 'Cancelar' }, { label: 'Recomeçar', primary: true, fn: () => ctx.restart() }]);
      $('#rules').onclick = () => modal(`<h2>Regras: ${g.name}</h2>${g.lessons[0].pages[0].html}`, [{ label: 'Abrir a escola', fn: () => lesson(id, 0) }, { label: 'Fechar', primary: true }]);
      session = { stop() { clearInterval(tick); document.removeEventListener('pointerdown', active, true); document.removeEventListener('keydown', active, true); persist(); game.destroy(); } };
      scrollTo(0, 0);
    }, 30), () => { if (run === startRun) app.innerHTML = `<div class="band"><p>Não consegui carregar o jogo. Verifique a conexão. <a href="#${id}">Voltar</a></p></div>`; });
  }

  // a challenge link: the same board a friend solved, and the result to beat
  function challenge(id, t, seed, vs) {
    const g = games[id]; home();
    modal(`<h2>Desafio de um amigo</h2><p>Um amigo resolveu um <b>${g.name}</b> (${g.tiers[t].name}) em <b>${fmt(vs.time)}</b> ${stars(vs.s)}.</p><p>Você joga exatamente o mesmo quebra-cabeça. Consegue fazer melhor?</p>`,
      [{ label: 'Agora não', fn: () => history.replaceState(null, '', '#inicio') }, { label: 'Aceitar', primary: true, fn: () => { history.replaceState(null, '', '#' + id); start(id, 'free', t, 0, seed, null, vs); } }]);
  }
  function route() {
    const h = location.hash.slice(1);
    document.querySelectorAll('.modal').forEach(m => m.remove());
    const vs = h.match(/^vs\/([a-z]+)\/(\d)\/(\d{1,10})\/(\d{1,6})\/([1-3])$/);
    if (vs && games[vs[1]] && +vs[2] < games[vs[1]].tiers.length) return challenge(vs[1], +vs[2], +vs[3] >>> 0, { time: +vs[4], s: +vs[5] });
    const rk = h.match(/^ranking(?:\/([a-z]+))?$/); if (rk) return rankScreen(rk[1]);
    if (games[h]) hub(h); else home();
  }
  function rankScreen(gid) {
    leave(); setAcc(null); const my = screen;
    app.innerHTML = '<div class="band"><p class="muted">Abrindo o ranking…</p></div>';
    chain(['js/filtro.js', 'js/ranking.js']).then(() => { if (my === screen) CDL.ranking.show(app, gid); }, () => { if (my === screen) app.innerHTML = '<div class="band"><p>Não consegui abrir o ranking. Verifique a conexão. <a href="#inicio">Voltar ao início</a></p></div>'; });
    scrollTo(0, 0);
  }
  // the account brought progress from another device: reload it and redraw (without interrupting an open game)
  CDL.refresh = force => { prog = Store.get('p', {}); newAch(true); if (!session || force) route(); };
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
