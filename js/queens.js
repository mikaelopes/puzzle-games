// Rainhas (queens): one per row, column and region; two queens never touch (not even diagonally)
(() => {
  const { U } = CDL;
  const TIERS = [
    { name: 'Iniciante', desc: 'Grade 5×5.', n: 5, lesson: 'regras' },
    { name: 'Fácil', desc: 'Grade 6×6.', n: 6, lesson: 'vizinhas' },
    { name: 'Médio', desc: 'Grade 7×7.', n: 7, lesson: 'confinadas' },
    { name: 'Difícil', desc: 'Grade 8×8.', n: 8, lesson: 'grupos' },
    { name: 'Mestre', desc: 'Grade 9×9.', n: 9, lesson: 'teste' }
  ];
  const touch = (n, a, b) => Math.abs(((a / n) | 0) - ((b / n) | 0)) <= 1 && Math.abs(a % n - b % n) <= 1;
  const attacks = (n, a, b) => a !== b && (((a / n) | 0) === ((b / n) | 0) || a % n === b % n || touch(n, a, b));

  function count(n, reg, limit = 2) {
    let cnt = 0, sol = null; const sols = []; const cols = new Uint8Array(n), regs = new Uint8Array(n), q = [];
    (function rec(r) {
      if (r === n) { cnt++; sol = q.slice(); sols.push(sol); return cnt >= limit; }
      for (let c = 0; c < n; c++) {
        const i = r * n + c;
        if (cols[c] || regs[reg[i]] || (r && Math.abs(q[r - 1] % n - c) <= 1)) continue;
        cols[c] = regs[reg[i]] = 1; q.push(i);
        if (rec(r + 1)) return true;
        cols[c] = regs[reg[i]] = 0; q.pop();
      }
      return false;
    })(0);
    return { cnt, sol, sols };
  }
  // ---------- logic engine (for grading and hints) ----------
  // state: cand (Set of possible cells), queens (array)
  function groups(n, reg) {
    const G = [];
    for (let r = 0; r < n; r++) G.push({ kind: 'row', k: r, cells: U.range(n).map(c => r * n + c) });
    for (let c = 0; c < n; c++) G.push({ kind: 'col', k: c, cells: U.range(n).map(r => r * n + c) });
    for (let k = 0; k < n; k++) G.push({ kind: 'region', k, cells: U.range(n * n).filter(i => reg[i] === k) });
    return G;
  }
  const AX = { row: 'linha', col: 'coluna' }; // the words for a row and a column in the hints
  const gname = g => g.kind === 'region' ? 'esta região' : `a ${AX[g.kind]} ${g.k + 1}`;
  function place(n, st, i) { st.queens.push(i); for (const j of [...st.cand]) if (j === i || attacks(n, i, j)) st.cand.delete(j); }
  function step(n, reg, st, G) {
    const done = new Set(st.queens.map(i => reg[i]));
    const open = G.filter(g => !g.cells.some(i => st.queens.includes(i)));
    for (const g of open) { const av = g.cells.filter(i => st.cand.has(i)); if (!av.length) return { t: 'dead' }; if (av.length === 1) return { t: 'single', i: av[0], g, txt: g.cells.length === 1 ? 'Esta região tem uma casa só: a rainha dela vai nela.' : `${g.kind === 'region' ? 'Nesta região' : `Na ${AX[g.kind]} ${g.k + 1}`} há ${g.cells.length} casas, e ${g.cells.length - 1} delas já estão riscadas ou atacadas por uma rainha (mesma linha, coluna ou região, ou encostadas). Só sobrou uma: a rainha vai nela.` }; }
    // k regions confined to k rows (or columns)
    const openR = open.filter(g => g.kind === 'region');
    for (const ax of ['row', 'col']) {
      const f = ax === 'row' ? i => (i / n) | 0 : i => i % n;
      for (let k = 1; k <= 3; k++) for (const combo of comb(openR, k)) {
        const lines = new Set(combo.flatMap(g => g.cells.filter(i => st.cand.has(i)).map(f)));
        if (lines.size !== k) continue;
        const inside = new Set(combo.flatMap(g => g.cells));
        const el = [...st.cand].filter(i => lines.has(f(i)) && !inside.has(i));
        if (el.length) return { t: 'elim', el, cells: [...inside], txt: k === 1 ? `Esta região só tem casas livres na ${AX[ax]} ${[...lines][0] + 1}. A rainha dela vai ficar nessa ${AX[ax]}, então o resto da ${AX[ax]} pode ser riscado.` : `Estas ${k} regiões só têm casas livres em ${k} ${AX[ax]}s (${[...lines].map(x => x + 1).join(', ')}). Elas ocupam essas ${AX[ax]}s inteiras, então as outras casas dessas ${AX[ax]}s podem ser riscadas.` };
      }
      // the reverse: k rows whose free cells lie inside k regions
      const openL = open.filter(g => g.kind === ax);
      for (let k = 1; k <= 3; k++) for (const combo of comb(openL, k)) {
        const rs = new Set(combo.flatMap(g => g.cells.filter(i => st.cand.has(i)).map(i => reg[i])));
        if (rs.size !== k) continue;
        const inside = new Set(combo.flatMap(g => g.cells));
        const el = [...st.cand].filter(i => rs.has(reg[i]) && !inside.has(i));
        if (el.length) return { t: 'elim', el, cells: [...inside], txt: `As casas livres de ${k === 1 ? `a ${AX[ax]} ${combo[0].k + 1}` : `${k} ${AX[ax]}s`} ficam todas dentro de ${k === 1 ? 'uma só região' : k + ' regiões'}. A${k > 1 ? 's' : ''} rainha${k > 1 ? 's' : ''} dessa${k > 1 ? 's' : ''} região${k > 1 ? 'ões' : ''} tem que ficar ali, então o resto dela${k > 1 ? 's' : ''} pode ser riscado.` };
      }
    }
    // a cell that, holding a queen, would leave some group with no option
    for (const i of st.cand) {
      for (const g of open) {
        if (g.cells.includes(i)) continue;
        if (g.cells.filter(j => st.cand.has(j)).every(j => attacks(n, i, j))) return { t: 'elim', el: [i], cells: g.cells, txt: `Uma rainha na casa marcada atacaria todas as casas livres de ${gname(g)}. Então ela não pode ficar ali.` };
      }
    }
    return null;
  }
  function comb(a, k, s = 0, cur = [], out = []) { if (cur.length === k) { out.push(cur.slice()); return out; } for (let i = s; i < a.length; i++) { cur.push(a[i]); comb(a, k, i + 1, cur, out); cur.pop(); } return out; }
  function logic(n, reg) {
    const G = groups(n, reg), st = { cand: new Set(U.range(n * n)), queens: [] }; let s, steps = 0, hard = 0;
    while (st.queens.length < n && (s = step(n, reg, st, G)) && s.t !== 'dead' && steps++ < 400) {
      if (s.t === 'single') place(n, st, s.i); else { for (const i of s.el) st.cand.delete(i); hard = Math.max(hard, s.cells.length > n ? 2 : 1); }
    }
    return { solved: st.queens.length === n, steps };
  }
  function connectedWithout(n, reg, R, skip) {
    const cells = U.range(n * n).filter(i => reg[i] === R && i !== skip); if (!cells.length) return false;
    const seen = new Set([cells[0]]), st = [cells[0]], inR = new Set(cells);
    while (st.length) { const x = st.pop(), r = (x / n) | 0, c = x % n; for (const j of [r ? x - n : -1, r < n - 1 ? x + n : -1, c ? x - 1 : -1, c < n - 1 ? x + 1 : -1]) if (j >= 0 && inR.has(j) && !seen.has(j)) { seen.add(j); st.push(j); } }
    return seen.size === cells.length;
  }
  function generate(t, r) {
    const n = TIERS[t].n, N = n * n;
    for (let att = 0; att < 400; att++) {
      // queens that do not touch
      let q = null;
      for (let k = 0; k < 200 && !q; k++) { const p = U.shuffle(r, U.range(n)); if (p.every((c, i) => !i || Math.abs(c - p[i - 1]) > 1)) q = p.map((c, i) => i * n + c); }
      if (!q) continue;
      const reg = new Int8Array(N).fill(-1); q.forEach((i, k) => reg[i] = k);
      let left = N - n;
      while (left) {
        const k = U.int(r, n); const fr = [];
        for (let i = 0; i < N; i++) if (reg[i] === k) { const rr = (i / n) | 0, c = i % n; for (const j of [rr ? i - n : -1, rr < n - 1 ? i + n : -1, c ? i - 1 : -1, c < n - 1 ? i + 1 : -1]) if (j >= 0 && reg[j] < 0) fr.push(j); }
        if (!fr.length) continue; reg[U.pick(r, fr)] = k; left--;
      }
      // repair: break alternative solutions by moving cells between neighbouring regions
      const qs = new Set(q); let ok = false;
      for (let it = 0; it < 300; it++) {
        const res = count(n, reg, 2);
        if (res.cnt === 1) { ok = true; break; }
        const alt = res.sols.find(x => x.some(i => !qs.has(i)));
        const opts = U.shuffle(r, alt.filter(i => !qs.has(i)));
        let moved = false;
        for (const a of opts) {
          const rr = (a / n) | 0, c = a % n, from = reg[a];
          const nbs = [rr ? a - n : -1, rr < n - 1 ? a + n : -1, c ? a - 1 : -1, c < n - 1 ? a + 1 : -1].filter(j => j >= 0 && reg[j] !== from);
          if (!nbs.length || !connectedWithout(n, reg, from, a)) continue;
          reg[a] = reg[U.pick(r, nbs)]; moved = true; break;
        }
        if (!moved) break;
      }
      if (!ok || !logic(n, reg).solved) continue;
      return { n, reg: [...reg], sol: q };
    }
    throw new Error('falhou');
  }

  const RC = ['#ffc9c9', '#ffd8a8', '#ffec99', '#c0eb75', '#96f2d7', '#a5d8ff', '#bac8ff', '#e5dbff', '#fcc2d7', '#d3f9d8'];
  const RCD = ['#6b2c2c', '#6b4320', '#5c5216', '#3d5416', '#1d5446', '#1d4566', '#2d3a70', '#4a3a6e', '#6b2a48', '#1f5230'];
  const crown = '<svg viewBox="0 0 100 100" class="qn" aria-hidden="true"><path d="M18 74 L12 30 L34 48 L50 20 L66 48 L88 30 L82 74 Z" /><rect x="18" y="78" width="64" height="9" rx="3"/></svg>';
  // queens that attack each other
  function clashes(pz, m) {
    const { n, reg } = pz, qs = U.range(n * n).filter(i => m[i] === 2), bad = new Set();
    qs.forEach(a => qs.forEach(b => { if (a < b && (attacks(n, a, b) || reg[a] === reg[b])) { bad.add(a); bad.add(b); } }));
    return bad;
  }
  function boardHTML(pz, st) {
    const { n, reg } = pz; let h = `<div class="qn-board" style="--n:${n}">`;
    const qs = U.range(n * n).filter(i => st.m[i] === 2);
    const bad = st.bad || clashes(pz, st.m);
    for (let i = 0; i < n * n; i++) {
      const r = (i / n) | 0, c = i % n, cls = ['qc'];
      if (!r || reg[i - n] !== reg[i]) cls.push('bt'); if (r === n - 1 || reg[i + n] !== reg[i]) cls.push('bb');
      if (!c || reg[i - 1] !== reg[i]) cls.push('bl'); if (c === n - 1 || reg[i + 1] !== reg[i]) cls.push('br');
      if (st.m[i] !== 2 && qs.some(q => attacks(n, q, i) || reg[q] === reg[i])) cls.push('att');
      if (bad.has(i)) cls.push('bad'); if (st.hl && st.hl.includes(i)) cls.push('hl'); if (st.el && st.el.includes(i)) cls.push('el');
      h += `<button type="button" class="${cls.join(' ')}" data-i="${i}" style="--rc:${RC[reg[i]]};--rcd:${RCD[reg[i]]}" aria-label="linha ${r + 1} coluna ${c + 1}${st.m[i] === 2 ? ', rainha' : st.m[i] === 1 ? ', riscada' : ''}">${st.m[i] === 2 ? crown : st.m[i] === 1 ? '<span class="xm">×</span>' : ''}</button>`;
    }
    return h + '</div>';
  }
  const LESSONS = [
    { id: 'regras', title: 'As regras', tier: 0, pages: [
      { html: '<p>Coloque <b>uma rainha</b> em cada linha, em cada coluna e em cada região colorida.</p><p>Duas rainhas <b>nunca se tocam</b>, nem na diagonal.</p><p><b>Como jogar aqui:</b> toque uma vez para riscar (×), toque de novo para pôr uma rainha, e de novo para limpar. As casas atacadas por uma rainha ficam hachuradas automaticamente.</p>' }
    ] },
    { id: 'vizinhas', title: 'Regiões pequenas primeiro', tier: 1, pages: [
      { html: '<p>Comece pelas regiões com poucas casas: uma região de 1 casa já é a resposta; uma de 2 ou 3 casas em linha costuma revelar onde a rainha <b>não</b> pode estar ao redor.</p><p>Toda rainha "apaga" a linha, a coluna, a região e as 8 casas em volta. Depois de cada rainha, procure grupos que ficaram com uma casa só.</p>' }
    ] },
    { id: 'confinadas', title: 'Regiões presas numa linha', tier: 2, pages: [
      { html: '<p>Se todas as casas livres de uma região estão na mesma linha, a rainha dessa região vai ficar nessa linha. Então <b>o resto da linha</b>, fora da região, pode ser riscado.</p><p>O mesmo vale para colunas, e ao contrário: se as casas livres de uma linha ficam todas dentro de uma região, o resto da região pode ser riscado.</p>' }
    ] },
    { id: 'grupos', title: 'Duas regiões, duas linhas', tier: 3, pages: [
      { html: '<p>A mesma ideia vale em grupo: se duas regiões só têm casas livres em duas linhas, elas usam essas duas linhas por inteiro. Nenhuma outra região pode colocar rainha nessas linhas.</p><p>Procure regiões compridas e estreitas lado a lado: são os melhores lugares para achar esses pares.</p>' }
    ] },
    { id: 'teste', title: 'E se a rainha fosse aqui?', tier: 4, pages: [
      { html: '<p>Quando nada mais funciona, escolha uma casa e imagine uma rainha nela. Ela ataca a linha, a coluna e as vizinhas. Alguma região, linha ou coluna ficaria <b>sem nenhuma</b> casa livre?</p><p>Se sim, essa casa está errada: risque. Casas que tocam uma região pequena por vários lados costumam ser as melhores candidatas ao teste.</p>' }
    ] }
  ];

  function play(el, pz, ctx) {
    const { n, reg } = pz, N = n * n; let m = Array(N).fill(0), hist = [], hl = null, elim = null;
    el.board.innerHTML = '<div class="qn-wrap"></div>';
    el.side.innerHTML = '<p class="muted small">Toque: × → rainha → vazio. Casas atacadas ficam hachuradas.</p><div class="row-btns"><button type="button" class="btn" data-a="clearx">Limpar ×</button></div><p class="qn-live" aria-live="polite"></p>';
    const wrap = el.board.firstChild, live = el.side.querySelector('.qn-live');
    // clashing queens turn red only once the board settles (CDL.settled)
    const red = CDL.settled(() => render());
    function render(now = false) { wrap.innerHTML = boardHTML(pz, { m, hl, el: elim, bad: red.marks(clashes(pz, m), now) }); live.textContent = `${m.filter(v => v === 2).length} de ${n} rainhas`; }
    wrap.addEventListener('click', e => {
      const b = e.target.closest('[data-i]'); if (!b) return; const i = +b.dataset.i;
      hist.push(m.slice()); m[i] = (m[i] + 1) % 3; hl = elim = null; render(); ctx.save(); check();
    });
    el.side.querySelector('[data-a=clearx]').onclick = () => { hist.push(m.slice()); m = m.map(v => v === 1 ? 0 : v); render(); ctx.save(); };
    function check() {
      const qs = U.range(N).filter(i => m[i] === 2);
      if (qs.length === n && qs.every(i => pz.sol.includes(i))) ctx.solved();
    }
    function hint() {
      ctx.assist();
      const wrong = U.range(N).find(i => m[i] === 2 && !pz.sol.includes(i));
      if (wrong != null) { hl = [wrong]; elim = null; render(); return ctx.say('A rainha destacada não faz parte da solução.', [{ label: 'Tirar', fn: () => { hist.push(m.slice()); m[wrong] = 0; hl = null; render(); ctx.say(''); ctx.save(); } }]); }
      const badX = U.range(N).find(i => m[i] === 1 && pz.sol.includes(i));
      if (badX != null) { hl = [badX]; elim = null; render(); return ctx.say('A casa destacada foi riscada, mas é lá que fica uma rainha.', [{ label: 'Desmarcar', fn: () => { hist.push(m.slice()); m[badX] = 0; hl = null; render(); ctx.say(''); ctx.save(); } }]); }
      const G = groups(n, reg), st = { cand: new Set(U.range(N)), queens: [] };
      U.range(N).filter(i => m[i] === 2).forEach(i => place(n, st, i));
      U.range(N).filter(i => m[i] === 1).forEach(i => st.cand.delete(i));
      const s = step(n, reg, st, G);
      if (!s || s.t === 'dead') { const q = pz.sol.find(i => m[i] !== 2); hl = [q]; render(); return ctx.say('Daqui é preciso testar hipóteses. Quer ver uma rainha?', [{ label: 'Mostrar rainha', fn: () => { hist.push(m.slice()); m[q] = 2; hl = null; render(); ctx.say(''); ctx.save(); check(); } }]); }
      if (s.t === 'single') { hl = s.g.cells; elim = null; render(); return ctx.say(`<p>${s.txt}</p>`, [{ label: 'Pôr a rainha', fn: () => { hist.push(m.slice()); m[s.i] = 2; hl = null; render(); ctx.say(''); ctx.save(); check(); } }]); }
      hl = s.cells; elim = s.el; render();
      ctx.say(`<p>${s.txt}</p>`, [{ label: `Riscar ${s.el.length} casa(s)`, fn: () => { hist.push(m.slice()); for (const i of s.el) if (!m[i]) m[i] = 1; hl = elim = null; render(); ctx.say(''); ctx.save(); } }]);
    }
    render();
    return {
      hint, undo() { if (hist.length) { m = hist.pop(); hl = elim = null; render(); ctx.save(); } },
      restart() { m = Array(N).fill(0); hist = []; hl = elim = null; render(); },
      // cells that contradict the solution: the app watches it to offer help after a run of mistakes
      wrong: () => U.range(N).filter(i => (m[i] === 2 && !pz.sol.includes(i)) || (m[i] === 1 && pz.sol.includes(i))).length,
      getState: () => m, setState(s) { if (Array.isArray(s) && s.length === N) { m = s; render(true); } }, destroy() { red.stop(); }
    };
  }
  const thumb = '<svg viewBox="0 0 90 90" aria-hidden="true"><rect x="3" y="3" width="84" height="84" rx="4" fill="none" stroke="currentColor" stroke-width="3"/><path d="M3 45h42V3M45 45v42M45 62h42" fill="none" stroke="currentColor" stroke-width="3"/><rect x="3" y="3" width="42" height="42" fill="var(--hl)" opacity=".5"/><g fill="currentColor"><path d="M14 36 L11 15 L20 23 L24 11 L28 23 L37 15 L34 36Z"/><path d="M58 80 L55 66 L62 71 L66 62 L70 71 L77 66 L74 80Z" opacity=".6"/></g></svg>';
  // exercises (CDL.drill): on these lesson pages the player does the step instead of reading it
  for (const [id, p, t] of [
    ['regras', 0, { ask: 'Há uma rainha na linha 1. Na linha 2 (destacada), toque nas casas onde ainda pode ficar uma rainha.', cols: 5, cells: ['', '♛', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', ''], hl: [5, 6, 7, 8, 9], pick: [8, 9], mark: '✓',
      no: i => i === 1 ? 'Essa é a rainha.' : i === 5 || i === 7 ? 'Esta casa encosta na rainha pela diagonal: rainhas nunca se tocam.' : i === 6 ? 'Esta casa está na mesma coluna da rainha.' : 'Procure só na linha 2.',
      ok: 'A rainha ataca a coluna dela (coluna 2) e as casas em volta (colunas 1 e 3 da linha 2). Na linha 2 sobram as colunas 4 e 5.' }],
    ['confinadas', 0, { ask: 'A região verde só tem casas na linha 3. Toque nas casas da linha 3 que podem ser riscadas.', cols: 5, cells: ['', '', '', '', '', '', '', '', '', '', { s: 'background:#69db7c88' }, { s: 'background:#69db7c88' }, '', '', '', '', '', '', '', '', '', '', '', '', ''], hl: [10, 11, 12, 13, 14], pick: [12, 13, 14], mark: '×',
      no: i => i === 10 || i === 11 ? 'Esta casa é da região verde: é aí que vai a rainha dela.' : 'Esta casa não está na linha 3.',
      ok: 'A rainha da região verde vai ficar na linha 3, a única linha dela. Cada linha tem uma rainha só, então o resto da linha 3 fica vazio.' }]
  ]) LESSONS.find(L => L.id === id).pages[p].try = t;
  CDL.register({ id: 'rainhas', name: 'Rainhas', tagline: 'Uma por linha, coluna e região, sem se tocar.', win: 'Você vence quando há uma rainha em cada linha, coluna e região, sem nenhuma encostar na outra.', accent: 'rq', thumb, tiers: TIERS, lessons: LESSONS, generate, play, _test: { generate, count, logic } });
})();
