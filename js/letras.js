// Sete Letras: seven letters, one of them required. Find the common words they spell (4+ letters, letters can
// repeat). The answers are common words: Palavra Oculta's list (4-7 letters) plus common longer words
// (js/letras-words.js), never anything offensive or sensitive (js/filtro.js), so every target is reachable from words
// most players know. Any other real word (js/letras-ok.js, ~210k dictionary words and their forms) earns extra points
// instead: they do not count for the level, but every 50 of them give a free hint in any game.
(() => {
  const { U } = CDL, W = window.OCULTA_WORDS, LW = window.LETRAS_WORDS;
  const norm = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const ACC = {}; for (const w of `${W.acc} ${LW.acc}`.split(' ')) ACC[norm(w)] = w;
  const show = w => (ACC[w] || w).toUpperCase();
  const bit = c => 1 << (c.charCodeAt(0) - 97);
  const maskOf = w => [...w].reduce((m, c) => m | bit(c), 0);
  const popcnt = m => { let c = 0; while (m) { m &= m - 1; c++; } return c; };
  const WORDS = [...Object.values(W.ans), LW.long].flatMap(s => s.split(' ')).filter(w => /^[a-z]{4,}$/.test(w) && !CDL.words.blocked(w)).map(w => [w, maskOf(w)]);
  const PANGRAMS = WORDS.filter(([, m]) => popcnt(m) === 7).map(([w]) => w).sort();
  // every word the game accepts: a large file, loaded only when the game opens
  let okReady = null;
  function loadOk() {
    if (okReady) return okReady;
    okReady = new Promise(res => {
      if (window.LETRAS_OK) return res();
      const s = document.createElement('script'); s.src = 'js/letras-ok.js'; s.onload = res; s.onerror = res; document.head.appendChild(s);
    }).then(() => {
      const F = window.LETRAS_OK; if (!F) return null;
      const S = new Set(); let prev = '';
      for (const m of F.matchAll(/([A-Z])([a-z]*)/g)) { prev = prev.slice(0, m[1].charCodeAt(0) - 65) + m[2]; S.add(prev); }
      return S;
    });
    return okReady;
  }

  const RANKS = [[0, 'Começando'], [.1, 'Aquecendo'], [.2, 'Bom'], [.35, 'Muito bom'], [.5, 'Ótimo'], [.65, 'Incrível'], [.8, 'Brilhante'], [1, 'Gênio']];
  const TIERS = [
    { name: 'Iniciante', desc: 'Chegue a Muito bom.', min: 10, max: 25, goal: .35, lesson: 'regras' },
    { name: 'Fácil', desc: 'Chegue a Ótimo.', min: 12, max: 35, goal: .5, lesson: 'regras' },
    { name: 'Médio', desc: 'Chegue a Incrível.', min: 15, max: 45, goal: .65, lesson: 'familias' },
    { name: 'Difícil', desc: 'Chegue a Brilhante.', min: 20, max: 60, goal: .8, lesson: 'completa' },
    { name: 'Mestre', desc: 'Gênio: encontre todas as palavras.', min: 20, max: 70, goal: 1, lesson: 'completa' }
  ];
  const isPangram = (w, letters) => letters.every(c => w.includes(c));
  const points = (w, letters) => (w.length === 4 ? 1 : w.length) + (isPangram(w, letters) ? 7 : 0);
  const rankAt = f => RANKS.filter(([x]) => f >= x - 1e-9).pop()[1];

  function wordsFor(letters, center) {
    const m = letters.reduce((a, c) => a | bit(c), 0), cb = bit(center);
    return WORDS.filter(([, wm]) => (wm & ~m) === 0 && (wm & cb)).map(([w]) => w).sort();
  }
  function generate(t, r) {
    const T = TIERS[t];
    for (let att = 0; att < 200; att++) {
      const p = U.pick(r, PANGRAMS), letters = [...new Set(p)], center = U.pick(r, letters);
      const words = wordsFor(letters, center);
      if (words.length < T.min || words.length > T.max) continue;
      const outer = U.shuffle(r, letters.filter(c => c !== center));
      return { t, center, outer, words, total: words.reduce((a, w) => a + points(w, letters), 0) };
    }
    throw new Error('falhou');
  }

  const ex = (outer, center) => `<div class="lt-hex ex-hex">${outer.slice(0, 3).map(c => `<span class="lt-k">${c}</span>`).join('')}<span class="lt-k mid">${center}</span>${outer.slice(3).map(c => `<span class="lt-k">${c}</span>`).join('')}</div>`;
  const LESSONS = [
    { id: 'regras', title: 'As regras', tier: 0, pages: [
      { html: `<p>Forme palavras com as <b>sete letras</b> do quadro. Cada palavra precisa ter <b>pelo menos 4 letras</b> e usar a <b>letra do meio</b>. As letras podem se repetir.</p>${ex(['A', 'R', 'T', 'O', 'S', 'E'], 'C')}<p>Com essas letras valem CASA, CERTO, CORTE, TROCA… mas não ROSA (falta o C).</p><p><b>Pontos:</b> palavra de 4 letras vale 1; maior que isso vale uma por letra. A palavra que usa <b>as sete letras</b> ganha 7 pontos extras.</p><p>Acentos não importam: digite sem acento. Só contam palavras comuns; uma palavra rara é reconhecida, mas não pontua.</p>` }
    ] },
    { id: 'familias', title: 'Famílias de palavras', tier: 2, pages: [
      { html: '<p>Achou uma palavra? Procure as parentes dela: <b>CORTE</b> puxa <b>CORTA</b>, <b>CORTO</b>, <b>CORTES</b>; um verbo costuma ter várias formas (<b>TOCA</b>, <b>TOCO</b>, <b>TOCAR</b>).</p><p>Troque uma letra de lugar e veja se aparece outra palavra: <b>CASO</b>, <b>COSA</b>, <b>ACOS</b>…</p><p>Use o botão <b>Embaralhar</b>: ver as letras em outra ordem destrava palavras novas.</p>' }
    ] },
    { id: 'completa', title: 'Rumo ao Gênio', tier: 3, pages: [
      { html: '<p>Nos níveis altos é preciso achar quase tudo. Seja sistemático:</p><p>1. Procure primeiro a palavra das <b>sete letras</b>: vale muitos pontos e costuma ter uma terminação comum (-ADO, -AR, -ENTO).</p><p>2. Para cada letra, pense em palavras que <b>começam</b> com ela.</p><p>3. Depois pense em terminações: -A, -O, -AR, -ER, -ADO.</p><p>A dica mostra o tamanho e as duas primeiras letras de uma palavra que falta.</p>' }
    ] }
  ];

  function play(el, pz, ctx) {
    const T = TIERS[pz.t], letters = [pz.center, ...pz.outer], valid = new Set(pz.words), goal = Math.ceil(pz.total * T.goal);
    // extra: real words outside the answers; they earn extra points, kept by the app across games
    let found = [], extra = [], cur = '', outer = pz.outer.slice(), hist = [], okSet = null, done = false;
    loadOk().then(S => { okSet = S; });
    el.board.innerHTML = `<div class="lt-wrap"><p class="lt-in" aria-live="polite" aria-label="Palavra atual"></p><p class="lt-msg small" aria-live="polite"></p><div class="lt-hex"></div>
      <div class="row-btns lt-act"><button type="button" class="btn" data-a="bs" aria-label="Apagar letra">⌫</button><button type="button" class="btn" data-a="mix">Embaralhar</button><button type="button" class="btn pri" data-a="go">Enviar</button></div></div>`;
    el.side.innerHTML = '<div class="lt-rank"><b></b><div class="meter" role="img"><i></i></div><span class="small muted"></span></div><h3 class="lt-h small"></h3><ul class="lt-found"></ul><div class="lt-xp"></div>';
    const $ = s => el.board.querySelector(s) || el.side.querySelector(s);
    const score = () => found.reduce((a, w) => a + points(w, letters), 0);
    function render() {
      $('.lt-in').innerHTML = cur ? [...cur].map(c => `<span class="${c === pz.center ? 'mid' : ''}">${c.toUpperCase()}</span>`).join('') : '<span class="ph">digite ou toque nas letras</span>';
      const key = c => `<button type="button" class="lt-k${c === pz.center ? ' mid' : ''}" data-k="${c}" aria-label="${c.toUpperCase()}${c === pz.center ? ', obrigatória' : ''}">${c.toUpperCase()}</button>`;
      $('.lt-hex').innerHTML = outer.slice(0, 3).map(key).join('') + key(pz.center) + outer.slice(3).map(key).join('');
      const sc = score(), f = sc / pz.total;
      $('.lt-rank b').textContent = `${rankAt(f)} · ${sc} ${sc === 1 ? 'ponto' : 'pontos'}`;
      $('.lt-rank i').style.width = `${Math.min(100, f * 100)}%`;
      $('.lt-rank .meter').setAttribute('aria-label', `${sc} de ${pz.total} pontos`);
      $('.lt-rank span').textContent = sc >= goal ? 'Meta do nível alcançada!' : `Meta: ${rankAt(T.goal)} (${goal} pontos). Faltam ${goal - sc}.`;
      $('.lt-h').textContent = `${found.length} de ${pz.words.length} palavras`;
      $('.lt-found').innerHTML = found.slice().sort().map(w => `<li class="${isPangram(w, letters) ? 'pg' : ''}">${show(w)}</li>`).join('');
      const xp = ctx.extras ? ctx.extras() : null;
      $('.lt-xp').innerHTML = `<h3 class="small">Palavras extras <span class="muted">+${xpNow()} pontos extras</span></h3>${extra.length ? `<ul class="lt-found lt-rare">${extra.slice().sort().map(w => `<li>${show(w)}</li>`).join('')}</ul>` : '<p class="small muted">Palavras que existem mas são raras não contam para a meta: valem pontos extras.</p>'}${xp ? `<p class="small muted">Você tem <b>${xp.total}</b> pontos extras. A cada ${xp.per}, uma dica grátis que não tira estrelas${xp.free ? ` (disponíveis: <b>${xp.free}</b>)` : ''}. Faltam ${xp.next} para a próxima.</p>` : ''}`;
    }
    const xpNow = () => extra.reduce((a, w) => a + points(w, letters), 0);
    const msg = (h, good) => { const m = $('.lt-msg'); m.innerHTML = h; m.classList.toggle('good', !!good); };
    function add(w, quiet) {
      hist.push(found.slice()); found.push(w); cur = '';
      if (!quiet) msg(isPangram(w, letters) ? `<b>${show(w)}</b> usa as sete letras! +${points(w, letters)}` : `<b>${show(w)}</b> +${points(w, letters)}`, true);
      render(); ctx.save();
      if (!done && score() >= goal) { done = true; setTimeout(() => ctx.solved(), 300); }
    }
    function submit() {
      if (done) return; const w = cur;
      if (w.length < 4) return msg('Use pelo menos 4 letras.');
      if (!w.includes(pz.center)) return msg(`Falta a letra do meio, <b>${pz.center.toUpperCase()}</b>.`);
      if (found.includes(w)) { cur = ''; render(); return msg(`Você já achou <b>${show(w)}</b>.`); }
      if (valid.has(w)) return add(w);
      cur = ''; render();
      if (extra.includes(w)) return msg(`Você já achou <b>${show(w)}</b>.`);
      if (!okSet) return msg(window.LETRAS_OK === undefined ? 'Carregando o dicionário…' : `Não conheço <b>${w.toUpperCase()}</b>.`);
      if (CDL.words.offensive(w)) return msg('Essa palavra não vale aqui.');
      if (!okSet.has(w)) return msg(`Não conheço <b>${w.toUpperCase()}</b>.`);
      // a real word that is not one of the answers: extra points
      extra.push(w); const p = points(w, letters);
      if (ctx.extra) ctx.extra(xpNow());
      msg(`<b>${show(w)}</b> é rara: não conta para a meta, mas vale <b>+${p} ponto${p > 1 ? 's' : ''} extra${p > 1 ? 's' : ''}</b>.`, true);
      render(); ctx.save();
    }
    function key(k) {
      if (done) return;
      if (k === 'go') return submit();
      if (k === 'bs') cur = cur.slice(0, -1);
      else if (k === 'mix') outer = U.shuffle(Math.random, outer.slice());
      else if (letters.includes(k) && cur.length < 20) cur += k;
      msg(''); render();
    }
    el.board.addEventListener('click', e => { const b = e.target.closest('[data-k],[data-a]'); if (b) key(b.dataset.k || b.dataset.a); });
    const onKey = e => {
      if (e.ctrlKey || e.metaKey || e.altKey || !document.querySelector('.lt-wrap') || e.target.closest('input,textarea,dialog') || document.querySelector('.modal')) return;
      if (e.key === 'Enter') { key('go'); e.preventDefault(); return; }
      if (e.key === 'Backspace') { key('bs'); e.preventDefault(); return; }
      const c = norm(e.key); if (e.key.length === 1 && /^[a-z]$/.test(c)) { key(c); e.preventDefault(); }
    };
    document.addEventListener('keydown', onKey);
    function hint() {
      if (done) return; ctx.assist();
      const left = pz.words.filter(w => !found.includes(w)).sort((a, b) => a.length - b.length || a.localeCompare(b));
      const w = left.find(x => isPangram(x, letters) && found.length >= pz.words.length / 2) || left[0];
      ctx.say(`<p>Falta${left.length > 1 ? 'm' : ''} ${left.length} palavra${left.length > 1 ? 's' : ''}. Uma delas tem <b>${w.length} letras</b> e começa com <b>${show(w).slice(0, 2)}</b>.</p>`, [{ label: 'Revelar', fn: () => { ctx.say(''); add(w, true); msg(`Revelada: <b>${show(w)}</b>`); } }]);
    }
    render();
    return {
      hint,
      undo() { if (cur) { cur = cur.slice(0, -1); render(); } else if (hist.length && !done) { found = hist.pop(); msg(''); render(); ctx.save(); } },
      restart() { found = []; hist = []; cur = ''; done = false; msg(''); render(); }, // extra words stay: they are already counted
      getState: () => ({ f: found, x: extra }),
      setState(s) { if (s && Array.isArray(s.f)) { found = s.f.filter(w => valid.has(w)); extra = Array.isArray(s.x) ? s.x.filter(w => typeof w === 'string' && !valid.has(w)) : []; render(); } },
      destroy() { document.removeEventListener('keydown', onKey); }
    };
  }
  const thumb = '<svg viewBox="0 0 90 90" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="3"><rect x="6" y="10" width="22" height="22" rx="5"/><rect x="34" y="10" width="22" height="22" rx="5"/><rect x="62" y="10" width="22" height="22" rx="5"/><rect x="6" y="58" width="22" height="22" rx="5"/><rect x="34" y="58" width="22" height="22" rx="5"/><rect x="62" y="58" width="22" height="22" rx="5"/></g><rect x="31" y="33" width="28" height="24" rx="6" fill="currentColor"/><g font-size="14" font-weight="800" text-anchor="middle" fill="currentColor"><text x="17" y="26">S</text><text x="45" y="26">E</text><text x="73" y="26">T</text><text x="17" y="74">L</text><text x="45" y="74">R</text><text x="73" y="74">A</text></g><text x="45" y="50" font-size="15" font-weight="800" text-anchor="middle" fill="var(--paper)">E</text></svg>';
  CDL.register({ id: 'letras', ver: 2, name: 'Sete Letras', tagline: 'Quantas palavras cabem em sete letras?', win: 'Você vence quando seus pontos chegam à meta do nível, formando palavras que usam a letra do meio.', accent: 'lt', thumb, tiers: TIERS, lessons: LESSONS, generate, play, _test: { generate, loadOk, wordsFor, points, PANGRAMS, WORDS } });
})();
