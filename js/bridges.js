// Pontes (bridges): connect the islands with horizontal and vertical bridges, one or two between a pair, never crossing,
// so each island has as many bridges as its number and every island is reachable. Boards are only accepted when the
// logic engine solves them alone, which also makes the solution unique; hints come from the same engine.
(() => {
  const { U } = CDL;
  const TIERS = [
    { name: 'Iniciante', desc: 'Mapa 7×7 com poucas ilhas.', w: 7, h: 7, k: 8, lesson: 'regras' },
    { name: 'Fácil', desc: 'Mapa 8×8.', w: 8, h: 8, k: 12, lesson: 'regras' },
    { name: 'Médio', desc: 'Mapa 9×9.', w: 9, h: 9, k: 16, lesson: 'limites' },
    { name: 'Difícil', desc: 'Mapa 10×10, mais ilhas.', w: 10, h: 10, k: 22, lesson: 'isolar' },
    { name: 'Mestre', desc: 'Mapa 12×12.', w: 12, h: 12, k: 30, lesson: 'isolar' }
  ];

  // possible bridges: from each island to the nearest island to its right and below
  function edgesOf(pz) {
    const { w, h, isl } = pz, at = new Map(isl.map((x, k) => [x.i, k])), E = [];
    isl.forEach((x, a) => {
      const r = (x.i / w) | 0, c = x.i % w;
      for (const [dr, dc, dir] of [[0, 1, 'h'], [1, 0, 'v']]) {
        const cells = [];
        for (let rr = r + dr, cc = c + dc; rr < h && cc < w; rr += dr, cc += dc) {
          const j = rr * w + cc; if (at.has(j)) { if (cells.length) E.push({ a, b: at.get(j), dir, cells }); break; } cells.push(j);
        }
      }
    });
    E.forEach(e => { e.cross = E.map((f, k) => f.dir !== e.dir && f.cells.some(j => e.cells.includes(j)) ? k : -1).filter(k => k >= 0); });
    return E;
  }

  // ---------- logic engine ----------
  // lo/hi: bounds on the bridges of each edge. Narrows them in place; onRaise(e, island, rule) for explanations.
  function engine(pz, E, lo, hi, onRaise) {
    const N = pz.isl.length, inc = pz.isl.map((_, k) => E.map((e, j) => e.a === k || e.b === k ? j : -1).filter(j => j >= 0));
    for (let changed = true; changed;) {
      changed = false;
      for (let j = 0; j < E.length; j++) if (lo[j] > 0) for (const f of E[j].cross) if (hi[f] > 0) { hi[f] = 0; changed = true; }
      for (let j = 0; j < E.length; j++) {
        const A = pz.isl[E[j].a].n, B = pz.isl[E[j].b].n;
        // two 1s joined, or two 2s doubly joined, would form a closed group cut off from the rest
        let cap = Math.min(2, A, B); if (N > 2 && A === 1 && B === 1) cap = 0; if (N > 2 && A === 2 && B === 2) cap = Math.min(cap, 1);
        if (hi[j] > cap) { hi[j] = cap; changed = true; }
      }
      for (let k = 0; k < N; k++) {
        const n = pz.isl[k].n, J = inc[k], sHi = J.reduce((a, j) => a + hi[j], 0), sLo = J.reduce((a, j) => a + lo[j], 0);
        for (const j of J) {
          const nl = Math.max(lo[j], n - (sHi - hi[j])), nh = Math.min(hi[j], n - (sLo - lo[j]));
          if (nl > lo[j]) { const old = lo[j]; lo[j] = nl; changed = true; if (onRaise && onRaise(j, k, old)) return; }
          if (nh < hi[j]) { hi[j] = nh; changed = true; }
        }
      }
    }
  }
  function solve(pz) {
    const E = edgesOf(pz), lo = E.map(() => 0), hi = E.map(() => 2);
    engine(pz, E, lo, hi);
    return { E, lo, hi, solved: lo.every((v, j) => v === hi[j]) };
  }

  function generate(t, r) {
    const T = TIERS[t], { w, h } = T;
    for (let att = 0; att < 300; att++) {
      const occ = new Map(), isl = [], br = new Map();
      const free = j => !occ.has(j);
      const start = U.int(r, w * h); isl.push({ i: start }); occ.set(start, 'i');
      for (let tries = 0; isl.length < T.k && tries < 400; tries++) {
        const from = U.pick(r, isl), [dr, dc] = U.pick(r, [[0, 1], [0, -1], [1, 0], [-1, 0]]), d = 2 + U.int(r, 4);
        const r0 = (from.i / w) | 0, c0 = from.i % w, rr = r0 + dr * d, cc = c0 + dc * d;
        if (rr < 0 || rr >= h || cc < 0 || cc >= w) continue;
        const path = []; for (let s = 1; s < d; s++) path.push((r0 + dr * s) * w + c0 + dc * s);
        const j = rr * w + cc;
        if (!free(j) || path.some(p => !free(p))) continue;
        // islands never sit side by side
        if ([[0, 1], [0, -1], [1, 0], [-1, 0]].some(([a, b]) => { const y = rr + a, x = cc + b; return y >= 0 && y < h && x >= 0 && x < w && occ.get(y * w + x) === 'i'; })) continue;
        occ.set(j, 'i'); path.forEach(p => occ.set(p, 'b')); isl.push({ i: j });
        br.set([from.i, j].sort((a, b) => a - b).join(), r() < .35 ? 2 : 1);
      }
      if (isl.length < T.k) continue;
      isl.sort((a, b) => a.i - b.i);
      for (const x of isl) x.n = [...br].filter(([k]) => k.split(',').map(Number).includes(x.i)).reduce((a, [, v]) => a + v, 0);
      const pz = { w, h, isl: isl.map(x => ({ i: x.i, n: x.n })) };
      const res = solve(pz); if (!res.solved) continue;
      const want = res.E.map(e => br.get([isl[e.a].i, isl[e.b].i].join()) || 0);
      if (want.some((v, j) => v !== res.lo[j])) continue; // the engine must find the board's own bridges
      pz.sol = want;
      return pz;
    }
    throw new Error('falhou');
  }

  // ---------- board ----------
  const U10 = 10;
  function boardSVG(pz, E, cur, opt = {}) {
    const { w, h } = pz, xy = i => [(i % w) * U10 + 5, ((i / w) | 0) * U10 + 5], hl = new Set(opt.hl || []), bad = new Set(opt.bad || []);
    const deg = pz.isl.map((_, k) => E.reduce((a, e, j) => a + (e.a === k || e.b === k ? cur[j] : 0), 0));
    let s = `<svg class="pn-svg" viewBox="0 0 ${w * U10} ${h * U10}" role="group" aria-label="Mapa das ilhas">`;
    s += `<g class="pn-grid">${U.range(w * h).map(i => { const [x, y] = xy(i); return `<circle cx="${x}" cy="${y}" r=".7"/>`; }).join('')}</g>`;
    E.forEach((e, j) => {
      const [x1, y1] = xy(pz.isl[e.a].i), [x2, y2] = xy(pz.isl[e.b].i), cls = `pn-b${hl.has(j) ? ' hl' : ''}${bad.has(j) ? ' bad' : ''}`;
      if (hl.has(j)) s += `<line class="pn-hl" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`;
      if (cur[j] === 1) s += `<line class="${cls}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`;
      if (cur[j] === 2) { const ox = e.dir === 'v' ? 1.3 : 0, oy = e.dir === 'h' ? 1.3 : 0; s += `<line class="${cls}" x1="${x1 - ox}" y1="${y1 - oy}" x2="${x2 - ox}" y2="${y2 - oy}"/><line class="${cls}" x1="${x1 + ox}" y1="${y1 + oy}" x2="${x2 + ox}" y2="${y2 + oy}"/>`; }
      // tap target between the two islands
      const a = e.dir === 'h' ? [x1 + 4, y1 - 3.5, x2 - x1 - 8, 7] : [x1 - 3.5, y1 + 4, 7, y2 - y1 - 8];
      s += `<rect class="pn-hit" data-e="${j}" x="${a[0]}" y="${a[1]}" width="${a[2]}" height="${a[3]}"><title>${cur[j]} ponte${cur[j] === 1 ? '' : 's'}</title></rect>`;
    });
    pz.isl.forEach((x, k) => {
      const [cx, cy] = xy(x.i), st = deg[k] === x.n ? ' ok' : deg[k] > x.n ? ' over' : '';
      s += `<g class="pn-i${st}${opt.sel === k ? ' sel' : ''}${opt.hi === k ? ' hi' : ''}" data-k="${k}" role="button" tabindex="0" aria-label="Ilha ${x.n}, linha ${((x.i / w) | 0) + 1}, coluna ${x.i % w + 1}: ${deg[k]} de ${x.n} pontes"><circle cx="${cx}" cy="${cy}" r="4.1"/><text x="${cx}" y="${cy + 1.9}" text-anchor="middle">${x.n}</text></g>`;
    });
    return s + '</svg>';
  }

  const exPz = { w: 5, h: 3, isl: [{ i: 0, n: 3 }, { i: 2, n: 2 }, { i: 10, n: 2 }, { i: 14, n: 1 }] };
  const exE = edgesOf(exPz), exCur = exE.map(e => (e.a === 0 && e.b === 1 ? 1 : e.a === 0 && e.b === 2 ? 2 : e.a === 1 && e.b === 3 ? 0 : 0));
  const LESSONS = [
    { id: 'regras', title: 'As regras', tier: 0, pages: [
      { html: `<p>Cada círculo é uma ilha. Ligue as ilhas com <b>pontes</b> retas, na horizontal ou na vertical:</p><p>1. Cada ilha tem <b>exatamente</b> o número de pontes que mostra.<br>2. Entre duas ilhas cabem <b>uma ou duas</b> pontes.<br>3. Pontes <b>não se cruzam</b>.<br>4. No fim, dá para ir de <b>qualquer ilha a qualquer outra</b> pelas pontes.</p><div class="ex pn-ex">${boardSVG(exPz, exE, exCur)}</div><p><b>Como jogar aqui:</b> toque no espaço entre duas ilhas (ou numa ilha e depois na outra) para pôr uma ponte; toque de novo para duas; mais uma vez para tirar. A ilha completa fica preenchida.</p>` }
    ] },
    { id: 'limites', title: 'Contando o máximo', tier: 2, pages: [
      { html: '<p>Uma ilha com <b>4</b> no canto só tem 2 vizinhas, e cada ligação aceita no máximo 2 pontes: são <b>duas pontes para cada lado</b>.</p><p>Generalizando: some o máximo que cada direção ainda aceita. Se esse total for igual ao número da ilha, use o máximo em todas. Se faltar só um pouco, cada direção precisa de pelo menos uma ponte.</p><p>Exemplo: uma ilha <b>5</b> com três vizinhas (máximo 6) perde no máximo 1 ponte; então cada uma das três direções tem pelo menos 1.</p>' }
    ] },
    { id: 'isolar', title: 'Não isole grupos', tier: 3, pages: [
      { html: '<p>Lembre da regra 4: todas as ilhas precisam ficar ligadas.</p><p>Duas ilhas <b>1</b> nunca se ligam uma à outra: a dupla ficaria isolada. Duas ilhas <b>2</b> não podem ter duas pontes entre si pelo mesmo motivo.</p><p>Isso elimina opções e muitas vezes deixa uma única direção para a ponte.</p><p>Também vale olhar cruzamentos: uma ponte colocada bloqueia todas as ligações que a atravessariam.</p>' }
    ] }
  ];

  function play(el, pz, ctx) {
    const E = edgesOf(pz);
    let cur = E.map(() => 0), hist = [], sel = -1, hl = null, bad = null, hiIsl = -1;
    el.board.innerHTML = '<div class="pn-wrap"></div>';
    el.side.innerHTML = '<p class="pn-live" aria-live="polite"></p><p class="muted small">Toque entre duas ilhas para pôr uma ponte, de novo para duas, de novo para tirar.</p>';
    const wrap = el.board.firstChild, live = el.side.querySelector('.pn-live');
    function render() {
      wrap.innerHTML = boardSVG(pz, E, cur, { sel, hl, bad, hi: hiIsl });
      const deg = pz.isl.map((_, k) => E.reduce((a, e, j) => a + (e.a === k || e.b === k ? cur[j] : 0), 0));
      live.textContent = `${pz.isl.filter((x, k) => deg[k] === x.n).length} de ${pz.isl.length} ilhas completas`;
    }
    function cycle(j) {
      const next = (cur[j] + 1) % 3;
      if (next && E[j].cross.some(f => cur[f])) { live.textContent = 'Essa ponte cruzaria outra.'; return; }
      hist.push(cur.slice()); cur[j] = next; hl = bad = null; hiIsl = -1; render(); ctx.save();
      if (cur.every((v, k) => v === pz.sol[k])) ctx.solved();
    }
    function pickIsland(k) {
      if (sel < 0 || sel === k) { sel = sel === k ? -1 : k; render(); return; }
      const j = E.findIndex(e => (e.a === sel && e.b === k) || (e.a === k && e.b === sel));
      sel = -1; if (j < 0) { render(); live.textContent = 'Essas ilhas não estão na mesma linha ou coluna, sem nada no meio.'; return; }
      cycle(j);
    }
    wrap.addEventListener('click', e => {
      const hit = e.target.closest('[data-e]'), isl = e.target.closest('[data-k]');
      if (isl) pickIsland(+isl.dataset.k); else if (hit) { sel = -1; cycle(+hit.dataset.e); }
    });
    wrap.addEventListener('keydown', e => { const isl = e.target.closest('[data-k]'); if (isl && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); const k = +isl.dataset.k; pickIsland(k); wrap.querySelector(`[data-k="${k}"]`)?.focus(); } });
    function hint() {
      ctx.assist();
      const wrong = E.map((_, j) => j).filter(j => cur[j] > pz.sol[j]);
      if (wrong.length) { bad = wrong; hl = null; render(); return ctx.say(`<p>${wrong.length === 1 ? 'A ponte destacada não faz parte da solução' : 'As pontes destacadas não fazem parte da solução'}.</p>`, [{ label: 'Tirar', fn: () => { hist.push(cur.slice()); wrong.forEach(j => cur[j] = pz.sol[j]); bad = null; render(); ctx.say(''); ctx.save(); } }]); }
      const lo = cur.slice(), hiB = E.map(() => 2); let found = null;
      engine(pz, E, lo, hiB, (j, k) => { if (lo[j] > cur[j]) { found = { j, k }; return true; } });
      if (!found) { const j = E.findIndex((_, x) => cur[x] < pz.sol[x]); found = { j, k: E[j].a }; lo[j] = pz.sol[j]; }
      const { j, k } = found, x = pz.isl[k], add = lo[j];
      const deg = E.reduce((a, e, q) => a + (e.a === k || e.b === k ? cur[q] : 0), 0);
      hl = [j]; hiIsl = k; bad = null; render();
      // the count behind it: the most the other directions can still take, and what is left for this one
      const others = E.map((e, q) => (e.a === k || e.b === k) && q !== j ? Math.max(hiB[q], cur[q]) : -1).filter(v => v >= 0), room = others.reduce((a, v) => a + v, 0);
      const pontes = k => `${k} ponte${k === 1 ? '' : 's'}`;
      const sum = x.n - room === add ? ` ${others.length ? `As outras direções aceitam no máximo ${others.length > 1 ? `${others.join(' + ')} = ` : ''}${pontes(room)} (cada ligação leva até 2, e menos se a vizinha já está quase cheia ou se uma ponte cruzaria outra)` : 'Ela não tem outra direção para ligar'}. Então a direção destacada precisa de pelo menos ${x.n} − ${room} = <b>${add}</b>.` : ` Mesmo usando o máximo que as outras direções ainda aceitam, a direção destacada precisa de pelo menos <b>${add}</b>.`;
      ctx.say(`<p>A ilha <b>${x.n}</b> destacada (linha ${((x.i / pz.w) | 0) + 1}, coluna ${x.i % pz.w + 1}) precisa de ${pontes(x.n)}${deg ? ` e já tem ${deg}` : ''}.${sum}</p>`,
        [{ label: 'Colocar', fn: () => { hist.push(cur.slice()); cur[j] = Math.max(cur[j], add); E[j].cross.forEach(f => { if (cur[f] && cur[f] > pz.sol[f]) cur[f] = 0; }); hl = null; hiIsl = -1; render(); ctx.say(''); ctx.save(); if (cur.every((v, q) => v === pz.sol[q])) ctx.solved(); } }]);
    }
    render();
    return {
      hint,
      undo() { if (hist.length) { cur = hist.pop(); hl = bad = null; hiIsl = -1; render(); ctx.save(); } },
      restart() { cur = E.map(() => 0); hist = []; sel = -1; hl = bad = null; hiIsl = -1; render(); },
      // cells that contradict the solution: the app watches it to offer help after a run of mistakes
      wrong: () => cur.filter((v, j) => v > pz.sol[j]).length,
      getState: () => cur, setState(s) { if (Array.isArray(s) && s.length === E.length) { cur = s; render(); } },
      destroy() { }
    };
  }
  const thumb = '<svg viewBox="0 0 90 90" aria-hidden="true"><g stroke="currentColor" stroke-width="3"><path d="M22 22h46M22 19v0"/><path d="M19 22v46M25 22v46"/><path d="M68 22v46"/></g><g fill="var(--paper)" stroke="currentColor" stroke-width="3"><circle cx="22" cy="22" r="11"/><circle cx="68" cy="22" r="11"/><circle cx="22" cy="68" r="11"/><circle cx="68" cy="68" r="11"/></g><g font-size="13" font-weight="800" text-anchor="middle" fill="currentColor"><text x="22" y="27">3</text><text x="68" y="27">2</text><text x="22" y="73">2</text><text x="68" y="73">1</text></g></svg>';
  // exercises (CDL.drill): on these lesson pages the player does the step instead of reading it
  for (const [id, p, t] of [
    ['regras', 0, { ask: 'Uma ilha <b>4</b> no canto tem só 2 vizinhas. Quantas pontes vão para cada uma?', opts: ['2 e 2', '1 e 3', '4 e 0', '1 e 1'], ans: 0,
      why: ['', 'Entre duas ilhas cabem no máximo 2 pontes: 3 não vale.', 'Uma ligação não aceita 4 pontes: o máximo é 2.', '1 + 1 = 2, mas a ilha pede 4.'],
      ok: 'Cada ligação aceita no máximo 2 pontes. Com 2 vizinhas, o máximo é 2 + 2 = 4, exatamente o número da ilha: as duas ligações levam 2 pontes.' }],
    ['limites', 0, { ask: 'Uma ilha <b>5</b> tem três vizinhas. Quantas pontes cada direção recebe, no mínimo?', opts: ['Pelo menos 1', 'Pode ficar com 0', 'Exatamente 2'], ans: 0,
      why: ['', 'Se uma direção ficasse com 0, as outras duas dariam no máximo 2 + 2 = 4, menos que 5.', 'Três direções com 2 pontes dariam 2 + 2 + 2 = 6, uma a mais que 5.'],
      ok: 'O máximo é 3 × 2 = 6. A ilha pede 5, só 1 a menos. Se uma direção ficasse sem ponte, sobrariam 2 + 2 = 4: não chega. Então cada direção tem pelo menos 1 ponte.' }]
  ]) LESSONS.find(L => L.id === id).pages[p].try = t;
  CDL.register({ id: 'pontes', name: 'Pontes', tagline: 'Ligue as ilhas sem cruzar pontes.', win: 'Você vence quando cada ilha tem o seu número de pontes, nenhuma ponte cruza outra e todas as ilhas estão ligadas.', accent: 'pn', thumb, tiers: TIERS, lessons: LESSONS, generate, play, _test: { generate, solve, edgesOf } });
})();
