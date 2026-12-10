// Contas (calcudoku): fill the grid so each row and column has every number once, and each outlined group of cells
// (a "gaiola") gives its target with its operation. Puzzles are kept only when the candidate logic below solves them on
// its own, which proves the answer is unique; the same logic explains the hints.
(() => {
  const { U } = CDL;
  const TIERS = [
    { name: 'Iniciante', desc: 'Grade 4×4, só soma e subtração.', n: 4, ops: '+-', max: 3, lesson: 'regras' },
    { name: 'Fácil', desc: 'Grade 5×5, com multiplicação.', n: 5, ops: '+-*', max: 3, lesson: 'regras' },
    { name: 'Médio', desc: 'Grade 6×6, as quatro operações.', n: 6, ops: '+-*/', max: 3, lesson: 'operacoes' },
    { name: 'Difícil', desc: 'Grade 6×6, gaiolas maiores.', n: 6, ops: '+-*/', max: 4, lesson: 'eliminar' },
    { name: 'Mestre', desc: 'Grade 7×7, gaiolas maiores.', n: 7, ops: '+-*/', max: 4, lesson: 'eliminar' }
  ];
  const SYM = { '+': '+', '-': '−', '*': '×', '/': '÷', '=': '' };
  const NAME = { '+': 'soma', '-': 'diferença', '*': 'produto', '/': 'divisão' };
  const { popcnt } = U;
  const bitsOf = m => { const o = []; for (let d = 1; m >> d; d++) if (m >> d & 1) o.push(d); return o; };

  function latin(n, r) {
    const rows = U.shuffle(r, U.range(n)), cols = U.shuffle(r, U.range(n)), sym = U.shuffle(r, U.range(n));
    return U.range(n * n).map(i => sym[(rows[(i / n) | 0] + cols[i % n]) % n] + 1);
  }
  function cages(n, sol, T, r) {
    const N = n * n, id = new Int16Array(N).fill(-1), out = [];
    for (const s of U.shuffle(r, U.range(N))) {
      if (id[s] >= 0) continue;
      const want = r() < .12 ? 1 : 2 + U.int(r, T.max - 1), cells = [s]; id[s] = out.length;
      while (cells.length < want) {
        const opts = cells.flatMap(i => [i - n, i + n, i % n ? i - 1 : -1, i % n < n - 1 ? i + 1 : -1]).filter(j => j >= 0 && j < N && id[j] < 0);
        if (!opts.length) break;
        const j = U.pick(r, opts); id[j] = out.length; cells.push(j);
      }
      out.push(cells.sort((a, b) => a - b));
    }
    return out.map(cells => {
      const v = cells.map(i => sol[i]);
      if (cells.length === 1) return { cells, op: '=', target: v[0] };
      const ok = [...T.ops].filter(o => o === '+' || o === '*' || cells.length === 2 && (o === '-' || o === '/' && Math.max(...v) % Math.min(...v) === 0));
      // division and subtraction are the most telling, so they win often when they fit
      const op = ok.includes('/') && r() < .6 ? '/' : ok.includes('-') && r() < .5 ? '-' : U.pick(r, ok.filter(o => o === '+' || o === '*').length ? ok.filter(o => o === '+' || o === '*') : ok);
      const target = op === '+' ? v.reduce((a, b) => a + b) : op === '*' ? v.reduce((a, b) => a * b) : op === '-' ? Math.abs(v[0] - v[1]) : Math.max(...v) / Math.min(...v);
      return { cells, op, target };
    });
  }
  const OPW = { '+': ' + ', '*': ' × ', '-': ' − ', '/': ' ÷ ', '=': '' }; // how a way of making a cage is written in hints
  const fits = (c, v) => c.op === '=' ? v[0] === c.target : c.op === '+' ? v.reduce((a, b) => a + b) === c.target : c.op === '*' ? v.reduce((a, b) => a * b) === c.target : c.op === '-' ? Math.abs(v[0] - v[1]) === c.target : Math.max(...v) === c.target * Math.min(...v);

  // ---------- logic ----------
  // cand: bitmask per cell, narrowed in place. onSingle(i, d, why) hears each cell that becomes decided; return true to stop.
  function propagate(pz, cand, onSingle) {
    const { n } = pz, N = n * n;
    const lines = []; for (let k = 0; k < n; k++) { lines.push([U.range(n).map(c => k * n + c), `linha ${k + 1}`]); lines.push([U.range(n).map(r => r * n + k), `coluna ${k + 1}`]); }
    let stop = false;
    const narrow = (i, m, why) => {
      if (stop || (cand[i] & m) === cand[i]) return false;
      const was = popcnt(cand[i]); cand[i] &= m;
      if (!cand[i]) { stop = true; return false; }
      if (was > 1 && popcnt(cand[i]) === 1 && onSingle && onSingle(i, bitsOf(cand[i])[0], typeof why === 'function' ? why(bitsOf(cand[i])[0]) : why)) stop = true;
      return true;
    };
    for (let changed = true; changed && !stop;) {
      changed = false;
      // cages: keep only the digits that appear in some way of making the target
      for (const c of pz.cages) {
        if (stop) break;
        const allow = c.cells.map(() => 0), v = [], ways = new Set();
        const dfs = k => {
          if (k === c.cells.length) { if (fits(c, v)) { v.forEach((d, j) => allow[j] |= 1 << d); ways.add(v.slice().sort((a, b) => b - a).join(OPW[c.op])); } return; }
          const i = c.cells[k];
          for (const d of bitsOf(cand[i])) {
            if (c.cells.slice(0, k).some((j, q) => v[q] === d && ((j / n | 0) === (i / n | 0) || j % n === i % n))) continue;
            v[k] = d; dfs(k + 1);
          }
        };
        dfs(0);
        c.cells.forEach((i, j) => { if (narrow(i, allow[j], c.op === '=' ? `A gaiola de uma casa só já diz o número: ${c.target}.` : `A gaiola ${c.target}${SYM[c.op]} só fecha a conta com ${[...ways].slice(0, 4).map(w => `${w} = ${c.target}`).join(' ou ')}${ways.size > 4 ? ' (entre outras)' : ''}. Com o que cabe em cada casa dela, esta fica com ${bitsOf(allow[j]).join(' ou ')}.`)) changed = true; });
      }
      for (const [cells, what] of lines) {
        if (stop) break;
        // a decided number leaves the rest of the line
        for (const i of cells) if (popcnt(cand[i]) === 1) for (const j of cells) if (j !== i && narrow(j, ~cand[i], d => { const has = cells.filter(k => k !== j && popcnt(cand[k]) === 1).map(k => bitsOf(cand[k])[0]).sort((a, b) => a - b); return `A ${what} já tem ${has.length > 1 ? has.slice(0, -1).join(', ') + ' e ' + has[has.length - 1] : 'o ' + has[0]}. Tirando esses, e o que a gaiola permite, esta casa só pode ser ${d}.`; })) changed = true;
        // a number with a single place left in the line goes there
        for (let d = 1; d <= n && !stop; d++) {
          const at = cells.filter(i => cand[i] >> d & 1);
          if (at.length === 1 && narrow(at[0], 1 << d, `Na ${what}, o ${d} só cabe nesta casa.`)) changed = true;
        }
        // naked pairs
        for (const i of cells) if (popcnt(cand[i]) === 2) { const j = cells.find(k => k !== i && cand[k] === cand[i]); if (j != null) for (const k of cells) if (k !== i && k !== j && narrow(k, ~cand[i], `Na ${what}, duas casas só aceitam ${bitsOf(cand[i]).join(' e ')}: esses números são delas, e esta casa fica com outro.`)) changed = true; }
      }
    }
    return !stop || cand.every(m => m);
  }
  const fullCand = n => Array(n * n).fill(((1 << n) - 1) << 1);
  const solvedBy = cand => cand.every(m => popcnt(m) === 1);

  function generate(t, r) {
    const T = TIERS[t], { n } = T;
    for (let att = 0; att < 300; att++) {
      const sol = latin(n, r), pz = { n, cages: cages(n, sol, T, r) };
      // one-cell cages give a number away: keep few of them
      if (pz.cages.filter(c => c.op === '=').length > Math.ceil(n / 3)) continue;
      const cand = fullCand(n); propagate(pz, cand);
      if (!solvedBy(cand)) continue;
      pz.sol = sol;
      return pz;
    }
    throw new Error('falhou');
  }

  // ---------- board ----------
  function boardHTML(pz, vals, opt = {}) {
    const { n } = pz, cageOf = [], hl = new Set(opt.hl || []), bad = opt.bad || new Set(), grp = new Set(opt.grp || []);
    pz.cages.forEach((c, k) => c.cells.forEach(i => cageOf[i] = k));
    let h = `<div class="ct-board" role="group" aria-label="Contas" style="--n:${n}">`;
    for (let i = 0; i < n * n; i++) {
      const y = (i / n) | 0, x = i % n, c = pz.cages[cageOf[i]], k = cageOf[i];
      const cls = ['ctc'];
      if (y === 0 || cageOf[i - n] !== k) cls.push('bt'); if (x === 0 || cageOf[i - 1] !== k) cls.push('bl');
      if (y === n - 1 || cageOf[i + n] !== k) cls.push('bb'); if (x === n - 1 || cageOf[i + 1] !== k) cls.push('br');
      if (i === opt.sel) cls.push('sel'); else if (grp.has(i)) cls.push('grp'); if (hl.has(i)) cls.push('hl'); if (bad.has(i)) cls.push('bad');
      const label = c.cells[0] === i ? `${c.target}${SYM[c.op]}` : '';
      h += `<button type="button" class="${cls.join(' ')}" data-i="${i}">${label ? `<small aria-hidden="true">${label}</small>` : ''}<span class="vh">linha ${y + 1} coluna ${x + 1}${label ? `, gaiola ${c.op === '=' ? c.target : `${NAME[c.op]} ${c.target}`}` : ''}: ${vals[i] ? '' : 'vazia'}</span>${vals[i] || ''}</button>`;
    }
    return h + '</div>';
  }
  function errors(pz, vals) {
    const { n } = pz, bad = new Set();
    for (let k = 0; k < n; k++) for (const cells of [U.range(n).map(c => k * n + c), U.range(n).map(r => r * n + k)]) {
      const seen = {}; for (const i of cells) if (vals[i]) (seen[vals[i]] ||= []).push(i);
      for (const d in seen) if (seen[d].length > 1) seen[d].forEach(i => bad.add(i));
    }
    for (const c of pz.cages) if (c.cells.every(i => vals[i]) && !fits(c, c.cells.map(i => vals[i]))) c.cells.forEach(i => bad.add(i));
    return bad;
  }

  const exPz = { n: 3, cages: [{ cells: [0, 1], op: '+', target: 3 }, { cells: [2, 5], op: '-', target: 2 }, { cells: [3, 6], op: '*', target: 6 }, { cells: [4, 7, 8], op: '+', target: 6 }] };
  const LESSONS = [
    { id: 'regras', title: 'As regras', tier: 0, pages: [
      { html: `<p>Preencha a grade com os números de 1 até o tamanho dela. Cada número aparece <b>uma vez</b> em cada linha e em cada coluna.</p><p>As casas estão agrupadas em <b>gaiolas</b> (contornos grossos). A pista no canto diz o resultado e a operação: os números da gaiola, combinados com ela, dão o resultado.</p><div class="ex">${boardHTML(exPz, [1, 2, 3, 2, 3, 1, 3, 1, 2])}</div><p>Na subtração e na divisão, a gaiola tem duas casas, e a conta é do maior para o menor, em qualquer ordem. Um número pode se repetir dentro da gaiola, se não estiver na mesma linha ou coluna.</p><p><b>Como jogar aqui:</b> toque numa casa e escolha o número (ou digite).</p>` }
    ] },
    { id: 'operacoes', title: 'Lendo as gaiolas', tier: 2, pages: [
      { html: '<p>Comece pelas gaiolas que têm <b>pouca saída</b>:</p><p>• 3+ em duas casas é 1 e 2.<br>• Uma diferença igual a n−1 (5− numa grade 6×6) só pode ser 1 e 6.<br>• 3÷ numa grade 6×6 é 1 e 3 ou 2 e 6.<br>• Produtos com números primos grandes (5, 7) obrigam esse primo a estar na gaiola.</p><p>Em seguida, cruze com a linha e a coluna: o que já está nelas não pode se repetir.</p>' }
    ] },
    { id: 'eliminar', title: 'Pares e sobras', tier: 3, pages: [
      { html: '<p>Quando duas casas de uma linha só aceitam os mesmos <b>dois números</b>, esses números são delas: tire-os das outras casas da linha.</p><p>Se um número só cabe numa casa da linha, ele vai ali, mesmo que a casa aceite outros.</p><p>E a soma de uma linha inteira é sempre 1 + 2 + … + n: numa grade 6×6, 21. Se as gaiolas cobrem a linha quase toda, o que falta sai pela conta.</p>' }
    ] }
  ];

  function play(el, pz, ctx) {
    const { n } = pz, N = n * n, cageOf = [];
    pz.cages.forEach((c, k) => c.cells.forEach(i => cageOf[i] = k));
    let vals = Array(N).fill(0), sel = 0, hist = [], hl = null;
    el.board.innerHTML = '<div class="ct-wrap"></div>';
    el.side.innerHTML = `<div class="pad">${U.range(n).map(k => `<button type="button" class="key" data-d="${k + 1}">${k + 1}</button>`).join('')}</div><div class="row-btns"><button type="button" class="btn" data-d="0">Apagar</button></div><p class="ct-info small muted" aria-live="polite"></p>`;
    const wrap = el.board.firstChild, info = el.side.querySelector('.ct-info');
    function render() {
      const c = pz.cages[cageOf[sel]];
      wrap.innerHTML = boardHTML(pz, vals, { sel, hl, bad: errors(pz, vals), grp: c.cells });
      info.textContent = c.op === '=' ? `Gaiola de uma casa: ${c.target}` : `Gaiola: ${NAME[c.op]} ${c.target} em ${c.cells.length} casas`;
    }
    function input(d) {
      if (sel == null || vals[sel] === d) return;
      hist.push(vals.slice()); vals[sel] = d; hl = null; render(); ctx.save();
      if (vals.every((v, i) => v === pz.sol[i])) ctx.solved();
    }
    wrap.addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (b) { sel = +b.dataset.i; render(); } });
    el.side.addEventListener('click', e => { const b = e.target.closest('[data-d]'); if (b) input(+b.dataset.d); });
    const onKey = e => {
      if (!document.querySelector('.ct-wrap') || document.querySelector('.modal') || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key >= '1' && e.key <= String(n)) { input(+e.key); e.preventDefault(); return; }
      if (e.key === 'Backspace' || e.key === 'Delete' || e.key === '0') { input(0); e.preventDefault(); return; }
      const mv = { ArrowUp: -n, ArrowDown: n, ArrowLeft: -1, ArrowRight: 1 }[e.key];
      if (mv) { const j = sel + mv; if (j >= 0 && j < N && (Math.abs(mv) === n || ((j / n) | 0) === ((sel / n) | 0))) { sel = j; render(); } e.preventDefault(); }
    };
    document.addEventListener('keydown', onKey);
    function hint() {
      ctx.assist();
      const wrong = U.range(N).find(i => vals[i] && vals[i] !== pz.sol[i]);
      if (wrong != null) { hl = [wrong]; sel = wrong; render(); return ctx.say('A casa destacada está errada.', [{ label: 'Apagar', fn: () => { hist.push(vals.slice()); vals[wrong] = 0; hl = null; render(); ctx.say(''); ctx.save(); } }]); }
      const cand = fullCand(n); vals.forEach((v, i) => { if (v) cand[i] = 1 << v; });
      let found = null;
      propagate(pz, cand, (i, d, why) => { if (!vals[i]) { found = { i, d, why }; return true; } });
      if (!found) { const i = U.range(N).find(k => !vals[k]); found = { i, d: pz.sol[i], why: 'Pelo que já está na grade,' }; }
      const { i, d, why } = found;
      hl = [i]; sel = i; render();
      ctx.say(`<p>${why} Dá para decidir o número da casa destacada. Qual é?</p>`, [{ label: 'Preencher', fn: () => { sel = i; ctx.say(''); input(d); } }]);
    }
    render();
    // the last few empty cells, when the cages and lines decide all of them (offered as a free fill by js/app.js)
    function auto() {
      const empty = U.range(N).filter(i => !vals[i]);
      if (!empty.length || empty.length > CDL.RULES.auto.max || vals.some((v, i) => v && v !== pz.sol[i])) return null;
      const cand = fullCand(n); vals.forEach((v, i) => { if (v) cand[i] = 1 << v; }); propagate(pz, cand, () => false);
      return empty.every(i => cand[i] && !(cand[i] & (cand[i] - 1))) ? empty.map(i => [i, Math.log2(cand[i])]) : null;
    }
    function fill(list) { hist.push(vals.slice()); for (const [i, d] of list) vals[i] = d; hl = null; render(); ctx.save(); if (vals.every((v, i) => v === pz.sol[i])) ctx.solved(); }
    return {
      auto, fill,
      hint,
      undo() { if (hist.length) { vals = hist.pop(); hl = null; render(); ctx.save(); } },
      restart() { vals = Array(N).fill(0); hist = []; hl = null; render(); },
      // cells that contradict the solution: the app watches it to offer help after a run of mistakes
      wrong: () => U.range(N).filter(i => vals[i] && vals[i] !== pz.sol[i]).length,
      getState: () => vals, setState(s) { if (Array.isArray(s) && s.length === N) { vals = s; render(); } },
      destroy() { document.removeEventListener('keydown', onKey); }
    };
  }
  const thumb = '<svg viewBox="0 0 90 90" aria-hidden="true"><rect x="3" y="3" width="84" height="84" rx="4" fill="none" stroke="currentColor" stroke-width="3"/><path d="M31 3v84M59 3v84M3 31h84M3 59h84" stroke="currentColor" stroke-width="1" opacity=".4"/><path d="M59 3v28H3M31 31v56M59 31v56" stroke="currentColor" stroke-width="4" fill="none"/><g font-weight="800" fill="currentColor"><text x="7" y="15" font-size="10">5+</text><text x="35" y="43" font-size="10">6×</text><text x="63" y="15" font-size="10">2÷</text><g font-size="18" text-anchor="middle"><text x="17" y="24">2</text><text x="45" y="24">3</text><text x="73" y="24">1</text><text x="45" y="52">1</text><text x="73" y="80">3</text></g></g></svg>';
  // exercises (CDL.drill): on these lesson pages the player does the step instead of reading it
  for (const [id, p, t] of [
    ['regras', 0, { ask: 'Numa grade 3×3 (números de 1 a 3), uma gaiola de duas casas tem a pista <b>6×</b>. Quais números vão nela?', opts: ['2 e 3', '1 e 6', '3 e 3', '1 e 3'], ans: 0,
      why: ['', 'O 6 não existe numa grade 3×3: os números vão de 1 a 3.', '3 × 3 = 9, e não 6.', '1 × 3 = 3, e não 6.'],
      ok: '6× quer dizer que os números multiplicados dão 6. De 1 a 3, só 2 × 3 = 6.' }],
    ['operacoes', 0, { ask: 'Numa grade 6×6, uma gaiola de duas casas pede <b>5−</b>. Quais números vão nela?', opts: ['1 e 6', '2 e 7', '0 e 5', '3 e 8'], ans: 0,
      why: ['', 'O 7 não existe numa grade 6×6.', 'O 0 não existe: os números começam no 1.', 'O 8 não existe numa grade 6×6.'],
      ok: 'Diferença 5: o maior menos o menor dá 5. Com números de 1 a 6, só 6 − 1 = 5.' }],
    ['eliminar', 0, { ask: 'Numa grade 6×6, toda linha soma 1 + 2 + 3 + 4 + 5 + 6 = <b>21</b>. Cinco casas de uma linha já somam 17. Quanto vale a casa que falta?', opts: ['4', '3', '5', '6'], ans: 0,
      why: ['', '17 + 3 = 20, falta 1 para 21.', '17 + 5 = 22, passa de 21.', '17 + 6 = 23, passa de 21.'],
      ok: '21 − 17 = 4.' }]
  ]) LESSONS.find(L => L.id === id).pages[p].try = t;
  CDL.register({ id: 'contas', name: 'Contas', tagline: 'Linhas sem repetir e gaiolas que fecham a conta.', win: 'Você vence quando a grade está cheia, sem repetir números nas linhas e colunas, e toda gaiola fecha a conta.', accent: 'ct', thumb, tiers: TIERS, lessons: LESSONS, generate, play, _test: { generate, propagate, fullCand, solvedBy, fits } });
})();
