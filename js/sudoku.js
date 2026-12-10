// Sudoku: generator graded by technique, explained hints and lessons with real examples
(() => {
  const { U } = CDL;
  const ROW = i => (i / 9) | 0, COL = i => i % 9, BOX = i => ((ROW(i) / 3) | 0) * 3 + ((COL(i) / 3) | 0);
  const UNITS = [];
  for (let r = 0; r < 9; r++) UNITS.push(U.range(9).map(c => r * 9 + c));
  for (let c = 0; c < 9; c++) UNITS.push(U.range(9).map(r => r * 9 + c));
  for (let b = 0; b < 9; b++) UNITS.push(U.range(9).map(k => ((b / 3 | 0) * 3 + (k / 3 | 0)) * 9 + (b % 3) * 3 + k % 3));
  const PEERS = U.range(81).map(i => {
    const s = new Set([...UNITS[ROW(i)], ...UNITS[9 + COL(i)], ...UNITS[18 + BOX(i)]]); s.delete(i); return [...s];
  });
  const isPeer = (a, b) => a !== b && (ROW(a) === ROW(b) || COL(a) === COL(b) || BOX(a) === BOX(b));
  const UNAME = u => u < 9 ? `linha ${u + 1}` : u < 18 ? `coluna ${u - 8}` : `quadrante ${u - 17}`;
  const CN = i => `L${ROW(i) + 1}C${COL(i) + 1}`;
  const BIT = d => 1 << (d - 1);
  const pc = m => { let n = 0; while (m) { m &= m - 1; n++; } return n; };
  const digits = m => { const a = []; for (let d = 1; d <= 9; d++) if (m & BIT(d)) a.push(d); return a; };
  const list = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' e ' + a[a.length - 1];

  // ---------- Brute force (solution counting, full grid) ----------
  function brute(g0, limit, r) {
    const g = g0.slice(); const rm = Array(9).fill(0), cm = Array(9).fill(0), bm = Array(9).fill(0);
    for (let i = 0; i < 81; i++) if (g[i]) {
      const b = BIT(g[i]);
      if ((rm[ROW(i)] | cm[COL(i)] | bm[BOX(i)]) & b) return { count: 0 };
      rm[ROW(i)] |= b; cm[COL(i)] |= b; bm[BOX(i)] |= b;
    }
    let count = 0, sol = null;
    (function rec() {
      let best = -1, bestM = 0, bestN = 10;
      for (let i = 0; i < 81; i++) if (!g[i]) {
        const m = 511 & ~(rm[ROW(i)] | cm[COL(i)] | bm[BOX(i)]); const n = pc(m);
        if (n < bestN) { best = i; bestM = m; bestN = n; if (n <= 1) break; }
      }
      if (best < 0) { count++; sol = g.slice(); return count >= limit; }
      const ds = digits(bestM); if (r) U.shuffle(r, ds);
      for (const d of ds) {
        const b = BIT(d), R = ROW(best), C = COL(best), B = BOX(best);
        g[best] = d; rm[R] |= b; cm[C] |= b; bm[B] |= b;
        if (rec()) return true;
        g[best] = 0; rm[R] &= ~b; cm[C] &= ~b; bm[B] &= ~b;
      }
      return false;
    })();
    return { count, sol };
  }

  // ---------- Logic engine ----------
  const TECH = {
    hs: { name: 'Único lugar', lvl: 1 }, ns: { name: 'Único candidato', lvl: 2 },
    lc: { name: 'Candidatos bloqueados', lvl: 3 }, np: { name: 'Par nu', lvl: 4 },
    hp: { name: 'Par escondido', lvl: 5 }, nt: { name: 'Trio nu', lvl: 6 },
    ht: { name: 'Trio escondido', lvl: 6 }, xw: { name: 'X-Wing', lvl: 7 }, yw: { name: 'Y-Wing', lvl: 8 }
  };
  function initCands(g) {
    return g.map((v, i) => { if (v) return 0; let m = 511; for (const p of PEERS[i]) if (g[p]) m &= ~BIT(g[p]); return m; });
  }
  function combos(a, k, start = 0, cur = [], out = []) {
    if (cur.length === k) { out.push(cur.slice()); return out; }
    for (let i = start; i < a.length; i++) { cur.push(a[i]); combos(a, k, i + 1, cur, out); cur.pop(); }
    return out;
  }
  const UORDER = [...U.range(9).map(b => 18 + b), ...U.range(18)];

  function fHidden(g, c) {
    for (const u of UORDER) for (let d = 1; d <= 9; d++) {
      let pos = -1, n = 0;
      for (const i of UNITS[u]) if (c[i] & BIT(d)) { pos = i; n++; }
      if (n === 1) return { tech: 'hs', place: [pos, d], unit: u, cells: [pos], text: `Na ${UNAME(u)}, o ${d} só cabe em ${CN(pos)}: as outras casas vazias já veem um ${d} na própria linha, coluna ou quadrante.` };
    }
  }
  function fNaked(g, c) {
    for (let i = 0; i < 81; i++) if (!g[i] && pc(c[i]) === 1) {
      const d = digits(c[i])[0];
      return { tech: 'ns', place: [i, d], unit: null, cells: [i], text: `${CN(i)} só aceita o ${d}: todos os outros números já aparecem na linha, coluna ou quadrante dela.` };
    }
  }
  function fLocked(g, c) {
    for (let b = 0; b < 9; b++) for (let d = 1; d <= 9; d++) {
      const pos = UNITS[18 + b].filter(i => c[i] & BIT(d)); if (pos.length < 2) continue;
      for (const [same, uOf] of [[ROW, r => r], [COL, cc => 9 + cc]]) {
        if (pos.every(i => same(i) === same(pos[0]))) {
          const u = uOf(same(pos[0]));
          const el = UNITS[u].filter(i => BOX(i) !== b && (c[i] & BIT(d)));
          if (el.length) return { tech: 'lc', elim: el.map(i => [i, d]), unit: 18 + b, cells: pos, text: `No quadrante ${b + 1}, o ${d} só pode ficar na ${UNAME(u)}. Então o resto dessa ${u < 9 ? 'linha' : 'coluna'}, fora do quadrante, não pode ter ${d}.` };
        }
      }
    }
    for (let u = 0; u < 18; u++) for (let d = 1; d <= 9; d++) {
      const pos = UNITS[u].filter(i => c[i] & BIT(d)); if (pos.length < 2) continue;
      if (pos.every(i => BOX(i) === BOX(pos[0]))) {
        const b = BOX(pos[0]);
        const el = UNITS[18 + b].filter(i => !pos.includes(i) && (c[i] & BIT(d)));
        if (el.length) return { tech: 'lc', elim: el.map(i => [i, d]), unit: u, cells: pos, text: `Na ${UNAME(u)}, o ${d} só pode ficar dentro do quadrante ${b + 1}. Então as outras casas desse quadrante não podem ter ${d}.` };
      }
    }
  }
  function fNakedSub(k, tech) {
    return (g, c) => {
      for (const u of UORDER) {
        const empt = UNITS[u].filter(i => !g[i] && pc(c[i]) >= 2 && pc(c[i]) <= k);
        for (const cb of combos(empt, k)) {
          const m = cb.reduce((a, i) => a | c[i], 0); if (pc(m) !== k) continue;
          const el = [];
          for (const i of UNITS[u]) if (!g[i] && !cb.includes(i)) for (const d of digits(c[i] & m)) el.push([i, d]);
          if (el.length) return { tech, elim: el, unit: u, cells: cb, text: `Na ${UNAME(u)}, as casas ${list(cb.map(CN))} só aceitam {${digits(m).join(', ')}}. Esses ${k} números ficam presos nelas, então saem das outras casas da ${UNAME(u)}.` };
        }
      }
    };
  }
  function fHiddenSub(k, tech) {
    return (g, c) => {
      for (const u of UORDER) {
        const ds = []; const where = {};
        for (let d = 1; d <= 9; d++) { const p = UNITS[u].filter(i => c[i] & BIT(d)); if (p.length >= 2 && p.length <= k) { ds.push(d); where[d] = p; } }
        for (const cb of combos(ds, k)) {
          const cells = [...new Set(cb.flatMap(d => where[d]))]; if (cells.length !== k) continue;
          const m = cb.reduce((a, d) => a | BIT(d), 0); const el = [];
          for (const i of cells) for (const d of digits(c[i] & ~m)) el.push([i, d]);
          if (el.length) return { tech, elim: el, unit: u, cells, text: `Na ${UNAME(u)}, os números ${list(cb)} só cabem em ${list(cells.map(CN))}. Essas casas ficam reservadas para eles: os outros candidatos delas podem ser apagados.` };
        }
      }
    };
  }
  function fXWing(g, c) {
    for (const byRow of [true, false]) for (let d = 1; d <= 9; d++) {
      const lines = [];
      for (let a = 0; a < 9; a++) {
        const pos = UNITS[byRow ? a : 9 + a].filter(i => c[i] & BIT(d));
        if (pos.length === 2) lines.push([a, pos.map(byRow ? COL : ROW), pos]);
      }
      for (let x = 0; x < lines.length; x++) for (let y = x + 1; y < lines.length; y++) {
        const A = lines[x], B = lines[y];
        if (A[1][0] !== B[1][0] || A[1][1] !== B[1][1]) continue;
        const el = [];
        for (const o of A[1]) for (const i of UNITS[byRow ? 9 + o : o]) if ((c[i] & BIT(d)) && !A[2].includes(i) && !B[2].includes(i)) el.push([i, d]);
        if (el.length) {
          const L = byRow ? 'linhas' : 'colunas', O = byRow ? 'colunas' : 'linhas';
          return { tech: 'xw', elim: el, unit: null, cells: [...A[2], ...B[2]], text: `Nas ${L} ${A[0] + 1} e ${B[0] + 1}, o ${d} só pode estar em duas casas, e nas mesmas ${O} (${A[1][0] + 1} e ${A[1][1] + 1}). Os dois ${d} ficam em cantos opostos desse retângulo, então nenhuma outra casa dessas ${O} pode ter ${d}.` };
        }
      }
    }
  }
  function fYWing(g, c) {
    const bi = U.range(81).filter(i => !g[i] && pc(c[i]) === 2);
    for (const p of bi) {
      const [x, y] = digits(c[p]);
      const wings = bi.filter(w => w !== p && isPeer(p, w) && pc(c[w] & c[p]) === 1);
      for (const a of wings) for (const b of wings) {
        if (a >= b) continue;
        const za = c[a] & ~c[p], zb = c[b] & ~c[p];
        if (za !== zb || (c[a] & c[p]) === (c[b] & c[p])) continue;
        const z = digits(za)[0];
        const el = [];
        for (let i = 0; i < 81; i++) if (i !== a && i !== b && i !== p && (c[i] & za) && isPeer(i, a) && isPeer(i, b)) el.push([i, z]);
        if (el.length) return { tech: 'yw', elim: el, unit: null, cells: [p, a, b], text: `Pivô ${CN(p)} aceita {${x}, ${y}}. As asas ${CN(a)} {${digits(c[a]).join(', ')}} e ${CN(b)} {${digits(c[b]).join(', ')}} enxergam o pivô. Seja qual for o número do pivô, uma das asas vira ${z}. Então toda casa que vê as duas asas não pode ter ${z}.` };
      }
    }
  }
  const FINDERS = [fHidden, fNaked, fLocked, fNakedSub(2, 'np'), fHiddenSub(2, 'hp'), fNakedSub(3, 'nt'), fHiddenSub(3, 'ht'), fXWing, fYWing];
  function findStep(g, c, max = 9) {
    for (const f of FINDERS) {
      const s = f(g, c); if (s && TECH[s.tech].lvl <= max) return s;
      if (s) return null;
    }
    return null;
  }
  function apply(g, c, s) {
    if (s.place) { const [i, d] = s.place; g[i] = d; c[i] = 0; for (const p of PEERS[i]) c[p] &= ~BIT(d); }
    if (s.elim) for (const [i, d] of s.elim) c[i] &= ~BIT(d);
  }
  function logic(g0, max = 9, onStep) {
    const g = g0.slice(), c = initCands(g); let hardest = 0, n = 0, adv = 0;
    while (true) {
      const s = findStep(g, c, max); if (!s) break;
      if (onStep && onStep(s, g, c)) return { stopped: true };
      apply(g, c, s); hardest = Math.max(hardest, TECH[s.tech].lvl); n++;
      if (TECH[s.tech].lvl >= 6) adv++;
      if (n > 600) break;
    }
    return { solved: g.every(v => v), hardest, adv, g };
  }

  // ---------- Generator ----------
  const TIERS = [
    { name: 'Iniciante', desc: 'Muitas pistas. Só precisa achar o "único lugar".', max: 1, min: 0, target: 42, lesson: 'hs' },
    { name: 'Fácil', desc: 'Único lugar e único candidato.', max: 2, min: 1, target: 30, lesson: 'ns' },
    { name: 'Médio', desc: 'Candidatos bloqueados e pares.', max: 5, min: 3, target: 0, lesson: 'lc' },
    { name: 'Difícil', desc: 'Trios, X-Wing e Y-Wing.', max: 8, min: 6, target: 0, lesson: 'xw' },
    { name: 'Mestre', desc: 'Várias técnicas avançadas no mesmo jogo.', max: 8, min: 8, adv: 3, target: 0, lesson: 'yw' }
  ];
  function generate(t, r) {
    const T = TIERS[t]; let best = null;
    for (let att = 0; att < 60; att++) {
      const sol = brute(Array(81).fill(0), 1, r).sol; const g = sol.slice(); let givens = 81;
      const order = U.shuffle(r, U.range(41));
      for (const i of order) {
        if (givens <= T.target) break;
        const j = 80 - i, a = g[i], b = g[j];
        g[i] = 0; g[j] = 0;
        if (!logic(g, T.max).solved) { g[i] = a; g[j] = b; } else givens -= i === j ? 1 : 2;
      }
      const L = logic(g, T.max), h = L.hardest, sc = h * 10 + L.adv;
      if (h >= T.min && L.adv >= (T.adv || 0)) return { grid: g, sol, hardest: h };
      if (!best || sc > best.sc) best = { grid: g, sol, hardest: h, sc };
    }
    return best;
  }

  // ---------- Static drawing (lessons and examples) ----------
  function staticBoard(g, c, s, opt = {}) {
    const unit = s && s.unit != null ? new Set(UNITS[s.unit]) : new Set();
    const key = new Set(s ? s.cells : []);
    const el = {}; if (s && s.elim) for (const [i, d] of s.elim) (el[i] = el[i] || new Set()).add(d);
    let h = '<div class="sd-grid static">';
    for (let i = 0; i < 81; i++) {
      const cls = ['c', `r${ROW(i)}`, `k${COL(i)}`];
      if (unit.has(i)) cls.push('hl-u'); if (key.has(i)) cls.push('hl-k'); if (el[i]) cls.push('hl-e');
      let inner = '';
      if (s && s.place && s.place[0] === i) { cls.push('hl-p'); inner = `<span class="v">${s.place[1]}</span>`; }
      else if (g[i]) { cls.push('given'); inner = `<span class="v">${g[i]}</span>`; }
      else if (c && opt.cands !== false) {
        inner = '<span class="ns">' + U.range(9).map(k => {
          const d = k + 1; const on = c[i] & BIT(d);
          return `<i class="${el[i] && el[i].has(d) ? 'x' : ''}">${on ? d : ''}</i>`;
        }).join('') + '</span>';
      }
      h += `<div class="${cls.join(' ')}">${inner}</div>`;
    }
    return h + '</div>';
  }
  function findExample(tech, seed) {
    const tierOf = { hs: 0, ns: 1, lc: 2, np: 2, hp: 2, nt: 3, ht: 3, xw: 3, yw: 4 };
    const r = U.rng(seed), t0 = Date.now();
    for (let att = 0; att < 80 && Date.now() - t0 < 5000; att++) {
      const p = generate(tierOf[tech], r); let found = null;
      logic(p.grid, 9, (s, g, c) => {
        if (s.tech === tech && (tech !== 'hs' || g.filter(v => !v).length > 30)) { found = { g: g.slice(), c: c.slice(), s }; return true; }
      });
      if (found) return found;
    }
    return null;
  }
  function exampleBlock(tech) {
    return el => {
      let seed = U.hashStr('ex' + tech);
      const draw = () => {
        el.innerHTML = '<p class="muted">Gerando um exemplo real…</p>';
        setTimeout(() => {
          const ex = findExample(tech, seed++);
          if (!ex) { el.innerHTML = '<p class="muted">Não encontrei um exemplo agora. Tente de novo.</p>'; return; }
          el.innerHTML = `<div class="ex">${staticBoard(ex.g, ex.c, ex.s, { cands: tech !== 'hs' })}<p class="ex-t"><b>${TECH[tech].name}.</b> ${U.esc(ex.s.text)}</p><button class="btn ghost" type="button">Outro exemplo</button></div>`;
          el.querySelector('button').onclick = draw;
        }, 30);
      };
      draw();
    };
  }

  const LEGEND = '<p class="legend"><span class="sw k"></span>casas-chave <span class="sw u"></span>grupo analisado <span class="sw p"></span>número descoberto <span class="sw e"></span>candidatos eliminados</p>';
  const LESSONS = [
    { id: 'regras', title: 'As regras', tier: 0, pages: [
      { html: '<p>A grade tem 9 linhas, 9 colunas e 9 quadrantes de 3×3. Preencha cada casa vazia com um número de 1 a 9.</p><p><b>Regra única:</b> cada linha, cada coluna e cada quadrante precisa ter os números de 1 a 9, sem repetir.</p><p>Um bom Sudoku tem só uma solução e nunca exige chute: tudo pode ser deduzido. Este app só gera quebra-cabeças assim.</p>' },
      { html: '<p><b>Como jogar aqui:</b> toque numa casa e depois num número. O botão <b>Notas</b> troca para o modo de anotação, onde você escreve candidatos pequenos.</p><p>O app destaca a linha, a coluna e o quadrante da casa escolhida e todos os números iguais. Números repetidos ficam em vermelho.</p><p>No computador: setas para mover, 1–9 para escrever, N para notas, Backspace para apagar.</p><p>Números que não se repetem, mas estão errados, não são apontados enquanto você joga. Quando a grade fica cheia e algo não bate, o jogo avisa e oferece marcar os números errados.</p>' }
    ] },
    { id: 'hs', title: 'Único lugar', tier: 0, pages: [
      { html: '<p>A técnica mais usada de todas. Escolha um número, por exemplo o 5, e um quadrante onde ele ainda falta.</p><p>Olhe para os 5 que já existem nas linhas e colunas vizinhas: cada um "bloqueia" a sua linha e coluna inteira. Se sobrar só uma casa livre no quadrante, o 5 vai ali.</p><p>O mesmo vale para uma linha ou coluna: se o número só cabe numa casa dela, achou.</p>' },
      { html: '<p><b>Exemplo tirado de um jogo de verdade:</b></p>' + LEGEND, ex: 'hs' },
      { html: '<p><b>Dica de método:</b> varra os números em ordem (1, 2, 3…) por todos os quadrantes. Comece pelos números que já aparecem muitas vezes: eles bloqueiam mais casas.</p>' }
    ] },
    { id: 'ns', title: 'Único candidato', tier: 1, pages: [
      { html: '<p>Agora olhe para uma <b>casa</b>, e não para um número. Veja quais números já existem na linha, na coluna e no quadrante dela.</p><p>Se oito números diferentes já aparecem por ali, só sobra um: ele é a resposta.</p><p>Funciona melhor em casas que cruzam linhas e colunas bem preenchidas.</p>' },
      { html: '<p><b>Exemplo real</b> (os números pequenos são os candidatos de cada casa):</p>' + LEGEND, ex: 'ns' },
      { html: '<p><b>Anotações.</b> Nos níveis maiores as duas técnicas acima param de funcionar. Aí entra a anotação: escreva em cada casa os números que ainda cabem nela (candidatos).</p><p>O botão <b>Anotar tudo</b> preenche os candidatos para você. Depois, cada técnica avançada serve para <b>apagar</b> candidatos até sobrar um.</p>' }
    ] },
    { id: 'lc', title: 'Candidatos bloqueados', tier: 2, pages: [
      { html: '<p>Se dentro de um quadrante um número só pode estar numa mesma linha (ou coluna), então ele <b>vai</b> estar naquela linha, dentro do quadrante.</p><p>Consequência: o resto dessa linha, fora do quadrante, não pode ter esse número. Apague-o de lá.</p><p>Também funciona ao contrário: se numa linha o número só cabe dentro de um quadrante, apague-o do resto do quadrante.</p>' },
      { html: '<p><b>Exemplo real:</b></p>' + LEGEND, ex: 'lc' }
    ] },
    { id: 'np', title: 'Pares nus', tier: 2, pages: [
      { html: '<p>Duas casas de um mesmo grupo (linha, coluna ou quadrante) com os <b>mesmos dois</b> candidatos, por exemplo {3, 7}.</p><p>Uma delas será 3 e a outra 7, mesmo sem saber qual. Então nenhuma outra casa do grupo pode ter 3 ou 7.</p><p>Com três casas e três números (por exemplo {1,4}, {4,8}, {1,8}) é um <b>trio nu</b>, e vale a mesma lógica.</p>' },
      { html: '<p><b>Exemplo real:</b></p>' + LEGEND, ex: 'np' }
    ] },
    { id: 'hp', title: 'Pares escondidos', tier: 2, pages: [
      { html: '<p>É o espelho do par nu. Num grupo, dois números só aparecem como candidatos nas mesmas duas casas.</p><p>Essas duas casas ficam reservadas para esses dois números. Todos os outros candidatos delas podem ser apagados, e muitas vezes isso revela um par nu.</p>' },
      { html: '<p><b>Exemplo real:</b></p>' + LEGEND, ex: 'hp' }
    ] },
    { id: 'xw', title: 'X-Wing', tier: 3, pages: [
      { html: '<p>Escolha um número. Procure duas linhas em que ele só pode estar em <b>duas</b> casas, e que essas casas estejam nas <b>mesmas duas colunas</b>. As quatro casas formam um retângulo.</p><p>O número fica em dois cantos opostos (não dá para saber quais), mas com certeza ocupa as duas colunas. Então apague-o do resto dessas colunas.</p><p>Troque linhas por colunas e a técnica funciona igual.</p>' },
      { html: '<p><b>Exemplo real:</b></p>' + LEGEND, ex: 'xw' }
    ] },
    { id: 'yw', title: 'Y-Wing', tier: 4, pages: [
      { html: '<p>Três casas com dois candidatos cada: um <b>pivô</b> {X, Y} e duas <b>asas</b> {X, Z} e {Y, Z}, cada asa enxergando o pivô.</p><p>Se o pivô for X, a asa {X, Z} vira Z. Se for Y, a outra asa vira Z. Em qualquer caso uma asa é Z.</p><p>Então qualquer casa que enxergue as <b>duas</b> asas não pode ser Z.</p>' },
      { html: '<p><b>Exemplo real:</b></p>' + LEGEND, ex: 'yw' },
      { html: '<p><b>Estratégia geral para níveis difíceis:</b></p><p>1. Esgote sempre as técnicas simples antes de procurar as avançadas.<br>2. Mantenha as anotações limpas: cada número que você escreve elimina candidatos nas 20 casas que ele enxerga.<br>3. Procure casas com só dois candidatos: são a matéria-prima de pares, X-Wing e Y-Wing.</p>' }
    ] }
  ];
  for (const L of LESSONS) for (const p of L.pages) if (p.ex) p.render = exampleBlock(p.ex);

  // ---------- Game ----------
  function play(el, pz, ctx) {
    const given = pz.grid.map(v => !!v);
    let vals, notes, sel = -1, noteMode = false, hist = [], marks = new Set(), hintFx = null;
    const reset = () => { vals = pz.grid.slice(); notes = Array(81).fill(0); hist = []; marks.clear(); hintFx = null; };
    reset();
    el.board.innerHTML = '<div class="sd-grid live" role="group" aria-label="Sudoku"></div>';
    el.side.innerHTML = `<div class="pad">${U.range(9).map(k => `<button type="button" class="key" data-d="${k + 1}">${k + 1}<small></small></button>`).join('')}</div>
      <div class="row-btns"><button type="button" class="btn tog" data-a="note" aria-pressed="false">Notas</button><button type="button" class="btn" data-a="erase">Apagar</button><button type="button" class="btn" data-a="auto">Anotar tudo</button></div><p class="small muted sd-note">Quando a grade estiver cheia, o jogo avisa se algum número não bate.</p>`;
    const grid = el.board.firstChild;
    const push = () => { hist.push({ v: vals.slice(), n: notes.slice() }); if (hist.length > 300) hist.shift(); };

    function render() {
      const sv = sel >= 0 ? vals[sel] : 0; const hk = hintFx ? new Set(hintFx.cells) : new Set(); const hu = hintFx && hintFx.unit != null ? new Set(UNITS[hintFx.unit]) : new Set();
      let h = '';
      for (let i = 0; i < 81; i++) {
        const cls = ['c', `r${ROW(i)}`, `k${COL(i)}`];
        if (given[i]) cls.push('given');
        if (sel >= 0) { if (i === sel) cls.push('sel'); else if (isPeer(i, sel)) cls.push('peer'); if (sv && vals[i] === sv) cls.push('same'); }
        if (vals[i] && PEERS[i].some(p => vals[p] === vals[i])) cls.push('bad');
        if (marks.has(i)) cls.push('wrong');
        if (hu.has(i)) cls.push('hl-u'); if (hk.has(i)) cls.push('hl-k');
        let inner = '';
        if (vals[i]) inner = `<span class="v">${vals[i]}</span>`;
        else if (notes[i]) inner = '<span class="ns">' + U.range(9).map(k => `<i class="${sv === k + 1 ? 'on' : ''}">${notes[i] & BIT(k + 1) ? k + 1 : ''}</i>`).join('') + '</span>';
        h += `<button type="button" class="${cls.join(' ')}" data-i="${i}" aria-label="${CN(i)} ${vals[i] || 'vazia'}">${inner}</button>`;
      }
      grid.innerHTML = h;
      const cnt = Array(10).fill(0); vals.forEach(v => cnt[v]++);
      el.side.querySelectorAll('.key').forEach(b => { const d = +b.dataset.d; b.classList.toggle('done', cnt[d] >= 9); b.querySelector('small').textContent = 9 - cnt[d] > 0 ? 9 - cnt[d] : ''; });
      const t = el.side.querySelector('[data-a=note]'); t.setAttribute('aria-pressed', noteMode); t.classList.toggle('on', noteMode);
    }
    const full = () => vals.every(v => v);
    // the grid is full but not solved: say so, free, and offer to mark the wrong numbers (a paid check)
    function fullWrong() {
      ctx.say('<p>A grade está cheia, mas algum número não bate. Procure uma linha, coluna ou bloco em que você chutou.</p>',
        [{ label: 'Marcar os números errados', kind: 'check', fn: () => { marks = new Set(U.range(81).filter(i => vals[i] && vals[i] !== pz.sol[i])); ctx.say(`${marks.size === 1 ? 'O número errado está marcado' : `Os ${marks.size} números errados estão marcados`} em vermelho.`); render(); } }]);
    }
    function input(d) {
      if (sel < 0 || given[sel]) return;
      const wasFull = full();
      push(); marks.delete(sel); hintFx = null;
      if (noteMode && d) { if (!vals[sel]) notes[sel] ^= BIT(d); }
      else if (!d) { vals[sel] = 0; notes[sel] = 0; }
      else {
        vals[sel] = vals[sel] === d ? 0 : d;
        if (vals[sel]) for (const p of PEERS[sel]) notes[p] &= ~BIT(d);
      }
      render(); ctx.save();
      if (vals.every((v, i) => v === pz.sol[i])) ctx.solved();
      else if (!wasFull && full()) fullWrong();
    }
    grid.addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (!b) return; sel = +b.dataset.i; render(); });
    el.side.addEventListener('click', e => {
      const k = e.target.closest('.key'); if (k) return input(+k.dataset.d);
      const a = e.target.closest('[data-a]'); if (!a) return;
      const act = a.dataset.a;
      if (act === 'note') noteMode = !noteMode;
      if (act === 'erase') return input(0);
      if (act === 'auto') { push(); const c = initCands(vals); for (let i = 0; i < 81; i++) if (!vals[i]) notes[i] = c[i]; ctx.save(); }
      render();
    });
    const onKey = e => {
      if (e.target.closest('input,textarea') || document.querySelector('.modal')) return;
      if (e.key >= '1' && e.key <= '9') { input(+e.key); e.preventDefault(); return; }
      if (e.key === 'Backspace' || e.key === 'Delete' || e.key === '0') { input(0); e.preventDefault(); return; }
      if (e.key === 'n' || e.key === 'N') { noteMode = !noteMode; render(); return; }
      const mv = { ArrowUp: -9, ArrowDown: 9, ArrowLeft: -1, ArrowRight: 1 }[e.key];
      if (mv) { e.preventDefault(); sel = sel < 0 ? 0 : (sel + mv + 81) % 81; render(); }
    };
    document.addEventListener('keydown', onKey);

    function hint() {
      const wrong = U.range(81).filter(i => vals[i] && vals[i] !== pz.sol[i]);
      if (wrong.length) {
        hintFx = { cells: [wrong[0]], unit: null }; sel = wrong[0]; render(); ctx.assist();
        return ctx.say(`Antes de seguir: ${CN(wrong[0])} tem um número que não faz parte da solução.`, [{ label: 'Apagar', fn: () => { sel = wrong[0]; input(0); ctx.say(''); } }]);
      }
      const g = vals.slice(), c = initCands(g); const chain = [];
      // start from full candidates so the explanation stands on its own
      let s, guard = 0;
      while ((s = findStep(g, c)) && guard++ < 200) {
        chain.push(s); if (s.place) break; apply(g, c, s);
      }
      ctx.assist();
      if (!s || !s.place) { ctx.say('Não achei um próximo passo com as técnicas do app.'); return; }
      const pre = chain.slice(0, -1);
      hintFx = { cells: [...new Set(chain.flatMap(x => x.cells))], unit: s.unit };
      sel = -1; render();
      let msg = '';
      if (pre.length) msg += `<p>Primeiro, com <b>${TECH[pre[pre.length - 1].tech].name}</b>: ${U.esc(pre[pre.length - 1].text)}${pre.length > 1 ? ` <span class="muted">(depois de mais ${pre.length - 1} eliminação(ões) parecidas)</span>` : ''}</p>`;
      msg += `<p><b>${TECH[s.tech].name}</b>: procure na área destacada. Qual número entra ali?</p>`;
      ctx.say(msg, [{ label: 'Mostrar a resposta', fn: () => { ctx.say(`<p><b>${TECH[s.tech].name}.</b> ${U.esc(s.text)}</p>`); sel = s.place[0]; noteMode = false; hintFx = { cells: [s.place[0]], unit: s.unit }; input(s.place[1]); hintFx = { cells: [s.place[0]], unit: s.unit }; render(); } }]);
    }
    render();
    // the last few empty cells, when every one of them follows from the others by elimination alone (js/app.js offers
    // to fill them for free, so the end of a solved puzzle is not just typing)
    function auto() {
      if (vals.some((v, i) => v && v !== pz.sol[i])) return null;
      const g = vals.slice(), out = [];
      if (g.filter(v => !v).length > CDL.RULES.auto.max) return null;
      for (let changed = true; changed;) {
        changed = false; const c = initCands(g);
        g.forEach((v, i) => { if (!v && c[i] && !(c[i] & (c[i] - 1))) { g[i] = Math.log2(c[i]) + 1; out.push([i, g[i]]); changed = true; } });
      }
      return out.length && g.every(v => v) ? out : null;
    }
    function fill(list) { push(); for (const [i, d] of list) { vals[i] = d; notes[i] = 0; } hintFx = null; render(); ctx.save(); if (vals.every((v, i) => v === pz.sol[i])) ctx.solved(); }
    return {
      auto, fill, hint, undo() { const h = hist.pop(); if (h) { vals = h.v; notes = h.n; hintFx = null; render(); ctx.save(); } },
      restart() { reset(); render(); },
      // cells that contradict the solution: the app watches it to offer help after a run of mistakes
      wrong: () => vals.reduce((a, v, i) => a + (v && v !== pz.sol[i] ? 1 : 0), 0),
      getState: () => ({ v: vals, n: notes }), setState(s) { if (s && s.v) { vals = s.v; notes = s.n; render(); } },
      destroy() { document.removeEventListener('keydown', onKey); }
    };
  }

  // thumbnail for the home screen card
  const thumb = '<svg viewBox="0 0 90 90" aria-hidden="true"><rect width="90" height="90" fill="none" stroke="currentColor" stroke-width="3"/><path d="M30 0v90M60 0v90M0 30h90M0 60h90" stroke="currentColor" stroke-width="2"/><path d="M10 0v90M20 0v90M40 0v90M50 0v90M70 0v90M80 0v90M0 10h90M0 20h90M0 40h90M0 50h90M0 70h90M0 80h90" stroke="currentColor" stroke-width=".6" opacity=".5"/><g font-size="8" font-weight="700" text-anchor="middle" fill="currentColor"><text x="5" y="8">5</text><text x="25" y="18">3</text><text x="45" y="38">7</text><text x="75" y="28">9</text><text x="55" y="58">1</text><text x="15" y="68">8</text><text x="85" y="88">4</text><text x="65" y="78">2</text></g><rect x="40" y="40" width="10" height="10" fill="var(--hl)" opacity=".8"/></svg>';

  // exercises (CDL.drill): on these lesson pages the player does the step instead of reading it
  for (const [id, p, t] of [
    ['regras', 0, { ask: 'Esta linha tem 8 números. Qual falta?', cols: 9, cells: ['5', '3', { c: 'hl' }, '6', '7', '8', '9', '1', '2'], opts: ['1', '2', '3', '4', '5', '6', '7', '8', '9'], ans: 3,
      why: ['1', '2', '3', '4', '5', '6', '7', '8', '9'].map(d => `O ${d} já está na linha.`),
      ok: 'De 1 a 9, só o 4 não aparece na linha. Ele vai na casa vazia.' }],
    ['hs', 0, { ask: 'Onde vai o 5 no quadrante da esquerda (destacado)? Toque na casa.', cols: 9,
      cells: ['', '1', { v: '', s: 'margin-right:8px' }, '2', '', { v: '5', s: 'margin-right:8px' }, '', '', '', '', '', { v: '3', s: 'margin-right:8px' }, '', '', { v: '', s: 'margin-right:8px' }, '8', '5', '', '', '7', { v: '4', s: 'margin-right:8px' }, '', '', { v: '', s: 'margin-right:8px' }, '', '', ''],
      hl: [0, 1, 2, 9, 10, 11, 18, 19, 20], pick: [18], mark: '5',
      no: i => i % 9 > 2 ? 'Procure dentro do quadrante destacado, à esquerda.' : [1, 11, 19, 20].includes(i) ? 'Essa casa já tem número.' : i < 9 ? 'A linha 1 já tem um 5 (no quadrante do meio): o 5 não pode ficar nela de novo.' : 'A linha 2 já tem um 5 (no quadrante da direita): o 5 não pode ficar nela de novo.',
      ok: 'As linhas 1 e 2 já têm 5. No quadrante, o 5 só cabe na linha 3, e nela a única casa vazia é a primeira.' }],
    ['ns', 0, { ask: 'Na linha de uma casa vazia há 1, 2 e 3; na coluna, 5 e 6; no quadrante, 7, 8 e 9. Que número vai nela?', opts: ['1', '2', '3', '4', '5', '6', '7', '8', '9'], ans: 3,
      why: ['O 1 está na linha.', 'O 2 está na linha.', 'O 3 está na linha.', '', 'O 5 está na coluna.', 'O 6 está na coluna.', 'O 7 está no quadrante.', 'O 8 está no quadrante.', 'O 9 está no quadrante.'],
      ok: 'Linha, coluna e quadrante juntos já têm oito números: 1, 2, 3, 5, 6, 7, 8 e 9. Só sobra o 4.' }]
  ]) LESSONS.find(L => L.id === id).pages[p].try = t;
  CDL.register({
    id: 'sudoku', name: 'Sudoku', tagline: 'Números de 1 a 9, sem repetir.', win: 'Você vence quando todas as casas estão preenchidas, sem repetir número em nenhuma linha, coluna ou quadrado 3×3.', accent: 'sd', thumb,
    tiers: TIERS, lessons: LESSONS, generate, play,
    _test: { logic, brute, generate, findExample, TECH }
  });
})();
