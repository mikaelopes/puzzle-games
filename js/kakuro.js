// Kakuro (cross sums): fill the white cells with 1 to 9 so each run adds up to its clue, with no repeated digit in a run.
// Boards are generated with a logical solution: when the sums alone leave a choice, a digit is given, and givens that
// turn out unnecessary are removed again. The same engine explains the hints.
(() => {
  const { U } = CDL;
  const TIERS = [
    { name: 'Iniciante', desc: 'Grade pequena, somas curtas.', n: 5, black: .18, tries: 10, lesson: 'regras' },
    { name: 'Fácil', desc: 'Grade 6×6.', n: 6, black: .22, tries: 20, lesson: 'combinacoes' },
    { name: 'Médio', desc: 'Grade 7×7.', n: 7, black: .24, tries: 40, lesson: 'combinacoes' },
    { name: 'Difícil', desc: 'Grade 8×8, somas longas.', n: 8, black: .24, tries: 60, lesson: 'cruzar' },
    { name: 'Mestre', desc: 'Grade 9×9.', n: 9, black: .24, tries: 80, lesson: 'cruzar' }
  ];
  const bitsOf = m => { const a = []; for (let d = 1; d <= 9; d++) if (m >> d & 1) a.push(d); return a; };
  const { popcnt } = U;
  // every set of distinct digits (as a bit mask) for a run of `len` cells adding to `sum`
  const COMBOS = {};
  for (let m = 2; m < 1024; m += 2) { const ds = bitsOf(m), k = `${ds.length}:${ds.reduce((a, b) => a + b, 0)}`; (COMBOS[k] ||= []).push(m); }
  const combos = (len, sum) => COMBOS[`${len}:${sum}`] || [];

  // ---------- layout ----------
  function layout(n, r, frac) {
    for (let att = 0; att < 200; att++) {
      const B = Array(n * n).fill(false);
      for (let i = 0; i < n; i++) { B[i] = true; B[i * n] = true; }
      for (let i = 0; i < n * n; i++) if (!B[i] && r() < frac) B[i] = true;
      // a white cell needs runs of at least 2 both ways; blacken until that holds
      for (let changed = true; changed;) {
        changed = false;
        for (let i = 0; i < n * n; i++) {
          if (B[i]) continue; const rr = (i / n) | 0, c = i % n;
          const h = (c > 0 && !B[i - 1]) || (c < n - 1 && !B[i + 1]), v = (rr > 0 && !B[i - n]) || (rr < n - 1 && !B[i + n]);
          if (!h || !v) { B[i] = true; changed = true; }
        }
      }
      const W = U.range(n * n).filter(i => !B[i]);
      if (W.length < (n - 1) * (n - 1) * .55) continue;
      // white cells must be connected
      const seen = new Set([W[0]]), q = [W[0]];
      while (q.length) { const i = q.pop(); for (const j of [i - 1, i + 1, i - n, i + n]) if (j >= 0 && j < n * n && !B[j] && !seen.has(j) && Math.abs((j % n) - (i % n)) <= 1) { seen.add(j); q.push(j); } }
      if (seen.size === W.length) return B;
    }
    return null;
  }
  // runs: { cells, dir: 'h'|'v', clue: index of the black cell holding the sum }
  function runsOf(n, B) {
    const R = [];
    for (let rr = 0; rr < n; rr++) for (let c = 0; c < n; c++) {
      const i = rr * n + c; if (B[i]) continue;
      if (c === 0 || B[i - 1]) { const cells = []; for (let k = c; k < n && !B[rr * n + k]; k++) cells.push(rr * n + k); R.push({ cells, dir: 'h', clue: i - 1 }); }
      if (rr === 0 || B[i - n]) { const cells = []; for (let k = rr; k < n && !B[k * n + c]; k++) cells.push(k * n + c); R.push({ cells, dir: 'v', clue: i - n }); }
    }
    return R;
  }
  function fill(n, B, runs, r) {
    const W = U.range(n * n).filter(i => !B[i]), sol = Array(n * n).fill(0);
    const of = {}; runs.forEach(R => R.cells.forEach(i => (of[i] ||= []).push(R)));
    let budget = 20000;
    const rec = k => {
      if (k === W.length) return true; if (--budget < 0) return false;
      const i = W[k];
      for (const d of U.shuffle(r, U.range(9).map(x => x + 1))) {
        if (of[i].some(R => R.cells.some(j => sol[j] === d))) continue;
        sol[i] = d; if (rec(k + 1)) return true;
      }
      sol[i] = 0; return false;
    };
    return rec(0) ? sol : null;
  }

  // ---------- logic engine ----------
  // cand: per cell bit mask of possible digits. Narrows in place; returns false on a contradiction.
  function propagate(pz, cand) {
    const runs = pz.runs;
    for (let changed = true; changed;) {
      changed = false;
      for (const R of runs) {
        const C = R.cells, fixed = C.reduce((m, i) => popcnt(cand[i]) === 1 ? m | cand[i] : m, 0);
        const valid = combos(C.length, R.sum).filter(m => (m & fixed) === fixed && C.every(i => cand[i] & m));
        if (!valid.length) return false;
        const union = valid.reduce((a, m) => a | m, 0), must = valid.reduce((a, m) => a & m, 1022);
        for (const i of C) {
          let v = cand[i] & union;
          if (popcnt(cand[i]) > 1) v &= ~fixed; // a digit already placed in the run cannot repeat
          if (v !== cand[i]) { if (!v) return false; cand[i] = v; changed = true; }
        }
        // a digit every possible combination needs, with only one cell left to hold it
        for (const d of bitsOf(must)) {
          const where = C.filter(i => cand[i] >> d & 1);
          if (!where.length) return false;
          if (where.length === 1 && cand[where[0]] !== 1 << d) { cand[where[0]] = 1 << d; changed = true; }
        }
      }
    }
    return true;
  }
  function startCand(pz, extra) {
    const cand = Array(pz.n * pz.n).fill(0);
    for (const R of pz.runs) for (const i of R.cells) cand[i] = 1022;
    for (const [i, d] of Object.entries(pz.given)) cand[i] = 1 << d;
    if (extra) for (const [i, d] of extra) cand[i] = 1 << d;
    return cand;
  }
  const solvedBy = (pz, cand) => pz.runs.every(R => R.cells.every(i => popcnt(cand[i]) === 1));

  // many candidate boards are cheap: keep the one that needs the fewest givens
  function generate(t, r) {
    const T = TIERS[t]; let best = null;
    for (let k = 0; k < T.tries; k++) {
      const pz = build(T, r), g = Object.keys(pz.given).length / pz.white;
      if (!best || g < best.g) best = { pz, g };
      if (g === 0) break;
    }
    delete best.pz.white; return best.pz;
  }
  function build(T, r) {
    const n = T.n;
    for (let att = 0; att < 60; att++) {
      const B = layout(n, r, T.black); if (!B) continue;
      const runs = runsOf(n, B); if (runs.some(R => R.cells.length > 9)) continue;
      const sol = fill(n, B, runs, r); if (!sol) continue;
      runs.forEach(R => { R.sum = R.cells.reduce((a, i) => a + sol[i], 0); });
      const pz = { n, runs: runs.map(R => ({ cells: R.cells, dir: R.dir, clue: R.clue, sum: R.sum })), given: {} };
      // add givens until the sums decide everything, then drop the ones that are not needed
      for (let k = 0; k < n * n; k++) {
        const cand = startCand(pz); propagate(pz, cand);
        const open = pz.runs.flatMap(R => R.cells).filter(i => popcnt(cand[i]) > 1);
        if (!open.length) break;
        const i = U.pick(r, [...new Set(open)]); pz.given[i] = sol[i];
      }
      for (const i of U.shuffle(r, Object.keys(pz.given))) {
        const d = pz.given[i]; delete pz.given[i];
        const cand = startCand(pz); if (!propagate(pz, cand) || !solvedBy(pz, cand)) pz.given[i] = d;
      }
      pz.sol = sol; pz.white = runs.flatMap(R => R.cells).filter((x, k, a) => a.indexOf(x) === k).length;
      return pz;
    }
    throw new Error('falhou');
  }

  // ---------- board ----------
  function boardHTML(pz, vals, opt = {}) {
    const { n } = pz, clues = {}, white = new Set(pz.runs.flatMap(R => R.cells)), hl = new Set(opt.hl || []), bad = opt.bad || new Set(), run = new Set(opt.run || []);
    for (const R of pz.runs) (clues[R.clue] ||= {})[R.dir] = R.sum;
    let h = `<div class="kk-board" role="group" aria-label="Kakuro" style="--n:${n}">`;
    for (let i = 0; i < n * n; i++) {
      const rr = ((i / n) | 0) + 1, c = i % n + 1;
      if (!white.has(i)) {
        const k = clues[i];
        h += k ? `<div class="kq cl" aria-label="${k.h ? `soma ${k.h} para a direita` : ''}${k.h && k.v ? ', ' : ''}${k.v ? `soma ${k.v} para baixo` : ''}" role="img">${k.v ? `<span class="dn">${k.v}</span>` : ''}${k.h ? `<span class="rt">${k.h}</span>` : ''}</div>` : '<div class="kq"></div>';
        continue;
      }
      const cls = ['kc']; if (pz.given[i]) cls.push('giv'); if (i === opt.sel) cls.push('sel'); else if (run.has(i)) cls.push('run'); if (hl.has(i)) cls.push('hl'); if (bad.has(i)) cls.push('bad');
      h += `<button type="button" class="${cls.join(' ')}" data-i="${i}" aria-label="linha ${rr} coluna ${c}: ${vals[i] || 'vazia'}">${vals[i] || ''}</button>`;
    }
    return h + '</div>';
  }
  function errors(pz, vals) {
    const bad = new Set();
    for (const R of pz.runs) {
      const C = R.cells, seen = {};
      for (const i of C) if (vals[i]) (seen[vals[i]] ||= []).push(i);
      for (const d in seen) if (seen[d].length > 1) seen[d].forEach(i => bad.add(i));
      const s = C.reduce((a, i) => a + vals[i], 0);
      if (C.every(i => vals[i]) ? s !== R.sum : s >= R.sum) C.forEach(i => vals[i] && bad.add(i));
    }
    return bad;
  }

  const exPz = { n: 3, runs: [{ cells: [4, 5], dir: 'h', clue: 3, sum: 3 }, { cells: [7, 8], dir: 'h', clue: 6, sum: 7 }, { cells: [4, 7], dir: 'v', clue: 1, sum: 4 }, { cells: [5, 8], dir: 'v', clue: 2, sum: 6 }], given: {} };
  const LESSONS = [
    { id: 'regras', title: 'As regras', tier: 0, pages: [
      { html: `<p>É como palavras cruzadas, mas com números. Cada faixa de casas brancas tem uma <b>soma</b>: o número à esquerda dela (soma da linha) ou acima dela (soma da coluna).</p><p>Preencha com <b>1 a 9</b>. Os números de uma faixa somam a pista e <b>não se repetem</b> dentro dela.</p><div class="ex">${boardHTML(exPz, [0, 0, 0, 0, 1, 2, 0, 3, 4])}</div><p>Na primeira linha, 3 em duas casas só pode ser 1 + 2. Na coluna da esquerda, 4 em duas casas é 1 + 3. A casa em comum é o 1.</p><p><b>Como jogar aqui:</b> toque numa casa e escolha o número (ou digite). As casas cinzas já vêm preenchidas.</p>` }
    ] },
    { id: 'combinacoes', title: 'Somas com uma só saída', tier: 1, pages: [
      { html: '<p>Algumas somas só têm uma combinação. Vale decorar as mais úteis:</p><p><b>Duas casas:</b> 3 = 1+2 · 4 = 1+3 · 16 = 7+9 · 17 = 8+9<br><b>Três casas:</b> 6 = 1+2+3 · 7 = 1+2+4 · 23 = 6+8+9 · 24 = 7+8+9<br><b>Quatro casas:</b> 10 = 1+2+3+4 · 11 = 1+2+3+5 · 29 = 5+7+8+9 · 30 = 6+7+8+9</p><p>Quanto mais perto do mínimo ou do máximo, menos combinações existem. Comece sempre por essas faixas.</p>' }
    ] },
    { id: 'cruzar', title: 'Cruzando linha e coluna', tier: 3, pages: [
      { html: '<p>Cada casa está numa faixa horizontal e numa vertical. Os números possíveis para ela são os que aparecem <b>nas duas</b>.</p><p>Exemplo: a linha é 16 em duas casas (7 e 9) e a coluna é 6 em três casas (1, 2 e 3)? Não há número em comum: algo está errado. Se a coluna fosse 23 em três casas (6, 8 e 9), a casa em comum só pode ser 9.</p><p>Também ajuda pensar no que <b>falta</b>: se uma faixa de 4 casas soma 12 e três já somam 9, a última é 3.</p>' }
    ] }
  ];

  function play(el, pz, ctx) {
    const { n } = pz, white = pz.runs.flatMap(R => R.cells).filter((x, k, a) => a.indexOf(x) === k).sort((a, b) => a - b);
    const fresh = () => { const v = Array(n * n).fill(0); for (const [i, d] of Object.entries(pz.given)) v[i] = d; return v; };
    let vals = fresh(), sel = white.find(i => !pz.given[i]), hist = [], hl = null;
    el.board.innerHTML = '<div class="kk-wrap"></div>';
    el.side.innerHTML = `<div class="pad">${U.range(9).map(k => `<button type="button" class="key" data-d="${k + 1}">${k + 1}</button>`).join('')}</div><div class="row-btns"><button type="button" class="btn" data-d="0">Apagar</button></div><p class="kk-info small muted" aria-live="polite"></p>`;
    const wrap = el.board.firstChild, info = el.side.querySelector('.kk-info');
    const runsAt = i => pz.runs.filter(R => R.cells.includes(i));
    // a wrong digit counts only once its run is complete and settled (CDL.wordMistakes)
    const mk = CDL.wordMistakes(pz.runs.map(R => R.cells), () => ctx.recount && ctx.recount());
    function render() {
      wrap.innerHTML = boardHTML(pz, vals, { sel, hl, bad: errors(pz, vals), run: sel != null ? runsAt(sel).flatMap(R => R.cells) : [] });
      info.textContent = sel != null ? runsAt(sel).map(R => `${R.dir === 'h' ? 'Linha' : 'Coluna'}: ${R.sum} em ${R.cells.length} casas`).join(' · ') : '';
    }
    function input(d) {
      if (sel == null || pz.given[sel] || vals[sel] === d) return;
      hist.push(vals.slice()); vals[sel] = d; hl = null; render(); ctx.save();
      if (white.every(i => vals[i] === pz.sol[i])) ctx.solved();
    }
    wrap.addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (b) { sel = +b.dataset.i; render(); } });
    el.side.addEventListener('click', e => { const b = e.target.closest('[data-d]'); if (b) input(+b.dataset.d); });
    const onKey = e => {
      if (!document.querySelector('.kk-wrap') || document.querySelector('.modal') || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key >= '1' && e.key <= '9') { input(+e.key); e.preventDefault(); return; }
      if (e.key === 'Backspace' || e.key === 'Delete' || e.key === '0') { input(0); e.preventDefault(); return; }
      const mv = { ArrowUp: -n, ArrowDown: n, ArrowLeft: -1, ArrowRight: 1 }[e.key];
      if (mv && sel != null) { let j = sel + mv; while (j >= 0 && j < n * n && !white.includes(j)) j += mv; if (white.includes(j)) { sel = j; render(); } e.preventDefault(); }
    };
    document.addEventListener('keydown', onKey);
    function hint() {
      ctx.assist();
      const wrong = white.find(i => vals[i] && vals[i] !== pz.sol[i]);
      if (wrong != null) { hl = [wrong]; sel = wrong; render(); return ctx.say('A casa destacada está errada.', [{ label: 'Apagar', fn: () => { hist.push(vals.slice()); vals[wrong] = 0; hl = null; render(); ctx.say(''); ctx.save(); } }]); }
      // what the sums and the digits already placed allow, for every cell
      const cand = startCand(pz, white.filter(i => vals[i]).map(i => [i, vals[i]])); propagate(pz, cand);
      const ready = white.filter(i => !vals[i] && popcnt(cand[i]) === 1);
      // prefer a cell decided by one of its runs on its own
      const score = i => Math.min(...runsAt(i).map(R => R.cells.filter(j => !vals[j]).length));
      const i = ready.sort((a, b) => score(a) - score(b))[0] ?? white.find(j => !vals[j]);
      const d = pz.sol[i];
      // each run's arithmetic, step by step: what is placed, what the empty cells must add to, which sets do it
      const why = runsAt(i).map(R => {
        const put = R.cells.filter(j => vals[j]).map(j => vals[j]), have = put.reduce((x, y) => x + y, 0), rest = R.sum - have, free = R.cells.length - put.length;
        const head = `<b>${R.dir === 'h' ? 'Linha' : 'Coluna'}:</b> soma ${R.sum} em ${R.cells.length} casas`;
        const sub = put.length ? `; já tem ${put.length > 1 ? `${put.join(' + ')} = ` : ''}${have}, então ${free === 1 ? 'a casa vazia é' : `as ${free} vazias somam`} ${R.sum} − ${have} = ${rest}` : '';
        if (free === 1) return `${head}${sub}.`;
        const cs = combos(free, rest).filter(m => !put.some(x => m >> x & 1)).map(bitsOf), ok = [...new Set(cs.flat())].sort((x, y) => x - y);
        return `${head}${sub}. ${cs.length <= 3 ? `${rest} em ${free} casas ${cs.length === 1 ? 'só dá' : 'dá'} ${cs.map(c => c.join(' + ')).join(' ou ')}` : `Há ${cs.length} combinações`}: esta casa pode ter ${ok.join(', ')}.`;
      });
      hl = [i, ...runsAt(i).flatMap(R => R.cells)]; sel = i; render();
      ctx.say(`<p>Olhe a casa destacada.</p><p>${why.join('</p><p>')}</p><p>${why.length > 1 ? 'Cruzando as duas listas (e os números das faixas vizinhas), só um número serve. Qual?' : 'Só um número serve. Qual?'}</p>`, [{ label: 'Preencher', fn: () => { sel = i; ctx.say(''); input(d); } }]);
    }
    render();
    // the last few empty cells, when the sums decide all of them (offered as a free fill by js/app.js)
    function auto() {
      const empty = white.filter(i => !vals[i]);
      if (!empty.length || empty.length > CDL.RULES.auto.max || white.some(i => vals[i] && vals[i] !== pz.sol[i])) return null;
      const cand = startCand(pz, white.filter(i => vals[i]).map(i => [i, vals[i]])); propagate(pz, cand);
      return empty.every(i => cand[i] && !(cand[i] & (cand[i] - 1))) ? empty.map(i => [i, Math.log2(cand[i])]) : null;
    }
    function fill(list) { hist.push(vals.slice()); for (const [i, d] of list) vals[i] = d; hl = null; render(); ctx.save(); if (white.every(i => vals[i] === pz.sol[i])) ctx.solved(); }
    return {
      auto, fill,
      hint,
      undo() { if (hist.length) { vals = hist.pop(); hl = null; render(); ctx.save(); } },
      restart() { vals = fresh(); hist = []; hl = null; mk.reset(); render(); },
      // wrong digits in complete, settled runs: the app counts them as mistakes and offers help after a run of them
      wrong: () => mk.count(i => vals[i], i => vals[i] === pz.sol[i]),
      getState: () => vals, setState(s) { if (Array.isArray(s) && s.length === n * n) { vals = s; render(); } },
      destroy() { mk.stop(); document.removeEventListener('keydown', onKey); }
    };
  }
  const thumb = '<svg viewBox="0 0 90 90" aria-hidden="true"><rect x="3" y="3" width="84" height="84" rx="4" fill="none" stroke="currentColor" stroke-width="3"/><path d="M31 3v84M59 3v84M3 31h84M3 59h84" stroke="currentColor" stroke-width="2"/><rect x="3" y="3" width="28" height="28" fill="currentColor"/><rect x="31" y="3" width="28" height="28" fill="currentColor" opacity=".85"/><rect x="3" y="31" width="28" height="28" fill="currentColor" opacity=".85"/><path d="M31 3l28 28M3 31l28 28" stroke="var(--paper)" stroke-width="2"/><g font-size="11" font-weight="800" fill="var(--paper)"><text x="35" y="54" transform="translate(0,-22)">4</text><text x="8" y="54">3</text></g><g font-size="18" font-weight="800" text-anchor="middle" fill="currentColor"><text x="45" y="52">1</text><text x="73" y="52">2</text><text x="45" y="80">3</text></g></svg>';
  // exercises (CDL.drill): on these lesson pages the player does the step instead of reading it
  for (const [id, p, t] of [
    ['regras', 0, { ask: 'A linha soma <b>3</b> em duas casas e a coluna soma <b>4</b> em duas casas. Que número vai na casa onde elas se cruzam?', opts: ['1', '2', '3', '4'], ans: 0,
      why: ['', '2 serve na linha (1 + 2 = 3), mas na coluna 4 − 2 = 2 repetiria o 2.', '3 serve na coluna (1 + 3 = 4), mas na linha 3 − 3 = 0, e o menor número é 1.', '4 sozinho já passa da soma da linha, 3.'],
      ok: 'Linha: 3 em duas casas só pode ser 1 + 2. Coluna: 4 em duas casas só pode ser 1 + 3 (2 + 2 repete). O número que está nas duas listas é o 1.' }],
    ['combinacoes', 0, { ask: 'Uma faixa de 3 casas soma <b>23</b>. Quais números vão nela?', opts: ['6, 8 e 9', '7, 8 e 8', '5, 9 e 9', '7, 7 e 9'], ans: 0,
      why: ['', 'Repete o 8: numa faixa os números não se repetem.', 'Repete o 9: numa faixa os números não se repetem.', 'Repete o 7: numa faixa os números não se repetem.'],
      ok: 'A maior soma com 3 números diferentes é 7 + 8 + 9 = 24. Para dar 23, diminua 1 do menor: 6 + 8 + 9 = 23. É a única combinação.' }],
    ['cruzar', 0, { ask: 'A linha soma <b>16</b> em duas casas e a coluna soma <b>23</b> em três casas. Que número vai na casa comum?', opts: ['9', '7', '8', '6'], ans: 0,
      why: ['', '7 serve na linha (7 + 9 = 16), mas a coluna 23 só tem 6, 8 e 9.', '8 serve na coluna, mas na linha 16 − 8 = 8 repetiria o 8.', '6 serve na coluna, mas na linha 16 − 6 = 10, e o maior número é 9.'],
      ok: 'Linha: 16 em duas casas só pode ser 7 + 9. Coluna: 23 em três casas só pode ser 6 + 8 + 9. O único número nas duas listas é o 9.' }]
  ]) LESSONS.find(L => L.id === id).pages[p].try = t;
  CDL.register({ id: 'kakuro', name: 'Kakuro', tagline: 'Somas cruzadas, sem repetir números.', win: 'Você vence quando cada faixa soma a sua pista, sem repetir números dentro dela.', accent: 'kk', thumb, tiers: TIERS, lessons: LESSONS, generate, play, _test: { generate, propagate, startCand, solvedBy, combos } });
})();
