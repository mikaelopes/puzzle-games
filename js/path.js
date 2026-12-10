// Ligar os pontos (connect the dots): a single path that visits the numbers in order and covers every cell
(() => {
  const { U } = CDL;
  const TIERS = [
    { name: 'Iniciante', desc: 'Grade 5×5 com muitos números.', w: 5, keep: .34, walls: 0, lesson: 'regras' },
    { name: 'Fácil', desc: 'Grade 6×6.', w: 6, keep: .2, walls: 0, lesson: 'becos' },
    { name: 'Médio', desc: 'Grade 7×7 com paredes.', w: 7, keep: .1, walls: .12, lesson: 'ilhas' },
    { name: 'Difícil', desc: 'Grade 8×8, poucos números.', w: 8, keep: 0, walls: .14, lesson: 'paredes' },
    { name: 'Mestre', desc: 'Grade 9×9, o mínimo de números.', w: 9, keep: 0, walls: .16, lesson: 'fim' }
  ];
  // neighbours, respecting walls (wall: Set of "a-b" with a<b)
  const wkey = (a, b) => a < b ? a + '-' + b : b + '-' + a;
  function adjOf(n, walls) {
    return U.range(n * n).map(i => {
      const r = (i / n) | 0, c = i % n, o = [];
      if (r) o.push(i - n); if (r < n - 1) o.push(i + n); if (c) o.push(i - 1); if (c < n - 1) o.push(i + 1);
      return o.filter(j => !walls.has(wkey(i, j)));
    });
  }
  // random Hamiltonian path via "backbite" moves
  function randomPath(n, r) {
    let p = []; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) p.push(y * n + (y % 2 ? n - 1 - x : x));
    const adj = adjOf(n, new Set());
    for (let it = 0; it < n * n * 60; it++) {
      if (r() < .5) p.reverse();
      const end = p[p.length - 1], nb = U.pick(r, adj[end]);
      const k = p.indexOf(nb); if (k === p.length - 2) continue;
      p = p.slice(0, k + 1).concat(p.slice(k + 1).reverse());
    }
    return p;
  }
  // counts solutions (up to limit)
  function solve(pz, limit = 2, nodeLimit = 150000) {
    const { n, nums } = pz, N = n * n, adj = adjOf(n, new Set(pz.walls));
    const K = Math.max(...nums), start = nums.indexOf(1), endC = nums.indexOf(K);
    const vis = new Uint8Array(N); let count = 0, nodes = 0, aborted = false, sol = null; const path = [start];
    function okAround(head, cells) {
      for (const u of cells) {
        if (vis[u]) continue; let av = 0;
        for (const v of adj[u]) if (!vis[v] || v === head) av++;
        if (u === endC ? av < 1 : av < 2) return false;
      }
      return true;
    }
    function connected(head, left) {
      const seen = new Uint8Array(N), st = [head]; seen[head] = 1; let c = 0;
      while (st.length) { const x = st.pop(); for (const v of adj[x]) if (!vis[v] && !seen[v]) { seen[v] = 1; c++; st.push(v); } }
      return c === left;
    }
    vis[start] = 1;
    (function rec(cell, depth, next) {
      if (++nodes > nodeLimit) { aborted = true; return true; }
      if (depth === N) { if (cell === endC) { count++; sol = path.slice(); } return count >= limit; }
      if (cell === endC) return false;
      for (const v of adj[cell]) {
        if (vis[v]) continue;
        if (nums[v] && nums[v] !== next) continue;
        vis[v] = 1; path.push(v);
        const nx = nums[v] ? next + 1 : next;
        if (okAround(v, adj[cell]) && okAround(v, adj[v]) && (depth % 4 || connected(v, N - depth - 1))) if (rec(v, depth + 1, nx)) return true;
        vis[v] = 0; path.pop();
      }
      return false;
    })(start, 1, 2);
    return { count, aborted, sol };
  }
  function generate(t, r) {
    const T = TIERS[t], n = T.w, N = n * n;
    for (let att = 0; att < 40; att++) {
      const path = randomPath(n, r);
      const pos = new Map(path.map((c, k) => [c, k]));
      const walls = [];
      if (T.walls) {
        const cand = [];
        for (let i = 0; i < N; i++) for (const j of [i + 1, i + n]) {
          if ((j === i + 1 && i % n === n - 1) || j >= N) continue;
          if (Math.abs(pos.get(i) - pos.get(j)) !== 1) cand.push(wkey(i, j));
        }
        walls.push(...U.shuffle(r, cand).slice(0, Math.round(N * T.walls)));
      }
      // starting numbers every 2 cells along the path
      const idx = new Set([0, N - 1]); for (let k = 2; k < N - 1; k += 2) idx.add(k);
      const build = set => { const ks = [...set].sort((a, b) => a - b); const nums = Array(N).fill(0); ks.forEach((k, m) => nums[path[k]] = m + 1); return { n, nums, walls, path }; };
      let cur = new Set(idx); if (solve(build(cur)).count !== 1) continue;
      const minKeep = Math.max(2, Math.round(N * T.keep));
      for (const k of U.shuffle(r, [...idx].filter(k => k && k !== N - 1))) {
        if (cur.size <= minKeep) break;
        cur.delete(k); const s = solve(build(cur));
        if (s.aborted || s.count !== 1) cur.add(k);
      }
      return build(cur);
    }
    throw new Error('falhou');
  }

  // ---------- Drawing ----------
  function boardHTML(pz, path, opt = {}) {
    const { n, nums } = pz, ws = new Set(pz.walls); let h = `<div class="zp-board" style="--n:${n}">`;
    const inP = new Set(path), hl = new Set(opt.hl || []);
    for (let i = 0; i < n * n; i++) {
      const cls = ['zc']; if (hl.has(i)) cls.push('hl');
      h += `<div class="${cls.join(' ')}" data-i="${i}">${nums[i] ? `<b${inP.has(i) ? ' class="on"' : ''}>${nums[i]}</b>` : ''}</div>`;
    }
    const pt = i => `${(i % n + .5) / n * 100} ${(((i / n) | 0) + .5) / n * 100}`;
    // walls are drawn on top of the grid, in the same coordinates as the path, so they line up exactly
    const wl = [];
    for (let i = 0; i < n * n; i++) {
      const x = i % n, y = (i / n) | 0, q = 100 / n;
      if (x < n - 1 && ws.has(wkey(i, i + 1))) wl.push(`<line x1="${(x + 1) * q}" y1="${y * q}" x2="${(x + 1) * q}" y2="${(y + 1) * q}"/>`);
      if (y < n - 1 && ws.has(wkey(i, i + n))) wl.push(`<line x1="${x * q}" y1="${(y + 1) * q}" x2="${(x + 1) * q}" y2="${(y + 1) * q}"/>`);
    }
    if (wl.length) h += `<svg viewBox="0 0 100 100" preserveAspectRatio="none" class="zp-walls" aria-hidden="true">${wl.join('')}</svg>`;
    if (path.length > 1) h += `<svg viewBox="0 0 100 100" preserveAspectRatio="none" class="zp-line"><polyline points="${path.map(pt).join(' ')}" style="stroke-width:${30 / n}"/></svg>`;
    if (opt.ghost && opt.ghost.length > 1) h += `<svg viewBox="0 0 100 100" preserveAspectRatio="none" class="zp-line ghost"><polyline class="band" points="${opt.ghost.map(pt).join(' ')}" style="stroke-width:${40 / n}"/><polyline class="dots" points="${opt.ghost.map(pt).join(' ')}"/></svg>`;
    return h + '</div>';
  }
  const EX = (() => { // fixed 4×4 example for the lessons
    const path = [0, 1, 2, 3, 7, 6, 5, 4, 8, 12, 13, 9, 10, 14, 15, 11]; const nums = Array(16).fill(0);
    nums[0] = 1; nums[3] = 2; nums[12] = 3; nums[11] = 4; return { n: 4, nums, walls: [], path };
  })();
  const LESSONS = [
    { id: 'regras', title: 'As regras', tier: 0, pages: [
      { html: '<p>Desenhe <b>um único caminho</b> que começa no 1, passa pelos números em ordem (1, 2, 3…) e termina no maior número.</p><p>O caminho anda só na horizontal e na vertical e precisa passar por <b>todas as casas</b>, uma vez cada. Nos níveis com paredes (traços grossos), não dá para atravessá-las.</p><p><b>Como jogar aqui:</b> arraste a partir do 1 (ou da ponta do seu caminho). Volte o dedo por cima do caminho para apagar o trecho. Tocar numa casa do caminho corta tudo depois dela.</p>', render: el => { el.innerHTML = `<div class="ex">${boardHTML(EX, EX.path)}<p class="ex-t">Um caminho completo: 1 → 2 → 3 → 4, cobrindo as 16 casas.</p></div>`; } }
    ] },
    { id: 'becos', title: 'Cantos e becos', tier: 1, pages: [
      { html: '<p>Uma casa que não é o começo nem o fim precisa de <b>duas</b> ligações: uma de entrada e uma de saída.</p><p>Um canto tem só duas vizinhas, então o caminho é obrigado a passar por <b>ambas</b>. O mesmo vale para qualquer casa encurralada por paredes ou por trechos já desenhados.</p><p>Por isso, cuidado ao passar ao lado de um canto ainda vazio: se você usar uma das duas vizinhas dele sem entrar nele, ele fica sem saída.</p>' }
    ] },
    { id: 'ilhas', title: 'Não deixe ilhas', tier: 2, pages: [
      { html: '<p>Se o seu caminho divide as casas vazias em dois grupos separados, você nunca vai conseguir visitar os dois. Antes de cada trecho longo, olhe se as casas livres continuam ligadas entre si.</p><p>Bordas são perigosas: correr ao longo da borda deixando uma faixa de uma casa entre você e a parede costuma criar uma ilha.</p><p>Regra prática: quando estiver encostado numa borda, cubra a borda inteira em vez de deixar casas soltas para depois.</p>' }
    ] },
    { id: 'paredes', title: 'Usando as paredes', tier: 3, pages: [
      { html: '<p>Paredes reduzem as saídas de cada casa. Uma casa com paredes em dois lados vira um "canto": o caminho tem que usar as duas saídas que sobraram.</p><p>Procure corredores: uma fileira de casas entre paredes só pode ser percorrida em linha reta, de ponta a ponta.</p>' }
    ] },
    { id: 'fim', title: 'Pense pelo fim', tier: 4, pages: [
      { html: '<p>O último número é o fim do caminho, então ele precisa ser a <b>única</b> casa com só uma ligação. Isso ajuda muito: qualquer outra casa que esteja ficando com uma única saída é um erro.</p><p>Trabalhe também de trás para frente: entre o penúltimo e o último número, quantas casas sobram? O trecho entre dois números precisa caber exatamente nas casas que só ele consegue alcançar.</p><p>Quando travar, use a dica: ela revela o trecho até o próximo número.</p>' }
    ] }
  ];

  function play(el, pz, ctx) {
    const { n, nums } = pz, N = n * n, adj = adjOf(n, new Set(pz.walls)), K = Math.max(...nums);
    let path = [nums.indexOf(1)], hist = [], drag = false, ghost = null, hl = null;
    el.board.innerHTML = '<div class="zp-wrap"></div>';
    el.side.innerHTML = '<p class="muted small">Arraste a partir do 1. Volte por cima do caminho para apagar. Toque numa casa do caminho para cortar dali em diante.</p><p class="zp-live" aria-live="polite"></p>';
    const wrap = el.board.firstChild, live = el.side.querySelector('.zp-live');
    const nextNum = () => { let m = 1; for (const c of path) if (nums[c]) m = nums[c]; return m + 1; };
    function render() { wrap.innerHTML = boardHTML(pz, path, { ghost, hl }); live.textContent = `${path.length} de ${N} casas · próximo número: ${nextNum() <= K ? nextNum() : '—'}`; }
    const cellAt = e => { const b = wrap.firstChild.getBoundingClientRect(); const c = Math.floor((e.clientX - b.left) / b.width * n), r = Math.floor((e.clientY - b.top) / b.height * n); return r >= 0 && r < n && c >= 0 && c < n ? r * n + c : -1; };
    function step(i) {
      if (i < 0) return;
      const head = path[path.length - 1];
      if (i === head) return;
      const k = path.indexOf(i);
      if (k >= 0) { if (k === path.length - 2) path.pop(); return; }
      if (!adj[head].includes(i)) return;
      if (nums[i] && nums[i] !== nextNum()) return;
      if (nums[head] === K) return;
      path.push(i);
    }
    wrap.addEventListener('pointerdown', e => {
      const i = cellAt(e); if (i < 0) return; e.preventDefault();
      ghost = null; hl = null; hist.push(path.slice());
      const k = path.indexOf(i);
      if (k >= 0 && k < path.length - 1) { path = path.slice(0, k + 1); }
      else if (k < 0) step(i);
      drag = true; wrap.setPointerCapture(e.pointerId); render();
    });
    wrap.addEventListener('pointermove', e => {
      if (!drag) return; const i = cellAt(e); const before = path.length;
      // a fast swipe can skip cells: step one cell at a time toward the finger
      if (i < 0 || i === path[path.length - 1]) return;
      const h = path[path.length - 1], hr = (h / n) | 0, hc = h % n, ir = (i / n) | 0, ic = i % n;
      if (hr === ir || hc === ic) { const d = hr === ir ? Math.sign(ic - hc) : Math.sign(ir - hr) * n; for (let x = h + d, g = 0; g < n; x += d, g++) { const len = path.length; step(x); if (x === i || path.length === len) break; } }
      else step(i);
      if (path.length !== before) render();
    });
    const end = () => { if (!drag) return; drag = false; if (hist.length && hist[hist.length - 1].join() === path.join()) hist.pop(); ctx.save(); render(); check(); };
    wrap.addEventListener('pointerup', end); wrap.addEventListener('pointercancel', end);
    function check() { if (path.length === N && nums[path[N - 1]] === K) ctx.solved(); }
    function hint() {
      ctx.assist(); const sol = pz.path;
      let k = 0; while (k < path.length && path[k] === sol[k]) k++;
      if (k < path.length) { hl = [path[k]]; render(); return ctx.say('A partir da casa destacada, seu caminho sai da rota certa.', [{ label: 'Cortar ali', fn: () => { hist.push(path.slice()); path = path.slice(0, k); hl = null; render(); ctx.say(''); ctx.save(); } }]); }
      let e = k; while (e < N && !nums[sol[e]]) e++;
      const seg = sol.slice(Math.max(0, k - 1), e + 1); ghost = seg; render();
      ctx.say(`<p>O trecho tracejado leva até o <b>${nums[sol[e]]}</b>. Repare em quais casas ficariam sem saída se o caminho fosse por outro lado.</p>`, [{ label: 'Desenhar o trecho', fn: () => { hist.push(path.slice()); path = sol.slice(0, e + 1); ghost = null; render(); ctx.say(''); ctx.save(); check(); } }]);
    }
    render();
    return {
      hint, undo() { if (hist.length) { path = hist.pop(); ghost = null; hl = null; render(); ctx.save(); } },
      restart() { path = [nums.indexOf(1)]; hist = []; ghost = null; hl = null; render(); },
      // cells that contradict the solution: the app watches it to offer help after a run of mistakes
      // 1 while the path has left the solution: one wrong turn is one mistake, however far it is drawn
      wrong: () => (() => { let k = 0; while (k < path.length && path[k] === pz.path[k]) k++; return path.length > k ? 1 : 0; })(),
      getState: () => path, setState(s) { if (Array.isArray(s) && s[0] === nums.indexOf(1)) { path = s; render(); } }, destroy() { }
    };
  }

  const thumb = '<svg viewBox="0 0 90 90" aria-hidden="true"><rect x="3" y="3" width="84" height="84" rx="6" fill="none" stroke="currentColor" stroke-width="3"/><polyline points="17,17 45,17 73,17 73,45 45,45 17,45 17,73 45,73 73,73" fill="none" stroke="currentColor" stroke-width="9" stroke-linecap="round" stroke-linejoin="round" opacity=".35"/><g fill="currentColor"><circle cx="17" cy="17" r="10"/><circle cx="17" cy="45" r="10"/><circle cx="73" cy="73" r="10"/></g><g font-size="12" font-weight="800" text-anchor="middle" fill="var(--paper)"><text x="17" y="21">1</text><text x="17" y="49">2</text><text x="73" y="77">3</text></g></svg>';
  // exercises (CDL.drill): on these lesson pages the player does the step instead of reading it
  for (const [id, p, t] of [
    ['regras', 0, { ask: 'Toque nas casas, uma de cada vez, para levar o caminho do 1 até o 3, passando pelo 2 e por todas as casas.', cols: 3, cells: ['1', '', '2', '', '', '', '', '', '3'], walk: { sol: [0, 1, 2, 5, 4, 3, 6, 7, 8] },
      ok: 'O caminho passou pelos números em ordem e por todas as 9 casas, uma vez cada.' }],
    ['becos', 0, { ask: 'O caminho passa pelo canto destacado (ele não é o começo nem o fim). Toque nas casas por onde o caminho entra e sai dele.', cols: 3, cells: ['', '', '', '', '', '', '', '', ''], hl: [0], pick: [1, 3], mark: '•',
      no: i => i === 0 ? 'Esse é o próprio canto.' : 'Esta casa não encosta no canto pelo lado.',
      ok: 'Uma casa no meio do caminho precisa de entrada e saída. O canto tem só 2 vizinhas, então o caminho usa as duas.' }]
  ]) LESSONS.find(L => L.id === id).pages[p].try = t;
  CDL.register({ id: 'caminho', name: 'Ligar os pontos', tagline: 'Um caminho só, pelos números em ordem, cobrindo tudo.', win: 'Você vence quando um único caminho liga os números em ordem e passa por todas as casas.', accent: 'zp', thumb, tiers: TIERS, lessons: LESSONS, generate, play, _test: { generate, solve } });
})();
