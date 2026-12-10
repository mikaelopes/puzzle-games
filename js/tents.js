// Barracas (tents and trees): put one tent next to each tree (up, down, left or right). Tents never touch, not even
// diagonally, and the numbers say how many tents each row and column has. Puzzles are kept only when the logic engine
// below solves them from the counts alone, which also proves the answer is unique; the same engine explains the hints.
(() => {
  const { U } = CDL;
  const TIERS = [
    { name: 'Iniciante', desc: 'Campo 6×6.', n: 6, k: 6, lesson: 'regras' },
    { name: 'Fácil', desc: 'Campo 7×7.', n: 7, k: 9, lesson: 'regras' },
    { name: 'Médio', desc: 'Campo 8×8.', n: 8, k: 12, lesson: 'vizinhas' },
    { name: 'Difícil', desc: 'Campo 10×10.', n: 10, k: 19, lesson: 'trechos' },
    { name: 'Mestre', desc: 'Campo 12×12.', n: 12, k: 28, lesson: 'trechos' }
  ];
  const G = 1, T = 2; // cell states: 0 unknown, 1 grass, 2 tent

  // ---------- layout ----------
  function layout(n, k, r) {
    const N = n * n, tent = new Uint8Array(N), tree = new Uint8Array(N);
    const nb4 = i => { const y = (i / n) | 0, x = i % n, o = []; if (y) o.push(i - n); if (y < n - 1) o.push(i + n); if (x) o.push(i - 1); if (x < n - 1) o.push(i + 1); return o; };
    const nb8 = i => { const y = (i / n) | 0, x = i % n, o = []; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if ((a || b) && y + a >= 0 && y + a < n && x + b >= 0 && x + b < n) o.push(i + a * n + b); return o; };
    let placed = 0;
    for (const i of U.shuffle(r, U.range(N))) {
      if (placed === k) break;
      if (tent[i] || tree[i] || nb8(i).some(j => tent[j])) continue;
      const spots = nb4(i).filter(j => !tent[j] && !tree[j]); if (!spots.length) continue;
      tent[i] = 1; tree[U.pick(r, spots)] = 1; placed++;
    }
    return placed === k ? { tent, tree } : null;
  }

  // ---------- logic engine ----------
  // st: per-cell state, narrowed in place (trees stay 0 and are skipped). onSet(i, v, why) hears every deduction; return true to stop.
  function engine(pz, st, onSet) {
    const { n } = pz, N = n * n, tree = new Set(pz.trees);
    const nb4 = i => { const y = (i / n) | 0, x = i % n, o = []; if (y) o.push(i - n); if (y < n - 1) o.push(i + n); if (x) o.push(i - 1); if (x < n - 1) o.push(i + 1); return o; };
    const nb8 = i => { const y = (i / n) | 0, x = i % n, o = []; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if ((a || b) && y + a >= 0 && y + a < n && x + b >= 0 && x + b < n) o.push(i + a * n + b); return o; };
    let stop = false;
    const set = (i, v, why) => { if (i < 0 || tree.has(i) || st[i] || stop) return false; st[i] = v; if (onSet && onSet(i, v, why)) stop = true; return true; };
    for (let i = 0; i < N; i++) if (!tree.has(i) && !nb4(i).some(j => tree.has(j))) set(i, G, 'Esta casa não encosta em nenhuma árvore (de lado, em cima ou embaixo): só pode ser grama.');
    const lines = [];
    for (let k = 0; k < n; k++) { lines.push([U.range(n).map(c => k * n + c), pz.rows[k], `linha ${k + 1}`]); lines.push([U.range(n).map(r => r * n + k), pz.cols[k], `coluna ${k + 1}`]); }
    for (let changed = true; changed && !stop;) {
      changed = false;
      // tents never touch
      for (let i = 0; i < N && !stop; i++) if (st[i] === T) for (const j of nb8(i)) if (set(j, G, 'Barracas nunca se encostam, nem na diagonal: em volta de uma barraca só há grama.')) changed = true;
      // pairing: each tree needs its own tent; a tent belongs to one of its trees
      const tentTrees = i => nb4(i).filter(j => tree.has(j));
      const owner = new Map(); // tree -> tent, when the tent has only that tree left
      for (let pass = 0; pass < 3; pass++) for (let i = 0; i < N; i++) if (st[i] === T) { const free = tentTrees(i).filter(t => owner.get(t) === undefined || owner.get(t) === i); if (free.length === 1) owner.set(free[0], i); }
      const taken = new Set(owner.keys());
      for (let i = 0; i < N && !stop; i++) if (!st[i] && !tree.has(i) && tentTrees(i).every(t => taken.has(t))) if (set(i, G, 'As árvores em volta desta casa já têm cada uma a sua barraca: aqui é grama.')) changed = true;
      for (const t of pz.trees) {
        if (stop || taken.has(t)) continue;
        const near = nb4(t).filter(j => !tree.has(j));
        if (near.some(j => st[j] === T && tentTrees(j).length === 1)) continue;
        const cand = near.filter(j => !st[j] || (st[j] === T && !Array.from(owner.values()).includes(j)));
        const open = cand.filter(j => !st[j]);
        if (cand.length === 1 && open.length === 1) { if (set(open[0], T, 'Esta árvore só tem uma casa livre ao lado para a sua barraca.')) changed = true; }
        else if (!cand.some(j => st[j] === T) && open.length >= 2) {
          // the tent is in one of the open cells: anything touching all of them is grass
          const common = nb8(open[0]).filter(c => !open.includes(c) && open.every(o => nb8(o).includes(c)));
          for (const c of common) if (set(c, G, 'A barraca desta árvore fica numa das casas livres ao lado dela, e todas elas encostam na casa destacada: ali é grama.')) changed = true;
        }
      }
      // row and column counts
      for (const [cells, want, what] of lines) {
        if (stop) break;
        const tents = cells.filter(i => st[i] === T).length, open = cells.filter(i => !st[i] && !tree.has(i));
        if (!open.length) continue;
        if (tents === want) { for (const i of open) if (set(i, G, `A ${what} pede ${want} barraca${want === 1 ? '' : 's'} e já tem todas: o resto é grama.`)) changed = true; continue; }
        // runs of free cells: a run of L holds at most ceil(L/2) tents
        const runs = []; let cur = [];
        for (const i of cells) { if (!st[i] && !tree.has(i)) cur.push(i); else { if (cur.length) runs.push(cur); cur = []; } }
        if (cur.length) runs.push(cur);
        const cap = runs.reduce((a, R) => a + Math.ceil(R.length / 2), 0);
        if (tents + cap !== want) continue;
        for (const R of runs) {
          if (R.length % 2) R.forEach((i, k) => { if (set(i, k % 2 ? G : T, `A ${what} pede ${want} barraca${want === 1 ? '' : 's'}${tents ? ` e já tem ${tents}: faltam ${want} − ${tents} = ${want - tents}` : ''}. Nos trechos livres cabem no máximo ${runs.map(R => Math.ceil(R.length / 2)).join(' + ')} = ${cap} (num trecho de L casas cabem L ÷ 2, arredondando para cima). É exatamente o que falta, então cada trecho fica cheio: num trecho de ${R.length} casa${R.length > 1 ? 's' : ''}, barracas alternadas a partir da ponta.`)) changed = true; });
          else if (R.length === 2) for (const c of nb8(R[0]).filter(c => !R.includes(c) && nb8(R[1]).includes(c))) if (set(c, G, `A ${what} pede ${want - tents} barraca${want - tents === 1 ? '' : 's'} a mais, e os trechos livres comportam no máximo ${cap}: cada par de casas livres tem uma barraca. A casa destacada encosta nas duas casas do par, então encostaria na barraca de qualquer jeito: é grama.`)) changed = true;
        }
      }
    }
  }
  const solved = (pz, st) => { const tree = new Set(pz.trees); return st.every((v, i) => v || tree.has(i)); };

  function generate(t, r) {
    const { n, k } = TIERS[t], N = n * n;
    for (let att = 0; att < 400; att++) {
      const L = layout(n, k, r); if (!L) continue;
      const pz = { n, trees: U.range(N).filter(i => L.tree[i]), rows: U.range(n).map(y => U.range(n).filter(x => L.tent[y * n + x]).length), cols: U.range(n).map(x => U.range(n).filter(y => L.tent[y * n + x]).length) };
      const st = new Uint8Array(N); engine(pz, st);
      if (!solved(pz, st)) continue;
      pz.sol = U.range(N).filter(i => L.tent[i]);
      return pz;
    }
    throw new Error('falhou');
  }

  // ---------- board ----------
  const TREE = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 2 4 11h3l-4 5h14l-4-5h3z" fill="currentColor"/><rect x="9" y="15" width="2" height="4" fill="currentColor"/></svg>';
  const TENT = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 3 2 17h16z" fill="currentColor"/><path d="M10 9l-3 8h6z" fill="var(--paper)"/></svg>';
  // the rows (r0, r1…) and columns (c0, c1…) holding more tents than their number
  function overLines(pz, st) {
    const { n } = pz, out = new Set(), count = cells => cells.filter(i => st[i] === T).length;
    for (let k = 0; k < n; k++) { if (count(U.range(n).map(x => k * n + x)) > pz.rows[k]) out.add('r' + k); if (count(U.range(n).map(y => y * n + k)) > pz.cols[k]) out.add('c' + k); }
    return out;
  }
  function boardHTML(pz, st, opt = {}) {
    const { n } = pz, tree = new Set(pz.trees), hl = new Set(opt.hl || []), bad = new Set(opt.bad || []), over = opt.over || overLines(pz, st);
    let h = `<div class="bk-board" role="group" aria-label="Campo" style="--n:${n}">`;
    const count = cells => cells.filter(i => st[i] === T).length;
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        const i = y * n + x;
        if (tree.has(i)) { h += `<span role="img" class="bc tr" aria-label="linha ${y + 1} coluna ${x + 1}: árvore">${TREE}</span>`; continue; }
        const cls = ['bc', st[i] === G ? 'gr' : st[i] === T ? 'tn' : '']; if (hl.has(i)) cls.push('hl'); if (bad.has(i)) cls.push('bad');
        h += `<button type="button" class="${cls.join(' ')}" data-i="${i}" aria-label="linha ${y + 1} coluna ${x + 1}: ${st[i] === G ? 'grama' : st[i] === T ? 'barraca' : 'vazia'}">${st[i] === T ? TENT : st[i] === G ? '<span>·</span>' : ''}</button>`;
      }
      const c = count(U.range(n).map(x => y * n + x));
      h += `<span role="img" class="bk-k${c === pz.rows[y] ? ' ok' : over.has('r' + y) ? ' over' : ''}" aria-label="linha ${y + 1}: ${pz.rows[y]} barracas">${pz.rows[y]}</span>`;
    }
    for (let x = 0; x < n; x++) { const c = count(U.range(n).map(y => y * n + x)); h += `<span role="img" class="bk-k${c === pz.cols[x] ? ' ok' : over.has('c' + x) ? ' over' : ''}" aria-label="coluna ${x + 1}: ${pz.cols[x]} barracas">${pz.cols[x]}</span>`; }
    return h + '<span></span></div>';
  }

  const exPz = { n: 4, trees: [1, 11], rows: [1, 0, 0, 1], cols: [1, 0, 0, 1] };
  const exSt = Uint8Array.from([T, 0, G, G, G, G, G, G, G, G, G, 0, G, G, G, T]);
  const LESSONS = [
    { id: 'regras', title: 'As regras', tier: 0, pages: [
      { html: `<p>Cada árvore tem <b>uma barraca</b> encostada nela: em cima, embaixo ou de lado (não na diagonal).</p><p>1. Barracas <b>nunca se encostam</b>, nem na diagonal.<br>2. Os números dizem quantas barracas há em cada linha e coluna.<br>3. Há tantas barracas quanto árvores, e cada barraca pertence a uma árvore só.</p><div class="ex">${boardHTML(exPz, exSt)}</div><p><b>Como jogar aqui:</b> toque numa casa para marcar grama (·), de novo para barraca, de novo para limpar.</p>` }
    ] },
    { id: 'vizinhas', title: 'Grama de graça', tier: 2, pages: [
      { html: '<p>Comece marcando grama em todas as casas que <b>não encostam em nenhuma árvore</b>: nelas não cabe barraca.</p><p>Linhas e colunas com 0 são grama inteira. Quando uma linha já tem todas as barracas, o resto é grama.</p><p>Toda barraca tem grama nas oito casas em volta. E quando uma árvore tem só uma casa livre ao lado, a barraca é ali.</p>' }
    ] },
    { id: 'trechos', title: 'Contando o espaço', tier: 3, pages: [
      { html: '<p>Num trecho livre de 3 casas seguidas cabem no máximo 2 barracas (nas pontas); num de 2 casas, só 1.</p><p>Se a linha precisa de <b>todas</b> as barracas que cabem nos trechos livres, os trechos ímpares ficam alternados, começando pela ponta.</p><p>E se a barraca de uma árvore cai numa de duas casas, qualquer casa que encoste nas duas é grama.</p>' }
    ] }
  ];

  function play(el, pz, ctx) {
    const { n } = pz, N = n * n, isTent = new Set(pz.sol), tree = new Set(pz.trees);
    let st = new Uint8Array(N), hist = [], hl = null, bad = null;
    el.board.innerHTML = '<div class="bk-wrap"></div>';
    el.side.innerHTML = '<p class="muted small">Toque: grama, barraca, limpar. Cada árvore tem uma barraca ao lado; os números dizem quantas há em cada linha e coluna.</p>';
    const wrap = el.board.firstChild;
    // a row or column over its number turns red only once the board settles (CDL.settled)
    const red = CDL.settled(() => render());
    const render = (now = false) => { wrap.innerHTML = boardHTML(pz, st, { hl, bad, over: red.marks(overLines(pz, st), now) }); };
    function check() { if (U.range(N).every(i => tree.has(i) || (st[i] === T) === isTent.has(i))) { for (let i = 0; i < N; i++) if (!st[i] && !tree.has(i)) st[i] = G; render(); ctx.solved(); } }
    wrap.addEventListener('click', e => {
      const b = e.target.closest('[data-i]'); if (!b) return; const i = +b.dataset.i;
      hist.push(st.slice()); st[i] = (st[i] + 1) % 3; hl = bad = null; render(); ctx.save(); check();
    });
    function hint() {
      ctx.assist();
      const wrong = U.range(N).filter(i => st[i] && (st[i] === T) !== isTent.has(i));
      if (wrong.length) { bad = wrong; hl = null; render(); return ctx.say(`<p>${wrong.length === 1 ? 'A casa destacada está marcada errada' : 'As casas destacadas estão marcadas erradas'}.</p>`, [{ label: 'Limpar', fn: () => { hist.push(st.slice()); wrong.forEach(i => st[i] = 0); bad = null; render(); ctx.say(''); ctx.save(); } }]); }
      const s2 = st.slice(); let found = null;
      engine(pz, s2, (i, v, why) => { if (!st[i]) { found = { i, v, why }; return true; } });
      if (!found) { const i = U.range(N).find(k => !st[k] && !tree.has(k)); found = { i, v: isTent.has(i) ? T : G, why: 'Pelo que já está marcado,' }; }
      const { i, v, why } = found; hl = [i]; bad = null; render();
      ctx.say(`<p>${why} Dá para decidir a casa destacada: barraca ou grama?</p>`, [{ label: 'Marcar', fn: () => { hist.push(st.slice()); st[i] = v; hl = null; render(); ctx.say(''); ctx.save(); check(); } }]);
    }
    render();
    return {
      hint,
      undo() { if (hist.length) { st = hist.pop(); hl = bad = null; render(); ctx.save(); } },
      restart() { st = new Uint8Array(N); hist = []; hl = bad = null; render(); },
      // cells that contradict the solution: the app watches it to offer help after a run of mistakes
      wrong: () => U.range(N).filter(i => st[i] && !tree.has(i) && (st[i] === T) !== isTent.has(i)).length,
      getState: () => Array.from(st), setState(s) { if (Array.isArray(s) && s.length === N) { st = Uint8Array.from(s); render(true); } },
      destroy() { red.stop(); }
    };
  }
  const thumb = '<svg viewBox="0 0 90 90" aria-hidden="true"><rect x="3" y="3" width="84" height="84" rx="4" fill="none" stroke="currentColor" stroke-width="3"/><g fill="currentColor"><path d="M26 12 12 36h7l-9 13h32l-9-13h7z"/><rect x="24" y="48" width="4" height="10"/><path d="M62 40 44 76h36z" opacity=".9"/></g><path d="M62 56l-6 20h12z" fill="var(--paper,#fff)"/></svg>';
  // exercises (CDL.drill): on these lesson pages the player does the step instead of reading it
  for (const [id, p, t] of [
    ['regras', 0, { ask: 'Toque em todas as casas onde a barraca desta árvore PODE ficar.', cols: 3, cells: ['', '', '', '', '🌳', '', '', '', ''], pick: [1, 3, 5, 7], mark: '⛺',
      no: i => i === 4 ? 'Essa é a árvore.' : 'Diagonal não conta: a barraca encosta na árvore pelo lado.',
      ok: 'Em cima, embaixo, à esquerda ou à direita. A barraca vai em uma dessas 4 casas; as outras pistas dizem qual.' }],
    ['vizinhas', 0, { ask: 'A linha 2 tem o número <b>0</b>. Toque nas casas dela que são grama.', cols: 4, cells: ['', '🌳', '', '', '', '', '', '', '', '', '🌳', ''], hl: [4, 5, 6, 7], pick: [4, 5, 6, 7], mark: '·',
      no: 'Procure só na linha 2.', ok: 'O número 0 quer dizer nenhuma barraca na linha: as 4 casas são grama, mesmo as que encostam numa árvore.' }]
  ]) LESSONS.find(L => L.id === id).pages[p].try = t;
  CDL.register({ id: 'barracas', name: 'Barracas', tagline: 'Uma barraca ao lado de cada árvore.', win: 'Você vence quando cada árvore tem a sua barraca, sem barracas encostadas e com as contagens certas.', accent: 'bk', thumb, tiers: TIERS, lessons: LESSONS, generate, play, _test: { generate, engine, solved } });
})();
