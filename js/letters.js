// Sete Letras: seven letters, one of them required. Spell words with them (4+ letters, letters can repeat) to meet the
// level's goals: one long word, some medium and some short ones, whichever they are. The answer list is made of common
// words: Palavra Oculta's list (4-7 letters) plus common longer words (js/letters-words.js), never anything offensive or
// sensitive (js/filter.js), so the goals are always reachable with words most players know. Any other real word
// (js/letters-ok.js, ~210k dictionary words and their forms) counts too. Words beyond the goals are a bonus.
(() => {
  const { U } = CDL, W = window.OCULTA_WORDS, LW = window.LETRAS_WORDS;
  const norm = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const ACC = {}; for (const w of `${W.acc} ${LW.acc}`.split(' ')) ACC[norm(w)] = w;
  const show = w => (ACC[w] || w).toUpperCase();
  const bit = c => 1 << (c.charCodeAt(0) - 97);
  const maskOf = w => [...w].reduce((m, c) => m | bit(c), 0);
  const { popcnt } = U;
  const WORDS = [...Object.values(W.ans), LW.long].flatMap(s => s.split(' ')).filter(w => /^[a-z]{4,}$/.test(w) && !CDL.words.blocked(w)).map(w => [w, maskOf(w)]);
  const PANGRAMS = WORDS.filter(([, m]) => popcnt(m) === 7).map(([w]) => w).sort();
  // every word the game accepts: a large file, loaded only when the game opens
  let okReady = null;
  function loadOk() {
    if (okReady) return okReady;
    okReady = new Promise(res => {
      if (window.LETRAS_OK) return res();
      const s = document.createElement('script'); s.src = 'js/letters-ok.js'; s.onload = res; s.onerror = res; document.head.appendChild(s);
    }).then(() => {
      const F = window.LETRAS_OK; if (!F) return null;
      const S = new Set(); let prev = '';
      for (const m of F.matchAll(/([A-Z])([a-z]*)/g)) { prev = prev.slice(0, m[1].charCodeAt(0) - 65) + m[2]; S.add(prev); }
      return S;
    });
    return okReady;
  }

  // Each level asks for a few words by size, whichever ones the player finds: one hard word, some medium ones, some
  // easy ones. A word counts for the hardest goal it fits that still has room; every other word is a bonus and earns
  // extra points (every 50 give a free hint in any game). Meeting the goals wins the stars; the player can then finish
  // or keep looking for bonus words, and the end screen lists every answer.
  const G = (n, len, pg) => ({ n, len, pg: !!pg });
  const TIERS = [
    { name: 'Iniciante', desc: '1 palavra de 6+ letras, 2 de 5+ e 3 de 4+.', goals: [G(1, 6), G(2, 5), G(3, 4)], min: 10, max: 30, lesson: 'regras' },
    { name: 'Fácil', desc: '1 palavra de 7+ letras, 3 de 5+ e 4 de 4+.', goals: [G(1, 7), G(3, 5), G(4, 4)], min: 12, max: 40, lesson: 'regras' },
    { name: 'Médio', desc: '1 palavra de 7+ letras, 4 de 5+ e 5 de 4+.', goals: [G(1, 7), G(4, 5), G(5, 4)], min: 15, max: 50, lesson: 'familias' },
    { name: 'Difícil', desc: 'A palavra das sete letras, 5 de 5+ e 6 de 4+.', goals: [G(1, 7, 1), G(5, 5), G(6, 4)], min: 18, max: 60, lesson: 'completa' },
    { name: 'Mestre', desc: 'A palavra das sete letras, 7 de 5+ e 8 de 4+.', goals: [G(1, 7, 1), G(7, 5), G(8, 4)], min: 22, max: 70, lesson: 'completa' }
  ];
  const isPangram = (w, letters) => letters.every(c => w.includes(c));
  const points = (w, letters) => (w.length === 4 ? 1 : w.length) + (isPangram(w, letters) ? 7 : 0);
  const fits = (g, w, letters) => w.length >= g.len && (!g.pg || isPangram(w, letters));
  const goalName = g => g.pg ? `${g.n === 1 ? 'A palavra' : `${g.n} palavras`} das sete letras` : `${g.n} palavra${g.n > 1 ? 's' : ''} de ${g.len}+ letras`;
  // which found words fill which goal: the goals are nested (hardest first), so filling them in order, cheapest words
  // first, fills as many slots as possible and leaves the most points as bonus
  function assign(goals, words, letters) {
    const left = words.slice().sort((a, b) => points(a, letters) - points(b, letters) || a.localeCompare(b)), used = new Set();
    const fill = goals.map(g => { const got = []; for (const w of left) if (got.length < g.n && !used.has(w) && fits(g, w, letters)) { got.push(w); used.add(w); } return got; });
    return { fill, bonus: words.filter(w => !used.has(w)), met: fill.every((f, k) => f.length >= goals[k].n) };
  }

  function wordsFor(letters, center) {
    const m = letters.reduce((a, c) => a | bit(c), 0), cb = bit(center);
    return WORDS.filter(([, wm]) => (wm & ~m) === 0 && (wm & cb)).map(([w]) => w).sort();
  }
  function generate(t, r) {
    const T = TIERS[t];
    for (let att = 0; att < 300; att++) {
      const p = U.pick(r, PANGRAMS), letters = [...new Set(p)], center = U.pick(r, letters);
      const words = wordsFor(letters, center);
      if (words.length < T.min || words.length > T.max) continue;
      // the goals must be reachable with common words alone, with room to choose
      if (!assign(T.goals, words, letters).met) continue;
      if (T.goals.slice(1).some(g => words.filter(w => fits(g, w, letters)).length < T.goals.filter(h => h.len >= g.len).reduce((a, h) => a + h.n, 0) + 2)) continue;
      const outer = U.shuffle(r, letters.filter(c => c !== center));
      return { t, center, outer, words };
    }
    throw new Error('falhou');
  }

  const ex = (outer, center) => `<div class="lt-hex ex-hex">${outer.slice(0, 3).map(c => `<span class="lt-k">${c}</span>`).join('')}<span class="lt-k mid">${center}</span>${outer.slice(3).map(c => `<span class="lt-k">${c}</span>`).join('')}</div>`;
  const LESSONS = [
    { id: 'regras', title: 'As regras', tier: 0, pages: [
      { html: `<p>Forme palavras com as <b>sete letras</b> do quadro. Cada palavra precisa ter <b>pelo menos 4 letras</b> e usar a <b>letra do meio</b>. As letras podem se repetir.</p>${ex(['A', 'R', 'T', 'O', 'S', 'E'], 'C')}<p>Com essas letras valem CASA, CERTO, CORTE, TROCA… mas não ROSA (falta o C).</p><p><b>Metas:</b> cada fase pede algumas palavras por tamanho, quaisquer que sejam: uma <b>difícil</b> (longa), algumas <b>médias</b> e algumas <b>fáceis</b>. Cumpriu as metas, a fase está ganha: finalize ou continue procurando.</p><p><b>Bônus:</b> toda palavra além das metas vale pontos extras (4 letras: 1 ponto; maior: uma por letra; usando as sete letras: +7). A cada ${CDL.RULES.hints.per} pontos extras na jornada ou no desafio do dia, você ganha uma dica 💡.</p><p>Acentos não importam: digite sem acento.</p>` }
    ] },
    { id: 'familias', title: 'Famílias de palavras', tier: 2, pages: [
      { html: '<p>Achou uma palavra? Procure as parentes dela: <b>CORTE</b> puxa <b>CORTA</b>, <b>CORTO</b>, <b>CORTES</b>; um verbo costuma ter várias formas (<b>TOCA</b>, <b>TOCO</b>, <b>TOCAR</b>).</p><p>Troque uma letra de lugar e veja se aparece outra palavra: <b>CASO</b>, <b>COSA</b>, <b>ACOS</b>…</p><p>Use o botão <b>Embaralhar</b>: ver as letras em outra ordem destrava palavras novas.</p>' }
    ] },
    { id: 'completa', title: 'A palavra das sete letras', tier: 3, pages: [
      { html: '<p>Nos níveis altos, a meta difícil é a palavra que usa <b>as sete letras</b>. Ela costuma ter uma terminação comum: -ADO, -AR, -ENTO, -ANDO.</p><p>Procure primeiro as terminações que as letras permitem e monte o começo com o que sobrar.</p><p>Palavras longas também contam para as metas menores: se você achar duas de sete letras, a segunda vale como média.</p><p>A dica mostra o tamanho e as duas primeiras letras de uma palavra que ajuda numa meta que falta.</p>' }
    ] }
  ];

  function play(el, pz, ctx) {
    const T = TIERS[pz.t], letters = [pz.center, ...pz.outer], valid = new Set(pz.words);
    // found: common answers; extra: other real dictionary words. Both count for the goals and the bonus.
    let found = [], extra = [], cur = '', outer = pz.outer.slice(), hist = [], okSet = null, met = false, done = false, unknown = 0;
    loadOk().then(S => { okSet = S; });
    el.board.innerHTML = `<div class="lt-wrap"><p class="lt-in" aria-live="polite" aria-label="Palavra atual"></p><p class="lt-msg small" aria-live="polite"></p><div class="lt-hex"></div>
      <div class="row-btns lt-act"><button type="button" class="btn" data-a="bs" aria-label="Apagar letra">⌫</button><button type="button" class="btn" data-a="mix">Embaralhar</button><button type="button" class="btn pri" data-a="go">Enviar</button></div>
      <button type="button" class="btn lt-end" data-a="end" hidden>Finalizar fase</button></div>`;
    el.side.innerHTML = '<div class="lt-goals"><h3 class="small">Metas da fase</h3><ul></ul><p class="small muted lt-st"></p></div><h3 class="lt-h small"></h3><ul class="lt-found"></ul><div class="lt-xp"></div>';
    const $ = s => el.board.querySelector(s) || el.side.querySelector(s);
    const all = () => [...found, ...extra];
    const state = () => assign(T.goals, all(), letters);
    const bonusPts = a => a.bonus.reduce((s, w) => s + points(w, letters), 0);
    const li = w => `<li class="${isPangram(w, letters) ? 'pg' : ''}${valid.has(w) ? '' : ' rare'}">${show(w)}</li>`;
    function render() {
      $('.lt-in').innerHTML = cur ? [...cur].map(c => `<span class="${c === pz.center ? 'mid' : ''}">${c.toUpperCase()}</span>`).join('') : '<span class="ph">digite ou toque nas letras</span>';
      const key = c => `<button type="button" class="lt-k${c === pz.center ? ' mid' : ''}" data-k="${c}" aria-label="${c.toUpperCase()}${c === pz.center ? ', obrigatória' : ''}">${c.toUpperCase()}</button>`;
      $('.lt-hex').innerHTML = outer.slice(0, 3).map(key).join('') + key(pz.center) + outer.slice(3).map(key).join('');
      const a = state(), lvl = ['difícil', 'média', 'fácil'];
      $('.lt-goals ul').innerHTML = T.goals.map((g, k) => { const n = Math.min(a.fill[k].length, g.n), ok = n >= g.n;
        return `<li class="${ok ? 'ok' : ''}"><span class="lt-ck" aria-hidden="true">${ok ? '✓' : ''}</span><span><b>${goalName(g)}</b> <span class="muted">(${lvl[k]})</span></span><span class="lt-n">${n}/${g.n}</span></li>`; }).join('');
      $('.lt-st').textContent = a.met ? 'Metas cumpridas! Finalize ou continue achando palavras bônus.' : 'Qualquer palavra que caiba numa meta conta. As outras são bônus.';
      $('.lt-end').hidden = !met || done;
      const n = all().length;
      $('.lt-h').textContent = `${n} palavra${n === 1 ? '' : 's'} · ${a.bonus.length} bônus`;
      $('.lt-found').innerHTML = all().sort().map(li).join('');
      const xp = ctx.extras ? ctx.extras() : null;
      $('.lt-xp').innerHTML = `<h3 class="small">Bônus <span class="muted">+${bonusPts(a)} pontos extras</span></h3>${xp ? `<p class="small muted">Você tem <b>${xp.total}</b> pontos extras. A cada ${xp.per}, mais uma dica 💡 (você tem <b>${xp.free}</b>). Faltam ${xp.next} para a próxima.</p>` : ''}`;
    }
    const msg = (h, good) => { const m = $('.lt-msg'); m.innerHTML = h; m.classList.toggle('good', !!good); };
    // after every new word: extra points for the bonus, and the goal check. b0: bonus points before the word (a new
    // short word can take a goal slot and turn a longer one into bonus, so the gain is not always the word's own points)
    function after(w, quiet, rare, b0) {
      const a = state(), gain = bonusPts(a) - b0;
      if (ctx.extra) ctx.extra(bonusPts(a));
      if (!quiet) {
        const kind = gain > 0 ? ` · bônus: <b>+${gain} ponto${gain > 1 ? 's' : ''} extra${gain > 1 ? 's' : ''}</b>` : '';
        msg(`<b>${show(w)}</b>${isPangram(w, letters) ? ' usa as sete letras!' : ''}${rare ? ' é rara, mas vale!' : ''}${kind || ' conta para a meta'}`, true);
      }
      cur = ''; render(); ctx.save();
      if (!met && a.met) reach();
    }
    function reach() {
      met = true; render(); if (ctx.goal) ctx.goal();
      ctx.say('<p><b>Metas cumpridas!</b> A fase está ganha e o relógio parou. Finalize agora ou continue procurando: cada palavra a mais é bônus.</p>', [{ label: 'Finalizar fase', fn: finish }, { label: 'Continuar procurando', fn: () => ctx.say('') }]);
    }
    function finish() {
      if (done || !met) return; done = true; ctx.say(''); render();
      const a = state(), mine = new Set(all()), miss = pz.words.filter(w => !mine.has(w));
      ctx.solved(`<div class="lt-sum"><p>Você achou <b>${mine.size} palavra${mine.size > 1 ? 's' : ''}</b>, ${a.bonus.length} além das metas: <b>+${bonusPts(a)} pontos extras</b>.</p>
        <h3 class="small">Todas as palavras</h3><ul class="lt-found lt-all">${[...pz.words, ...extra].sort().map(w => `<li class="${mine.has(w) ? 'got' : 'miss'}${isPangram(w, letters) ? ' pg' : ''}${valid.has(w) ? '' : ' rare'}">${show(w)}</li>`).join('')}</ul>
        <p class="small muted">${miss.length ? `Em cinza, as ${miss.length} que faltaram.` : 'Você achou todas as palavras comuns!'}${extra.length ? ' Em itálico, as raras que você achou.' : ''}</p></div>`);
    }
    function add(w, quiet) { const b0 = bonusPts(state()); hist.push(found.slice()); found.push(w); after(w, quiet, false, b0); }
    function submit() {
      if (done) return; const w = cur;
      if (w.length < 4) return msg('Use pelo menos 4 letras.');
      if (!w.includes(pz.center)) return msg(`Falta a letra do meio, <b>${pz.center.toUpperCase()}</b>.`);
      if (found.includes(w) || extra.includes(w)) { cur = ''; render(); return msg(`Você já achou <b>${show(w)}</b>.`); }
      if (valid.has(w)) return add(w);
      cur = ''; render();
      if (!okSet) return msg(window.LETRAS_OK === undefined ? 'Carregando o dicionário…' : `Não conheço <b>${w.toUpperCase()}</b>.`);
      if (CDL.words.offensive(w)) return msg('Essa palavra não vale aqui.');
      // guessing at random: every 5 unknown words count as a mistake
      if (!okSet.has(w)) { if (++unknown % 5 === 0) ctx.mistake(); return msg(`Não conheço <b>${w.toUpperCase()}</b>.`); }
      // a real word outside the common answers: it counts like any other
      const b0 = bonusPts(state()); extra.push(w); after(w, false, true, b0);
    }
    function key(k) {
      if (done) return;
      if (k === 'end') return finish();
      if (k === 'go') return submit();
      if (k === 'bs') cur = cur.slice(0, -1);
      else if (k === 'mix') outer = U.shuffle(Math.random, outer.slice());
      else if (letters.includes(k) && cur.length < 20) cur += k;
      msg(''); render();
    }
    el.board.addEventListener('click', e => { const b = e.target.closest('[data-k],[data-a]'); if (b) key(b.dataset.k || b.dataset.a); });
    const onKey = e => {
      if (e.ctrlKey || e.metaKey || e.altKey || !document.querySelector('.lt-wrap') || e.target.closest('input,textarea,dialog,button') || document.querySelector('.modal')) return;
      if (e.key === 'Enter') { key('go'); e.preventDefault(); return; }
      if (e.key === 'Backspace') { key('bs'); e.preventDefault(); return; }
      const c = norm(e.key); if (e.key.length === 1 && /^[a-z]$/.test(c)) { key(c); e.preventDefault(); }
    };
    document.addEventListener('keydown', onKey);
    function hint() {
      if (done) return;
      // once the goals are met a hint costs nothing: it only offers to finish
      if (met) return reach();
      ctx.assist();
      // the shortest missing word that fills one more goal slot
      const slots = ws => assign(T.goals, ws, letters).fill.reduce((a, f) => a + f.length, 0), now = slots(all());
      const left = pz.words.filter(w => !found.includes(w)).sort((a, b) => a.length - b.length || a.localeCompare(b));
      const w = left.find(x => slots([...all(), x]) > now) || left[0];
      ctx.say(`<p>Uma palavra que ajuda na meta tem <b>${w.length} letras</b> e começa com <b>${show(w).slice(0, 2)}</b>.</p>`, [{ label: 'Revelar', fn: () => { ctx.say(''); msg(`Revelada: <b>${show(w)}</b>`); add(w, true); } }]);
    }
    render();
    return {
      hint,
      // letters can be undone; words only until the goals are met (the stars are decided then)
      undo() { if (cur) { cur = cur.slice(0, -1); render(); } else if (hist.length && !met) { found = hist.pop(); msg(''); render(); ctx.save(); } },
      restart() { found = []; extra = []; hist = []; cur = ''; met = false; done = false; msg(''); ctx.say(''); render(); },
      getState: () => ({ f: found, x: extra }),
      setState(s) {
        if (!s || !Array.isArray(s.f)) return;
        found = s.f.filter(w => valid.has(w)); extra = Array.isArray(s.x) ? s.x.filter(w => typeof w === 'string' && !valid.has(w)) : [];
        if (state().met) { met = true; if (ctx.goal) ctx.goal(); }
        render();
      },
      destroy() { document.removeEventListener('keydown', onKey); }
    };
  }
  const thumb = '<svg viewBox="0 0 90 90" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="3"><rect x="6" y="10" width="22" height="22" rx="5"/><rect x="34" y="10" width="22" height="22" rx="5"/><rect x="62" y="10" width="22" height="22" rx="5"/><rect x="6" y="58" width="22" height="22" rx="5"/><rect x="34" y="58" width="22" height="22" rx="5"/><rect x="62" y="58" width="22" height="22" rx="5"/></g><rect x="31" y="33" width="28" height="24" rx="6" fill="currentColor"/><g font-size="14" font-weight="800" text-anchor="middle" fill="currentColor"><text x="17" y="26">S</text><text x="45" y="26">E</text><text x="73" y="26">T</text><text x="17" y="74">L</text><text x="45" y="74">R</text><text x="73" y="74">A</text></g><text x="45" y="50" font-size="15" font-weight="800" text-anchor="middle" fill="var(--paper)">E</text></svg>';
  // exercises (CDL.drill): on these lesson pages the player does the step instead of reading it
  for (const [id, p, t] of [
    ['regras', 0, { ask: 'Letras do quadro: A, R, T, O, S, E e o <b>C</b> no meio. Qual palavra vale?', opts: ['TROCA', 'ROSA', 'CALOR', 'RATO'], ans: 0,
      why: ['', 'ROSA não usa o C, a letra do meio.', 'CALOR tem L, que não está no quadro.', 'RATO não usa o C, a letra do meio.'],
      ok: 'TROCA tem 5 letras (pelo menos 4), usa só letras do quadro e passa pelo C do meio.' }]
  ]) LESSONS.find(L => L.id === id).pages[p].try = t;
  CDL.register({ id: 'letras', answer: pz => [[pz.center, ...pz.outer].sort().join('')], ver: 3, name: 'Sete Letras', tagline: 'Quantas palavras cabem em sete letras?', win: 'Você vence quando cumpre as metas da fase: uma palavra longa, algumas médias e algumas curtas, quaisquer que sejam, sempre usando a letra do meio. Depois, finalize ou continue achando palavras bônus.', accent: 'lt', thumb, tiers: TIERS, lessons: LESSONS, generate, play, _test: { generate, loadOk, wordsFor, points, assign, PANGRAMS, WORDS } });
})();
