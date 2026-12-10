// Shikaku: split the grid into rectangles, each holding one number equal to its area
(() => {
  const { U } = CDL;
  const TIERS = [
    { name: 'Iniciante', desc: 'Grade 5×5. Aprenda a ler os números.', w: 5, h: 5, max: 6, lesson: 'regras' },
    { name: 'Fácil', desc: 'Grade 7×7.', w: 7, h: 7, max: 8, lesson: 'unico' },
    { name: 'Médio', desc: 'Grade 9×9.', w: 9, h: 9, max: 12, lesson: 'alcance' },
    { name: 'Difícil', desc: 'Grade 12×12.', w: 12, h: 12, max: 16, lesson: 'sobrepor' },
    { name: 'Mestre', desc: 'Grade 15×15, números grandes.', w: 15, h: 15, max: 20, lesson: 'bloqueio' }
  ];
  const inR = (R, r, c) => r >= R.r && r < R.r + R.h && c >= R.c && c < R.c + R.w;
  const overlap = (A, B) => A.r < B.r + B.h && B.r < A.r + A.h && A.c < B.c + B.w && B.c < A.c + A.w;
  const same = (A, B) => A.r === B.r && A.c === B.c && A.h === B.h && A.w === B.w;
  const cellsOf = (R, w) => { const a = []; for (let r = R.r; r < R.r + R.h; r++) for (let c = R.c; c < R.c + R.w; c++) a.push(r * w + c); return a; };
  const dim = R => `${R.h}×${R.w}`;
  const shapes = N => U.range(N).map(d => d + 1).filter(d => N % d === 0).map(d => `${d}×${N / d}`); // every rectangle of area N

  function partition(w, h, max, r) {
    const own = new Int16Array(w * h).fill(-1), rects = [];
    for (let idx = 0; idx < w * h; idx++) {
      if (own[idx] >= 0) continue;
      const r0 = (idx / w) | 0, c0 = idx % w; const opts = [];
      for (let hh = 1; r0 + hh <= h; hh++) {
        for (let ww = 1; c0 + ww <= w && hh * ww <= max; ww++) {
          let ok = true; for (let rr = r0; rr < r0 + hh && ok; rr++) if (own[rr * w + c0 + ww - 1] >= 0) ok = false;
          if (!ok) break;
          let okRow = true; for (let cc = c0; cc < c0 + ww; cc++) if (own[(r0 + hh - 1) * w + cc] >= 0) okRow = false;
          if (!okRow) break;
          opts.push({ r: r0, c: c0, h: hh, w: ww });
        }
      }
      const R = U.weighted(r, opts, o => { const a = o.h * o.w; return a === 1 ? 0.03 : a === 2 ? 0.5 : (Math.max(o.h, o.w) / Math.min(o.h, o.w) > 4 ? 0.3 : 1); });
      for (const i of cellsOf(R, w)) own[i] = rects.length;
      rects.push(R);
    }
    return rects;
  }

  // ---------- Logic engine ----------
  function candidates(pz, k, clueAt) {
    const { w, h } = pz, cl = pz.clues[k], out = [];
    for (let hh = 1; hh <= cl.n; hh++) {
      if (cl.n % hh) continue; const ww = cl.n / hh;
      for (let r0 = cl.r - hh + 1; r0 <= cl.r; r0++) for (let c0 = cl.c - ww + 1; c0 <= cl.c; c0++) {
        if (r0 < 0 || c0 < 0 || r0 + hh > h || c0 + ww > w) continue;
        const R = { r: r0, c: c0, h: hh, w: ww }; let ok = true;
        for (const i of cellsOf(R, w)) if (clueAt[i] >= 0 && clueAt[i] !== k) { ok = false; break; }
        if (ok) out.push(R);
      }
    }
    return out;
  }
  function makeState(pz, placed) {
    const clueAt = new Int16Array(pz.w * pz.h).fill(-1);
    pz.clues.forEach((cl, k) => clueAt[cl.r * pz.w + cl.c] = k);
    const st = { clueAt, placed: pz.clues.map(() => null), cand: pz.clues.map((_, k) => candidates(pz, k, clueAt)), own: new Int16Array(pz.w * pz.h).fill(-1) };
    if (placed) placed.forEach((R, k) => { if (R) place(pz, st, k, R); });
    return st;
  }
  function place(pz, st, k, R) {
    st.placed[k] = R; st.cand[k] = [R];
    for (const i of cellsOf(R, pz.w)) st.own[i] = k;
    st.cand.forEach((L, j) => { if (j !== k && !st.placed[j]) st.cand[j] = L.filter(Q => !overlap(Q, R)); });
  }
  // Deductions. Each returns a step or null. Kinds: only, reach, overlap, block, dead
  function fOnly(pz, st) {
    for (let k = 0; k < pz.clues.length; k++) if (!st.placed[k]) {
      if (st.cand[k].length === 0) return { type: 'dead', k };
      if (st.cand[k].length === 1) return { type: 'only', k, R: st.cand[k][0] };
    }
  }
  function fReach(pz, st) {
    const K = pz.clues.length, { w, h } = pz;
    for (let i = 0; i < w * h; i++) if (st.own[i] < 0) {
      const r = (i / w) | 0, c = i % w; let who = -1, n = 0;
      for (let k = 0; k < K && n < 2; k++) if (!st.placed[k] && st.cand[k].some(R => inR(R, r, c))) { who = k; n++; }
      if (n === 0) return { type: 'dead', cell: i };
      if (n === 1) {
        const keep = st.cand[who].filter(R => inR(R, r, c));
        if (keep.length < st.cand[who].length) return { type: 'reach', k: who, cell: i, keep };
      }
    }
  }
  function fOverlap(pz, st) {
    const K = pz.clues.length, w = pz.w;
    for (let k = 0; k < K; k++) if (!st.placed[k] && st.cand[k].length) {
      const L = st.cand[k]; let I = cellsOf(L[0], w);
      for (const R of L.slice(1)) { const s = new Set(cellsOf(R, w)); I = I.filter(x => s.has(x)); }
      const fixed = I.filter(x => st.clueAt[x] !== k);
      if (!fixed.length) continue;
      const cut = [];
      for (let j = 0; j < K; j++) if (j !== k && !st.placed[j]) {
        const keep = st.cand[j].filter(R => !fixed.some(x => inR(R, (x / w) | 0, x % w)));
        if (keep.length < st.cand[j].length) cut.push([j, keep]);
      }
      if (cut.length) return { type: 'overlap', k, cells: fixed, cut };
    }
  }
  function fBlock(pz, st) {
    const K = pz.clues.length;
    for (let k = 0; k < K; k++) if (!st.placed[k] && st.cand[k].length > 1) {
      for (const R of st.cand[k]) {
        for (let j = 0; j < K; j++) if (j !== k && !st.placed[j] && st.cand[j].every(Q => overlap(Q, R))) {
          return { type: 'block', k, R, j, keep: st.cand[k].filter(Q => Q !== R) };
        }
      }
    }
  }
  const FIND = { only: fOnly, reach: fReach, overlap: fOverlap, block: fBlock };
  function step(pz, st) {
    for (const f of [fOnly, fReach, fOverlap, fBlock]) { const s = f(pz, st); if (s) return s; }
    return null;
  }
  function applyStep(pz, st, s) {
    if (s.type === 'only') place(pz, st, s.k, s.R);
    else if (s.type === 'reach' || s.type === 'block') st.cand[s.k] = s.keep;
    else if (s.type === 'overlap') for (const [j, keep] of s.cut) st.cand[j] = keep;
  }
  function solveLogic(pz) {
    const st = makeState(pz); let s, n = 0, kinds = new Set();
    while ((s = step(pz, st)) && s.type !== 'dead' && n++ < 5000) { applyStep(pz, st, s); kinds.add(s.type); }
    return { solved: st.placed.every(Boolean), st, kinds };
  }

  function generate(t, r) {
    const T = TIERS[t];
    for (let att = 0; att < 200; att++) {
      const rects = partition(T.w, T.h, T.max, r);
      if (rects.filter(R => R.h * R.w === 1).length > Math.max(1, (T.w * T.h) / 40)) continue;
      for (let tries = 0; tries < 6; tries++) {
        const clues = rects.map(R => ({ r: R.r + U.int(r, R.h), c: R.c + U.int(r, R.w), n: R.h * R.w }));
        const pz = { w: T.w, h: T.h, clues };
        const res = solveLogic(pz);
        if (res.solved && (t < 3 || res.kinds.has('overlap') || res.kinds.has('block') || att > 60)) { pz.sol = res.st.placed; return pz; }
      }
    }
    throw new Error('falhou');
  }

  // ---------- Drawing ----------
  const PAL = 12;
  function boardHTML(pz, rects, opt = {}) {
    const { w, h } = pz; let s = `<div class="sk-board" style="--w:${w};--h:${h}"><div class="sk-cells">`;
    const clueAt = {}; pz.clues.forEach((cl, k) => clueAt[cl.r * w + cl.c] = k);
    for (let i = 0; i < w * h; i++) {
      const k = clueAt[i]; const hl = opt.cells && opt.cells.includes(i) ? ' hl' : '';
      s += `<div class="sk-c${hl}">${k != null ? `<b class="${opt.clue === k ? 'focus' : ''}">${pz.clues[k].n}</b>` : ''}</div>`;
    }
    s += '</div>';
    for (const R of rects) {
      const pos = `left:${R.c / w * 100}%;top:${R.r / h * 100}%;width:${R.w / w * 100}%;height:${R.h / h * 100}%`;
      s += `<div class="sk-r ${R.cls || ''}" style="${pos}"></div>`;
    }
    return s + '</div>';
  }
  function validRect(pz, R) {
    const ks = pz.clues.filter(cl => inR(R, cl.r, cl.c));
    return ks.length === 1 && ks[0].n === R.h * R.w;
  }
  function colorRects(pz, rects) {
    return rects.map(R => ({ ...R, cls: validRect(pz, R) ? `ok p${(R.r * 7 + R.c * 3) % PAL}` : 'bad' }));
  }

  // ---------- Lesson examples ----------
  function lessonExample(kind) {
    return el => {
      let seed = U.hashStr('sk' + kind);
      const draw = () => {
        const r = U.rng(seed++); let found = null;
        for (let a = 0; a < 30 && !found; a++) {
          const pz = generate(kind === 'only' || kind === 'reach' ? 1 : 2 + (a % 2), r); const st = makeState(pz); let s, n = 0;
          while ((s = step(pz, st)) && s.type !== 'dead' && n++ < 2000) {
            const x = FIND[kind](pz, st);
            if (x && x.type === kind && (kind !== 'only' || n > 2)) { found = { pz, st, s: x }; break; }
            applyStep(pz, st, s);
          }
        }
        if (!found) { el.innerHTML = '<p class="muted">Sem exemplo agora.</p>'; return; }
        const { pz, st, s } = found; const w = pz.w;
        const rects = st.placed.filter(Boolean).map(R => ({ ...R, cls: 'ok dim' }));
        let cells = [], extra = [], txt = '';
        if (kind === 'only') { extra.push({ ...s.R, cls: 'ghost' }); txt = explain(pz, s); }
        if (kind === 'reach') { cells = [s.cell]; txt = explain(pz, s); }
        if (kind === 'overlap') { cells = s.cells; txt = explain(pz, s); }
        if (kind === 'block') { extra.push({ ...s.R, cls: 'ghost bad' }); txt = explain(pz, s); }
        el.innerHTML = `<div class="ex">${boardHTML(pz, [...rects, ...extra], { cells, clue: s.k })}<p class="ex-t">${txt}</p><button type="button" class="btn ghost">Outro exemplo</button></div>`;
        el.querySelector('button').onclick = draw;
      };
      draw();
    };
  }
  function explain(pz, s) {
    const n = k => pz.clues[k].n, w = pz.w;
    const pos = i => `linha ${((i / w) | 0) + 1}, coluna ${i % w + 1}`;
    if (s.type === 'only') { const N = n(s.k), fs = shapes(N); return `Área ${N}: os formatos possíveis são ${fs.join(', ')}. Testando cada um em todas as posições que contêm o <b>${N}</b> destacado, só ${dim(s.R)} cabe: os outros batem na borda, em outro número ou em retângulos já fechados.`; }
    if (s.type === 'reach') return `A casa da ${pos(s.cell)} só pode ser alcançada pelo <b>${n(s.k)}</b> destacado. Então o retângulo dele obrigatoriamente cobre essa casa.`;
    if (s.type === 'overlap') return `Todos os formatos possíveis do <b>${n(s.k)}</b> cobrem as casas destacadas. Elas já são dele, então nenhum outro número pode usá-las.`;
    if (s.type === 'block') return `Se o <b>${n(s.k)}</b> usasse o retângulo tracejado, o <b>${n(s.j)}</b> ficaria sem nenhum espaço. Então esse formato está descartado.`;
    return '';
  }
  const LESSONS = [
    { id: 'regras', title: 'As regras', tier: 0, pages: [
      { html: '<p>Divida a grade inteira em retângulos (quadrados também valem).</p><p>Cada retângulo contém <b>exatamente um número</b>, e esse número é a <b>área</b> dele: um 6 pode ser 1×6, 2×3, 3×2 ou 6×1.</p><p>Nenhuma casa fica de fora e nenhum retângulo se sobrepõe a outro.</p>' },
      { html: '<p><b>Como jogar aqui:</b> arraste de uma casa até outra para desenhar um retângulo. Se ele estiver certo (um número, área igual) fica colorido; se não, fica hachurado em vermelho.</p><p>Toque num retângulo para apagá-lo. Desenhar por cima substitui o que estava ali.</p>' }
    ] },
    { id: 'unico', title: 'Encaixe único', tier: 1, pages: [
      { html: '<p>Para cada número, pense em todos os formatos possíveis (divisores da área) e em todas as posições que contêm o número.</p><p>Comece pelos lugares apertados: cantos, bordas e números grandes cercados de outros números. Muitas vezes só sobra <b>um</b> encaixe.</p><p>Números primos (2, 3, 5, 7…) só formam faixas retas, então têm poucas opções.</p>' },
      { html: '<p><b>Exemplo real:</b> o contorno tracejado é o único encaixe.</p>', render: lessonExample('only') }
    ] },
    { id: 'alcance', title: 'Casa sem dono', tier: 2, pages: [
      { html: '<p>Olhe para uma <b>casa vazia</b> e pergunte: quais números conseguem chegar até ela?</p><p>Se só um número alcança essa casa, ela é obrigatoriamente dele. Isso elimina todos os formatos desse número que não passam por ali.</p><p>Casas encurraladas entre retângulos já fechados são as melhores candidatas.</p>' },
      { html: '<p><b>Exemplo real:</b> a casa amarela só pode ser do número destacado.</p>', render: lessonExample('reach') }
    ] },
    { id: 'sobrepor', title: 'Parte comum', tier: 3, pages: [
      { html: '<p>Às vezes um número ainda tem várias opções, mas todas elas cobrem certas casas em comum.</p><p>Essas casas já são dele, mesmo sem saber o formato final. Marque-as mentalmente: nenhum vizinho pode usá-las, e isso costuma destravar os vizinhos.</p>' },
      { html: '<p><b>Exemplo real:</b> as casas amarelas pertencem ao número destacado em qualquer caso.</p>', render: lessonExample('overlap') }
    ] },
    { id: 'bloqueio', title: 'Não sufoque o vizinho', tier: 4, pages: [
      { html: '<p>Antes de aceitar um formato, veja o que ele faz com os vizinhos. Se ele tira todo o espaço de outro número, está errado.</p><p>É um "e se?" curto: teste o formato, confira se todos os números próximos ainda cabem. Em grades grandes é a técnica que resolve os trechos travados.</p>' },
      { html: '<p><b>Exemplo real:</b> o formato tracejado sufocaria outro número.</p>', render: lessonExample('block') },
      { html: '<p><b>Ordem de trabalho para grades grandes:</b></p><p>1. Feche todos os encaixes únicos e os 1 e 2 óbvios.<br>2. Procure casas que só um número alcança, perto do que já está fechado.<br>3. Marque as partes comuns dos números grandes.<br>4. Só então teste formatos com o "e se?".</p>' }
    ] }
  ];

  // ---------- Game ----------
  function play(el, pz, ctx) {
    const { w, h } = pz; let rects = [], hist = [], drag = null, hintFx = null;
    el.board.innerHTML = '<div class="sk-wrap"></div>';
    el.side.innerHTML = '<p class="muted small">Arraste para desenhar um retângulo. Toque num retângulo para apagar.</p><p class="sk-live" aria-live="polite"></p>';
    const wrap = el.board.firstChild, live = el.side.querySelector('.sk-live');
    const status = () => { const done = rects.filter(R => validRect(pz, R)).length; live.textContent = `${done} de ${pz.clues.length} retângulos corretos`; };
    function render() {
      let show = colorRects(pz, rects);
      if (drag) show.push({ ...norm(drag), cls: 'draft' + (validRect(pz, norm(drag)) ? ' ok' : '') });
      if (hintFx && hintFx.R) show.push({ ...hintFx.R, cls: 'ghost' });
      wrap.innerHTML = boardHTML(pz, show, { cells: hintFx ? hintFx.cells : null, clue: hintFx ? hintFx.k : null });
      if (drag) { const R = norm(drag); const tag = document.createElement('div'); tag.className = 'sk-tag'; tag.textContent = `${R.h}×${R.w} = ${R.h * R.w}`; tag.style.cssText = `left:${(R.c + R.w) / w * 100}%;top:${R.r / h * 100}%`; wrap.firstChild.appendChild(tag); }
      status();
    }
    const norm = d => ({ r: Math.min(d.r0, d.r1), c: Math.min(d.c0, d.c1), h: Math.abs(d.r1 - d.r0) + 1, w: Math.abs(d.c1 - d.c0) + 1 });
    const cellAt = e => {
      const b = wrap.firstChild.getBoundingClientRect();
      return { r: Math.max(0, Math.min(h - 1, Math.floor((e.clientY - b.top) / b.height * h))), c: Math.max(0, Math.min(w - 1, Math.floor((e.clientX - b.left) / b.width * w))) };
    };
    wrap.addEventListener('pointerdown', e => {
      if (e.button > 0) return; const p = cellAt(e); drag = { r0: p.r, c0: p.c, r1: p.r, c1: p.c };
      wrap.setPointerCapture(e.pointerId); hintFx = null; render(); e.preventDefault();
    });
    wrap.addEventListener('pointermove', e => { if (!drag) return; const p = cellAt(e); if (p.r !== drag.r1 || p.c !== drag.c1) { drag.r1 = p.r; drag.c1 = p.c; render(); } });
    const end = () => {
      if (!drag) return; const R = norm(drag); drag = null;
      hist.push(rects.slice());
      if (R.h * R.w === 1) {
        const hit = rects.find(Q => inR(Q, R.r, R.c));
        if (hit) rects = rects.filter(Q => Q !== hit);
        else if (pz.clues.some(cl => cl.r === R.r && cl.c === R.c && cl.n === 1)) rects.push(R);
        else hist.pop();
      } else { rects = rects.filter(Q => !overlap(Q, R)); rects.push(R); }
      render(); ctx.save(); checkWin();
    };
    wrap.addEventListener('pointerup', end); wrap.addEventListener('pointercancel', () => { drag = null; render(); });
    function checkWin() {
      const area = rects.reduce((a, R) => a + R.h * R.w, 0);
      if (area === w * h && rects.every(R => validRect(pz, R))) ctx.solved();
    }
    function hint() {
      ctx.assist();
      const wrong = rects.find(R => !pz.sol.some(S => same(S, R)));
      if (wrong) { hintFx = { R: wrong, cells: cellsOf(wrong, w) }; render(); return ctx.say('O retângulo destacado não faz parte da solução.', [{ label: 'Remover', fn: () => { hist.push(rects.slice()); rects = rects.filter(Q => Q !== wrong); hintFx = null; render(); ctx.say(''); } }]); }
      const placed = pz.clues.map(cl => rects.find(R => inR(R, cl.r, cl.c)) || null);
      const st = makeState(pz, placed); let s, n = 0, lastWhy = null;
      while ((s = step(pz, st)) && s.type !== 'dead' && s.type !== 'only' && n++ < 3000) { lastWhy = s; applyStep(pz, st, s); }
      if (!s || s.type !== 'only') return ctx.say('Não encontrei um passo lógico daqui.');
      hintFx = { k: s.k, cells: lastWhy && lastWhy.cells ? lastWhy.cells : lastWhy && lastWhy.cell != null ? [lastWhy.cell] : null };
      render();
      const pre = lastWhy ? `<p>Primeiro: ${explain(pz, lastWhy)}</p>` : '';
      const N = pz.clues[s.k].n;
      ctx.say(`${pre}<p>Agora o <b>${N}</b> destacado tem só um jeito de caber. ${N === 1 ? 'Área 1: é a própria casa.' : `Área ${N}: os formatos são ${shapes(N).join(', ')}. Teste cada um em volta do número: só um não bate na borda, em outro número ou num retângulo fechado. Qual é?`}</p>`, [{ label: 'Mostrar', fn: () => { hist.push(rects.slice()); rects = rects.filter(Q => !overlap(Q, s.R)); rects.push(s.R); hintFx = null; render(); ctx.say(explain(pz, s)); ctx.save(); checkWin(); } }]);
    }
    render();
    return {
      hint, undo() { if (hist.length) { rects = hist.pop(); hintFx = null; render(); ctx.save(); } },
      restart() { rects = []; hist = []; hintFx = null; render(); },
      // cells that contradict the solution: the app watches it to offer help after a run of mistakes
      wrong: () => rects.filter(R => !pz.sol.some(S => same(S, R))).length,
      getState: () => rects, setState(s) { if (Array.isArray(s)) { rects = s; render(); } }, destroy() { }
    };
  }

  const thumb = '<svg viewBox="0 0 90 90" aria-hidden="true"><g stroke="currentColor" stroke-width="3" fill="none"><rect x="2" y="2" width="36" height="36" rx="3" fill="var(--hl)" fill-opacity=".55"/><rect x="42" y="2" width="46" height="18" rx="3"/><rect x="42" y="24" width="46" height="14" rx="3" fill="currentColor" fill-opacity=".12"/><rect x="2" y="42" width="18" height="46" rx="3" fill="currentColor" fill-opacity=".12"/><rect x="24" y="42" width="64" height="46" rx="3"/></g><g font-size="11" font-weight="800" text-anchor="middle" fill="currentColor"><text x="20" y="24">4</text><text x="65" y="15">4</text><text x="11" y="68">3</text><text x="56" y="69">8</text></g></svg>';

  // exercises (CDL.drill): on these lesson pages the player does the step instead of reading it
  for (const [id, p, t] of [
    ['regras', 0, { ask: 'O 3 de cima precisa de um retângulo de área 3 com ele dentro. Toque nas casas desse retângulo.', cols: 3, cells: ['3', '', '', '', '', '3'], pick: [0, 1, 2], mark: '■',
      no: 'Área 3 com só 2 linhas de altura: o retângulo não cabe em pé (seriam 3 casas para baixo). Ele fica deitado, na linha de cima.',
      ok: 'Área 3 = 1 × 3. A grade tem só 2 linhas, então ele é a linha de cima inteira, e o outro 3 fica com a de baixo.' }]
  ]) LESSONS.find(L => L.id === id).pages[p].try = t;
  CDL.register({
    id: 'shikaku', name: 'Shikaku', tagline: 'Retângulos com a área de cada número.', win: 'Você vence quando a grade inteira está dividida em retângulos, cada um com um só número, igual à sua área.', accent: 'sk', thumb,
    tiers: TIERS, lessons: LESSONS, generate, play, _test: { solveLogic, generate }
  });
})();
