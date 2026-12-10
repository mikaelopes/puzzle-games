// Palavra Oculta (hidden word): find the word in a few tries. Each letter of a guess says right spot, elsewhere or absent.
(() => {
  const { U } = CDL, W = window.OCULTA_WORDS;
  const norm = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  // answers never include offensive or sensitive words (js/filter.js); guesses may be any real word
  const ANS = {}; for (const n in W.ans) ANS[n] = W.ans[n].split(' ').filter(w => !CDL.words.blocked(w));
  const ACC = {}; for (const w of W.acc.split(' ')) ACC[norm(w)] = w;
  const show = w => (ACC[w] || w).toUpperCase();
  // accepted guesses: a large file, loaded only when the game opens
  let okReady = null;
  function loadOk() {
    if (okReady) return okReady;
    okReady = new Promise(res => {
      if (window.OCULTA_OK) return res();
      const s = document.createElement('script'); s.src = 'js/secret-word-ok.js'; s.onload = res; s.onerror = res; document.head.appendChild(s);
    }).then(() => { const O = window.OCULTA_OK; if (!O) return null; const S = {}; for (const n in O) { S[n] = new Set(); for (let i = 0; i < O[n].length; i += +n) S[n].add(O[n].slice(i, i + +n)); } return S; });
    return okReady;
  }
  const TIERS = [
    { name: 'Iniciante', desc: '4 letras, 7 tentativas, palavras bem comuns.', n: 4, tries: 7, top: .45, lesson: 'regras' },
    { name: 'Fácil', desc: '5 letras, 6 tentativas, palavras comuns.', n: 5, tries: 6, top: .5, lesson: 'regras' },
    { name: 'Médio', desc: '5 letras, 6 tentativas.', n: 5, tries: 6, top: 1, lesson: 'abertura' },
    { name: 'Difícil', desc: '6 letras, 6 tentativas.', n: 6, tries: 6, top: 1, lesson: 'eliminar' },
    { name: 'Mestre', desc: '7 letras, 7 tentativas, e todo palpite tem que usar as pistas já descobertas.', n: 7, tries: 7, top: 1, strict: true, lesson: 'rigoroso' }
  ];
  function generate(t, r) {
    const T = TIERS[t], L = ANS[T.n], pool = L.slice(0, Math.max(60, Math.round(L.length * T.top)));
    return { t, w: U.pick(r, pool) };
  }
  // 2 = right spot, 1 = in the word elsewhere, 0 = absent (repeated letters counted correctly)
  function score(g, a) {
    const n = a.length, res = new Array(n).fill(0), left = {};
    for (let i = 0; i < n; i++) if (g[i] === a[i]) res[i] = 2; else left[a[i]] = (left[a[i]] || 0) + 1;
    for (let i = 0; i < n; i++) if (res[i] !== 2 && left[g[i]]) { res[i] = 1; left[g[i]]--; }
    return res;
  }
  const code = r => r.join('');
  // strict mode: right-spot letters must stay put and elsewhere letters must be used
  function strictErr(g, hist) {
    for (const h of hist) {
      const need = {};
      for (let i = 0; i < g.length; i++) {
        if (h.r[i] === 2 && g[i] !== h.w[i]) return `A ${i + 1}ª letra tem de ser <b>${h.w[i].toUpperCase()}</b>.`;
        if (h.r[i] >= 1) need[h.w[i]] = (need[h.w[i]] || 0) + 1;
      }
      for (const c in need) { const have = [...g].filter(x => x === c).length; if (have < need[c]) return `O palpite tem de usar a letra <b>${c.toUpperCase()}</b>${need[c] > 1 ? ` ${need[c]} vezes` : ''}.`; }
    }
    return '';
  }
  const fits = (w, hist) => hist.every(h => code(score(h.w, w)) === code(h.r));
  // best guess: the one that splits the remaining candidates into the most groups
  function bestGuess(cands, pool, r) {
    if (cands.length <= 2) return cands[0];
    const tryList = (pool.length > 260 ? U.shuffle(r, pool.slice()).slice(0, 260) : pool).concat(cands.slice(0, 80));
    const sample = cands.length > 500 ? U.shuffle(r, cands.slice()).slice(0, 500) : cands;
    let best = cands[0], bs = -1;
    for (const g of tryList) {
      const groups = new Map(); for (const a of sample) { const k = code(score(g, a)); groups.set(k, (groups.get(k) || 0) + 1); }
      let s = groups.size + (cands.includes(g) ? .5 : 0); if (s > bs) { bs = s; best = g; }
    }
    return best;
  }
  const LESSONS = [
    { id: 'regras', title: 'As regras', tier: 0, pages: [
      { html: '<p>Existe uma palavra escondida. Digite uma palavra do mesmo tamanho e confirme. Cada letra ganha uma cor:</p><p><span class="oc-ex g">A</span> está na palavra <b>e no lugar certo</b>.<br><span class="oc-ex y">A</span> está na palavra, mas <b>em outro lugar</b>.<br><span class="oc-ex x">A</span> <b>não está</b> na palavra (ou já apareceu todas as vezes que aparece).</p><p>Acentos e cedilha não importam: digite CORACAO para CORAÇÃO. Palavras que o jogo não conhece não gastam tentativa.</p>' },
      { html: '<p><b>Letras repetidas:</b> cada letra da resposta "paga" uma cor só uma vez. Se a resposta é <b>CARRO</b> e você chuta <b>ARARA</b>, só um A e os dois R ganham cor; os outros A ficam cinza.</p><p>O teclado embaixo guarda as cores: assim você vê de relance o que já testou.</p>' }
    ] },
    { id: 'abertura', title: 'Um bom primeiro palpite', tier: 2, pages: [
      { html: '<p>O primeiro palpite serve para <b>testar letras</b>, não para acertar. Use palavras com cinco letras diferentes e muitas vogais e consoantes comuns.</p><p>Em português as letras mais frequentes são <b>A, E, O, S, R, I</b>. Palavras como <b>SERIA</b>, <b>AREIO</b> ou <b>TORAS</b> testam muitas delas de uma vez.</p><p>Um segundo palpite com letras totalmente novas (por exemplo <b>CULPO</b> depois de SERIA) cobre quase todo o alfabeto útil.</p>' }
    ] },
    { id: 'eliminar', title: 'Pense nas posições', tier: 3, pages: [
      { html: '<p>Uma letra em outro lugar diz <b>duas</b> coisas: ela está na palavra e <b>não</b> está naquela casa. Anote mentalmente onde ela ainda pode ficar.</p><p>Finais comuns ajudam muito: <b>-AR, -ER, -IR</b> (verbos), <b>-ÃO, -ÇÃO</b>, <b>-EIRO</b>, <b>-ADA, -ADO</b>, <b>-MENTO</b>.</p><p>Quando sobram poucas letras possíveis, às vezes vale gastar um palpite que <b>não pode ser</b> a resposta só para testar três ou quatro letras de uma vez. A dica do jogo faz isso.</p>' }
    ] },
    { id: 'rigoroso', title: 'Modo rigoroso', tier: 4, pages: [
      { html: '<p>No Mestre, todo palpite tem de respeitar o que você já descobriu: letras no lugar certo ficam onde estão, e letras de outro lugar têm de aparecer em algum lugar.</p><p>Isso impede palpites "de teste", então o primeiro e o segundo palpite ficam ainda mais importantes: escolha-os para cobrir letras comuns.</p>' }
    ] }
  ];
  function play(el, pz, ctx) {
    const T = TIERS[pz.t], N = T.n, ans = pz.w, R = U.rng(U.hashStr(ans) ^ 0x51ed);
    let hist = [], cur = '', over = false, lost = false, okSet = null, anim = -1;
    loadOk().then(S => { okSet = S && S[N]; });
    const ROWS = ['QWERTYUIOP', 'ASDFGHJKLÇ', 'ZXCVBNM'];
    el.board.innerHTML = `<div class="oc-wrap" style="--n:${N};--tr:${T.tries}"><div class="oc-grid" role="grid" aria-label="Tentativas"></div><p class="oc-live small" aria-live="polite"></p><div class="oc-kb">${ROWS.map((row, k) => `<div>${k === 2 ? '<button type="button" data-k="ENTER" class="wide">Entra</button>' : ''}${[...row].filter(c => c !== 'Ç').map(ch => `<button type="button" data-k="${ch}">${ch}</button>`).join('')}${k === 2 ? '<button type="button" data-k="BS" class="wide" aria-label="Apagar">⌫</button>' : ''}</div>`).join('')}</div></div>`;
    el.side.innerHTML = `<p class="muted small">Palavra de <b>${N} letras</b>, ${T.tries} tentativas.${T.strict ? ' Modo rigoroso: use as pistas descobertas.' : ''} Acentos não importam.</p><p class="small"><span class="oc-ex g">A</span> lugar certo <span class="oc-ex y">A</span> outro lugar <span class="oc-ex x">A</span> não tem</p><p class="oc-left small"></p>`;
    const grid = el.board.querySelector('.oc-grid'), live = el.board.querySelector('.oc-live'), kb = el.board.querySelector('.oc-kb'), leftEl = el.side.querySelector('.oc-left');
    const CL = ['x', 'y', 'g'];
    function render() {
      let h = '';
      for (let r = 0; r < T.tries; r++) {
        const g = hist[r];
        h += `<div class="oc-row${r === hist.length && !over ? ' on' : ''}" role="row">`;
        for (let i = 0; i < N; i++) {
          if (g) { const disp = g.r[i] === 2 ? show(ans)[i] : show(g.w)[i] || g.w[i].toUpperCase(); h += `<span class="oc-t ${CL[g.r[i]]}${r === anim ? ' flip' : ''}" style="--d:${i * 90}ms" role="gridcell">${disp}</span>`; }
          else if (r === hist.length && !over) h += `<span class="oc-t${cur[i] ? ' in' : ''}${i === cur.length ? ' cur' : ''}" role="gridcell">${(cur[i] || '').toUpperCase()}</span>`;
          else h += '<span class="oc-t" role="gridcell"></span>';
        }
        h += '</div>';
      }
      grid.innerHTML = h; anim = -1;
      const st = {}; for (const g of hist) [...g.w].forEach((c, i) => { st[c] = Math.max(st[c] ?? -1, g.r[i]); });
      kb.querySelectorAll('[data-k]').forEach(b => { const k = b.dataset.k.toLowerCase(); b.className = (b.classList.contains('wide') ? 'wide ' : '') + (k in st ? CL[st[k]] : ''); });
      leftEl.textContent = over ? '' : `${T.tries - hist.length} tentativa${T.tries - hist.length === 1 ? '' : 's'} restante${T.tries - hist.length === 1 ? '' : 's'}`;
    }
    function shake(msg) {
      live.innerHTML = msg; const row = grid.querySelector('.oc-row.on'); if (row) { row.classList.remove('shk'); void row.offsetWidth; row.classList.add('shk'); }
    }
    function submit(w) {
      if (over) return;
      w = norm(w || cur).replace(/[^a-z]/g, '');
      if (w.length !== N) return shake(`A palavra tem ${N} letras.`);
      if (!okSet && w !== ans && !ANS[N].includes(w)) return shake(okReady && !window.OCULTA_OK ? 'Carregando a lista de palavras…' : 'Carregando…');
      if (w !== ans && !ANS[N].includes(w) && !okSet.has(w)) return shake(`Não conheço <b>${w.toUpperCase()}</b>. Não gastou tentativa.`);
      if (hist.some(h => h.w === w)) return shake(`Você já tentou <b>${show(w)}</b>.`);
      if (T.strict) { const e = strictErr(w, hist); if (e) return shake(e); }
      const r = score(w, ans); hist.push({ w, r }); anim = hist.length - 1; cur = ''; live.textContent = ''; ctx.say('');
      if (w === ans) over = true; else if (hist.length >= T.tries) { over = true; lost = true; }
      render(); ctx.save();
      // the last guesses count as mistakes: a win on the very last try is worth two stars at most
      if (w === ans) { const late = hist.length - (T.tries - 3); if (late > 0) ctx.mistake(late); setTimeout(() => ctx.solved(), reduce ? 0 : N * 90 + 350); }
      else if (lost) { if (ctx.spoil) ctx.spoil(); outOfTries(); }
    }
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    function key(k) {
      if (over) return;
      if (k === 'ENTER') return submit();
      if (k === 'BS') cur = cur.slice(0, -1); else if (cur.length < N) cur += k.toLowerCase();
      live.textContent = ''; render();
    }
    kb.addEventListener('click', e => { const b = e.target.closest('[data-k]'); if (b) { b.blur(); key(b.dataset.k); } });
    const onKey = e => {
      if (e.ctrlKey || e.metaKey || e.altKey || !document.querySelector('.oc-wrap') || e.target.closest('input,textarea,dialog')) return;
      if (e.key === 'Enter') { key('ENTER'); e.preventDefault(); return; }
      if (e.key === 'Backspace') { key('BS'); e.preventDefault(); return; }
      const c = norm(e.key); if (e.key.length === 1 && /^[a-z]$/.test(c)) { key(c.toUpperCase()); e.preventDefault(); }
    };
    document.addEventListener('keydown', onKey);
    function hint() {
      if (over) return; ctx.assist();
      const cands = ANS[N].filter(w => fits(w, hist));
      if (!cands.includes(ans)) cands.push(ans);
      if (cands.length <= 2 || hist.length >= T.tries - 1) {
        return ctx.say(`<p>${cands.length === 1 ? 'Só sobrou uma palavra possível' : `Sobraram ${cands.length} palavras possíveis`} com o que você já viu. Pense em quais letras faltam testar.</p>`, [{ label: 'Mostrar a resposta', kind: 'answer', fn: () => { cur = ''; submit(ans); } }]);
      }
      const pool = T.strict ? cands : ANS[N].filter(w => !hist.some(h => h.w === w));
      const g = bestGuess(cands, pool, R);
      const known = hist.length ? `Com o que você já viu, sobram <b>${cands.length}</b> palavras possíveis${cands.length <= 8 ? ` (${cands.map(show).join(', ')})` : ''}.` : `Para começar, teste letras comuns.`;
      const why = cands.includes(g) ? `<b>${show(g)}</b> pode ser a resposta e ainda separa bem as outras.` : `<b>${show(g)}</b> não pode ser a resposta, mas testa letras que separam as possibilidades.`;
      ctx.say(`<p>${known} Tente ${why}</p>`, [{ label: 'Chutar', fn: () => { cur = ''; submit(g); } }]);
    }
    // also when a game lost earlier is opened again, so the board never sits there finished with no way out
    const outOfTries = () => ctx.say(`<p>Acabaram as tentativas. A palavra era <b>${show(ans)}</b>.</p>`, [{ label: 'Recomeçar', fn: () => ctx.restart() }]);
    function restart() { hist = []; cur = ''; over = false; lost = false; live.textContent = ''; render(); ctx.save(); }
    render();
    return {
      hint, restart, undo() { if (cur) { cur = cur.slice(0, -1); render(); } else ctx.say('Palpites confirmados não podem ser desfeitos.'); },
      getState: () => ({ h: hist.map(h => h.w) }),
      setState(s) { if (s && Array.isArray(s.h)) { hist = s.h.slice(0, T.tries).map(w => ({ w, r: score(w, ans) })); over = hist.some(h => h.w === ans) || hist.length >= T.tries; lost = over && !hist.some(h => h.w === ans); render(); if (lost) outOfTries(); } },
      destroy() { document.removeEventListener('keydown', onKey); }
    };
  }
  const thumb = '<svg viewBox="0 0 90 90" aria-hidden="true"><g stroke="currentColor" stroke-width="3"><rect x="8" y="30" width="20" height="24" rx="3" fill="currentColor"/><rect x="35" y="30" width="20" height="24" rx="3" fill="none" stroke-dasharray="4 3"/><rect x="62" y="30" width="20" height="24" rx="3" fill="none"/></g><g font-weight="800" font-size="15" text-anchor="middle"><text x="18" y="47" fill="var(--paper,#fff)">P</text><text x="45" y="47" fill="currentColor">?</text></g></svg>';
  // exercises (CDL.drill): on these lesson pages the player does the step instead of reading it
  for (const [id, p, t] of [
    ['regras', 0, { ask: 'A resposta é <b>CARRO</b> e você chutou <b>CORAL</b>. De que cor fica o O de CORAL?', opts: ['Amarelo: está em outro lugar', 'Verde: lugar certo', 'Cinza: não está na palavra'], ans: 0,
      why: ['', 'Verde só quando a letra está na mesma casa. Em CARRO o O está na 5ª casa; em CORAL, na 2ª.', 'CARRO tem O (na última casa).'],
      ok: 'CARRO tem O, mas na 5ª casa. Em CORAL ele está na 2ª: letra certa, lugar errado = amarelo.' }],
    ['eliminar', 0, { ask: 'No palpite <b>SERIA</b>, o R ficou amarelo (3ª casa). O que isso diz?', opts: ['Tem R, mas não na 3ª casa', 'O R está na 3ª casa', 'Não tem R'], ans: 0,
      why: ['', 'Isso seria verde. Amarelo é letra certa em lugar errado.', 'Se não tivesse R, ele ficaria cinza.'],
      ok: 'Amarelo diz duas coisas: a palavra tem R, e a 3ª casa não é R. No próximo palpite, ponha o R em outra casa.' }]
  ]) LESSONS.find(L => L.id === id).pages[p].try = t;
  CDL.register({ id: 'oculta', answer: pz => [pz.w], ver: 3, name: 'Palavra Oculta', tagline: 'Descubra a palavra em poucas tentativas.', win: 'Você vence quando descobre a palavra escondida antes de acabarem as tentativas.', accent: 'oc', thumb, tiers: TIERS, lessons: LESSONS, generate, play, _test: { generate, score, ANS, bestGuess, fits, strictErr, loadOk } });
})();
