// Sol e Lua (sun and moon): half of each in every row and column, never three alike in a row, = and × signs between cells
(() => {
  const { U } = CDL;
  const TIERS = [
    { name: 'Iniciante', desc: 'Grade 6×6 com várias pistas.', n: 6, max: 2, keep: .4, lesson: 'regras' },
    { name: 'Fácil', desc: 'Grade 6×6.', n: 6, max: 2, keep: 0, lesson: 'contagem' },
    { name: 'Médio', desc: 'Grade 8×8.', n: 8, max: 2, keep: 0, lesson: 'sinais' },
    { name: 'Difícil', desc: 'Grade 8×8, exige testar a linha inteira.', n: 8, max: 3, keep: 0, lesson: 'linha' },
    { name: 'Mestre', desc: 'Grade 10×10.', n: 10, max: 3, keep: 0, lesson: 'linha' }
  ];
  const NAME = ['', 'sol', 'lua'], PL = ['', 'sóis', 'luas'], OPP = v => 3 - v;
  const linesOf = n => { const L = []; for (let r = 0; r < n; r++) L.push({ name: `linha ${r + 1}`, cells: U.range(n).map(c => r * n + c) }); for (let c = 0; c < n; c++) L.push({ name: `coluna ${c + 1}`, cells: U.range(n).map(r => r * n + c) }); return L; };

  function fullGrid(n, r) {
    const g = Array(n * n).fill(0);
    const ok = i => {
      const rr = (i / n) | 0, c = i % n, v = g[i];
      if (c >= 2 && g[i - 1] === v && g[i - 2] === v) return false;
      if (rr >= 2 && g[i - n] === v && g[i - 2 * n] === v) return false;
      let a = 0, b = 0; for (let k = 0; k <= c; k++) g[rr * n + k] === v && a++; for (let k = 0; k <= rr; k++) g[k * n + c] === v && b++;
      return a <= n / 2 && b <= n / 2;
    };
    (function rec(i) { if (i === n * n) return true; for (const v of U.shuffle(r, [1, 2])) { g[i] = v; if (ok(i) && rec(i + 1)) return true; } g[i] = 0; return false; })(0);
    return g;
  }
  // ---------- logic engine ----------
  function step(n, g, signs, max) {
    const L = linesOf(n);
    for (const s of signs) {
      const A = g[s.a], B = g[s.b];
      if (A && !B) return { lvl: 1, set: [[s.b, s.eq ? A : OPP(A)]], cells: [s.a, s.b], txt: `O sinal "${s.eq ? '=' : '×'}" diz que estas duas casas são ${s.eq ? 'iguais' : 'diferentes'}.` };
      if (B && !A) return { lvl: 1, set: [[s.a, s.eq ? B : OPP(B)]], cells: [s.a, s.b], txt: `O sinal "${s.eq ? '=' : '×'}" diz que estas duas casas são ${s.eq ? 'iguais' : 'diferentes'}.` };
    }
    for (const l of L) {
      const c = l.cells;
      for (let k = 0; k + 1 < n; k++) {
        const v = g[c[k]]; if (!v || g[c[k + 1]] !== v) continue;
        const set = []; if (k > 0 && !g[c[k - 1]]) set.push([c[k - 1], OPP(v)]); if (k + 2 < n && !g[c[k + 2]]) set.push([c[k + 2], OPP(v)]);
        if (set.length) return { lvl: 1, set, cells: [c[k], c[k + 1]], txt: `Dois ${PL[v]} lado a lado na ${l.name}: as casas nas pontas não podem ser ${NAME[v]} (seriam três seguidos).` };
      }
      for (let k = 0; k + 2 < n; k++) {
        const v = g[c[k]]; if (v && g[c[k + 2]] === v && !g[c[k + 1]]) return { lvl: 1, set: [[c[k + 1], OPP(v)]], cells: [c[k], c[k + 2]], txt: `Um ${NAME[v]} de cada lado na ${l.name}: a casa do meio não pode ser ${NAME[v]}.` };
      }
    }
    if (max < 2) return null;
    for (const l of L) for (const v of [1, 2]) {
      const c = l.cells; if (c.filter(i => g[i] === v).length === n / 2 && c.some(i => !g[i])) return { lvl: 2, set: c.filter(i => !g[i]).map(i => [i, OPP(v)]), cells: c, txt: `A ${l.name} tem ${n} casas: ${n / 2} ${PL[v]} e ${n / 2} ${PL[OPP(v)]}. Ela já tem os ${n / 2} ${PL[v]}, então as casas vazias só podem ser ${NAME[OPP(v)]}.` };
    }
    if (max < 3) return null;
    for (const l of L) {
      const c = l.cells, empt = c.filter(i => !g[i]); if (!empt.length || empt.length > 12) continue;
      const ls = signs.filter(s => c.includes(s.a) && c.includes(s.b));
      let common = null;
      for (let m = 0; m < 1 << empt.length; m++) {
        const t = g.slice(); empt.forEach((i, k) => t[i] = (m >> k & 1) + 1);
        const row = c.map(i => t[i]);
        if (row.filter(x => x === 1).length !== n / 2) continue;
        let ok = true; for (let k = 0; k + 2 < n; k++) if (row[k] === row[k + 1] && row[k] === row[k + 2]) { ok = false; break; }
        if (!ok || ls.some(s => (t[s.a] === t[s.b]) !== s.eq)) continue;
        // must not create a triple in the perpendicular direction
        if (empt.some(i => { const v = t[i], r = (i / n) | 0, cc = i % n; const isRow = l.name[0] === 'l'; const st = isRow ? n : 1; const rr = isRow ? r : cc; const at = d => { const p = rr + d; if (p < 0 || p >= n) return 0; return g[i + d * st]; }; return (at(-1) === v && at(-2) === v) || (at(1) === v && at(2) === v) || (at(-1) === v && at(1) === v); })) continue;
        if (!common) common = empt.map(i => t[i]); else empt.forEach((i, k) => { if (common[k] !== t[i]) common[k] = 0; });
      }
      if (!common) continue;
      const set = empt.map((i, k) => [i, common[k]]).filter(x => x[1]);
      if (set.length) return { lvl: 3, set, cells: c, txt: `Testando todas as combinações que ainda cabem na ${l.name} (metade de cada, sem trincas${ls.length ? ', respeitando os sinais' : ''}), as casas destacadas dão sempre o mesmo resultado.` };
    }
    return null;
  }
  function logic(n, g0, signs, max) {
    const g = g0.slice(); let s, it = 0;
    while (g.some(v => !v) && (s = step(n, g, signs, max)) && it++ < 500) for (const [i, v] of s.set) g[i] = v;
    return g.every(v => v);
  }
  function generate(t, r) {
    const T = TIERS[t], n = T.n, N = n * n;
    for (let att = 0; att < 30; att++) {
      const sol = fullGrid(n, r);
      const edges = []; for (let i = 0; i < N; i++) { if (i % n < n - 1) edges.push([i, i + 1]); if (i + n < N) edges.push([i, i + n]); }
      let signs = U.shuffle(r, edges).slice(0, Math.round(edges.length * .25)).map(([a, b]) => ({ a, b, eq: sol[a] === sol[b] }));
      const g = sol.slice();
      // remove cells and signs while the puzzle stays solvable with the tier's techniques
      const items = U.shuffle(r, [...U.range(N).map(i => ({ c: i })), ...signs.map(s => ({ s }))]);
      const minKeep = Math.round(N * T.keep);
      for (const it of items) {
        if (it.c != null) {
          if (g.filter(Boolean).length <= minKeep) continue;
          const v = g[it.c]; g[it.c] = 0; if (!logic(n, g, signs, T.max)) g[it.c] = v;
        } else {
          const rest = signs.filter(s => s !== it.s); if (logic(n, g, rest, T.max)) signs = rest;
        }
      }
      if (T.max === 3 && logic(n, g, signs, 2)) continue; // make sure the advanced technique is required
      return { n, given: g, signs, sol };
    }
    throw new Error('falhou');
  }

  const sun = '<svg viewBox="0 0 100 100" class="sy sun" aria-hidden="true"><circle cx="50" cy="50" r="22"/><g stroke-width="8" stroke-linecap="round"><path d="M50 8v12M50 80v12M8 50h12M80 50h12M20 20l9 9M71 71l9 9M80 20l-9 9M29 71l-9 9"/></g></svg>';
  const moon = '<svg viewBox="0 0 100 100" class="sy moon" aria-hidden="true"><path d="M64 14a38 38 0 1 0 22 58A32 32 0 0 1 64 14z"/></svg>';
  function boardHTML(pz, g, opt = {}) {
    const { n } = pz, hl = new Set(opt.hl || []), bad = opt.bad || new Set(); let h = `<div class="sl-board" style="--n:${n}">`;
    for (let i = 0; i < n * n; i++) {
      const cls = ['slc']; if (pz.given[i]) cls.push('giv'); if (hl.has(i)) cls.push('hl'); if (bad.has(i)) cls.push('bad');
      h += `<button type="button" class="${cls.join(' ')}" data-i="${i}" aria-label="linha ${((i / n) | 0) + 1} coluna ${i % n + 1}: ${g[i] ? NAME[g[i]] : 'vazia'}">${g[i] === 1 ? sun : g[i] === 2 ? moon : ''}</button>`;
    }
    for (const s of pz.signs) {
      const r = (s.a / n) | 0, c = s.a % n, horiz = s.b === s.a + 1;
      const x = horiz ? (c + 1) / n * 100 : (c + .5) / n * 100, y = horiz ? (r + .5) / n * 100 : (r + 1) / n * 100;
      h += `<span class="sg" style="left:${x}%;top:${y}%">${s.eq ? '=' : '×'}</span>`;
    }
    return h + '</div>';
  }
  function errors(pz, g) {
    const n = pz.n, bad = new Set();
    for (const l of linesOf(n)) {
      const c = l.cells;
      for (let k = 0; k + 2 < n; k++) if (g[c[k]] && g[c[k]] === g[c[k + 1]] && g[c[k]] === g[c[k + 2]]) [c[k], c[k + 1], c[k + 2]].forEach(i => bad.add(i));
      for (const v of [1, 2]) if (c.filter(i => g[i] === v).length > n / 2) c.filter(i => g[i] === v).forEach(i => bad.add(i));
    }
    for (const s of pz.signs) if (g[s.a] && g[s.b] && (g[s.a] === g[s.b]) !== s.eq) { bad.add(s.a); bad.add(s.b); }
    return bad;
  }
  const LESSONS = [
    { id: 'regras', title: 'As regras', tier: 0, pages: [
      { html: '<p>Preencha cada casa com um <b>sol</b> ou uma <b>lua</b>.</p><p>1. Cada linha e cada coluna tem a <b>mesma quantidade</b> de sóis e luas.<br>2. Nunca <b>três iguais seguidos</b>, na horizontal ou na vertical.<br>3. Um <b>=</b> entre duas casas quer dizer iguais; um <b>×</b> quer dizer diferentes.</p><p><b>Como jogar aqui:</b> toque para alternar entre sol, lua e vazio. As casas com fundo cinza são pistas fixas.</p>' },
      { html: '<p><b>Primeiras técnicas:</b></p><p><b>Dupla:</b> dois sóis lado a lado? As casas nas duas pontas são luas.</p><p><b>Sanduíche:</b> sol, vazio, sol? O meio é lua.</p><p><b>Sinais:</b> se você sabe uma casa de um "=" ou "×", sabe a outra.</p>' }
    ] },
    { id: 'contagem', title: 'Contando metades', tier: 1, pages: [
      { html: '<p>Numa grade 6×6, cada linha tem exatamente 3 sóis e 3 luas. Assim que uma linha tiver 3 sóis, todo o resto dela é lua.</p><p>Conte sempre as linhas e colunas mais cheias. Cada casa que você preenche pode completar a contagem da linha <b>e</b> da coluna dela.</p>' }
    ] },
    { id: 'sinais', title: 'Encadeando sinais', tier: 2, pages: [
      { html: '<p>Sinais em sequência formam cadeias: A = B e B × C quer dizer que A e C são diferentes, mesmo sem saber nenhum dos três.</p><p>Um "×" entre duas casas de uma linha garante um sol e uma lua ali. Isso ajuda na contagem: é como se metade daquele par já estivesse decidida.</p>' }
    ] },
    { id: 'linha', title: 'Testando a linha inteira', tier: 3, pages: [
      { html: '<p>Quando as técnicas simples param, olhe para uma linha com poucas casas vazias e pense em <b>todas</b> as formas de completá-la respeitando as regras.</p><p>Exemplo: faltam 1 sol e 2 luas em três casas separadas. Se colocar o sol numa delas criaria três luas seguidas em outro lugar, essa opção cai. As casas que dão o mesmo resultado em todas as opções que sobram estão resolvidas.</p><p>A dica do app mostra quais casas ficam fixas depois desse teste.</p>' }
    ] }
  ];

  function play(el, pz, ctx) {
    const { n } = pz, N = n * n; let g = pz.given.slice(), hist = [], hl = null;
    el.board.innerHTML = '<div class="sl-wrap"></div>';
    el.side.innerHTML = '<p class="muted small">Toque para alternar: sol → lua → vazio. Erros de regra ficam em vermelho.</p><p class="sl-live" aria-live="polite"></p>';
    const wrap = el.board.firstChild, live = el.side.querySelector('.sl-live');
    // rule breaks turn red only once the board settles (CDL.settled), so tapping through sun on the way to moon does
    // not flash red
    const red = CDL.settled(() => render());
    function render(now = false) {
      wrap.innerHTML = boardHTML(pz, g, { hl, bad: red.marks(errors(pz, g), now) }); live.textContent = `${g.filter(Boolean).length} de ${N} casas`;
    }
    wrap.addEventListener('click', e => {
      const b = e.target.closest('[data-i]'); if (!b) return; const i = +b.dataset.i; if (pz.given[i]) return;
      hist.push(g.slice()); g[i] = (g[i] + 1) % 3; hl = null; render(); ctx.save(); check();
    });
    function check() { if (g.every((v, i) => v === pz.sol[i])) ctx.solved(); }
    function hint() {
      ctx.assist();
      const wrong = U.range(N).find(i => g[i] && g[i] !== pz.sol[i]);
      if (wrong != null) { hl = [wrong]; render(); return ctx.say('A casa destacada está errada.', [{ label: 'Apagar', fn: () => { hist.push(g.slice()); g[wrong] = 0; hl = null; render(); ctx.say(''); ctx.save(); } }]); }
      const s = step(n, g, pz.signs, 3);
      if (!s) return ctx.say('Não achei um passo lógico.');
      hl = s.cells; render();
      ctx.say(`<p>${s.txt}</p>`, [{ label: 'Preencher', fn: () => { hist.push(g.slice()); for (const [i, v] of s.set) g[i] = v; hl = null; render(); ctx.say(''); ctx.save(); check(); } }]);
    }
    render();
    return {
      hint, undo() { if (hist.length) { g = hist.pop(); hl = null; render(); ctx.save(); } },
      restart() { g = pz.given.slice(); hist = []; hl = null; render(); },
      // cells that contradict the solution: the app watches it to offer help after a run of mistakes
      wrong: () => U.range(N).filter(i => g[i] && g[i] !== pz.sol[i]).length,
      getState: () => g, setState(s) { if (Array.isArray(s) && s.length === N) { g = s; render(true); } }, destroy() { red.stop(); }
    };
  }
  const thumb = `<svg viewBox="0 0 90 90" aria-hidden="true"><rect x="3" y="3" width="84" height="84" rx="4" fill="none" stroke="currentColor" stroke-width="3"/><path d="M45 3v84M3 45h84" stroke="currentColor" stroke-width="2"/><g fill="currentColor" stroke="currentColor"><circle cx="24" cy="24" r="8"/><g stroke-width="3" stroke-linecap="round"><path d="M24 8v4M24 36v4M8 24h4M36 24h4"/></g><path d="M71 52a13 13 0 1 0 8 20a11 11 0 0 1-8-20z" stroke="none"/></g><text x="45" y="30" font-size="14" font-weight="800" text-anchor="middle" fill="currentColor" stroke="none">×</text></svg>`;
  // exercises (CDL.drill): on these lesson pages the player does the step instead of reading it
  for (const [id, p, t] of [
    ['regras', 0, { ask: 'Toque na casa vazia que com certeza é lua.', cols: 6, cells: ['☀', '☀', '', '', '', '☾'], pick: [2], mark: '☾',
      no: i => i < 2 || i === 5 ? 'Essa casa já está preenchida.' : 'Esta casa ainda pode ser sol ou lua.',
      ok: 'Dois sóis lado a lado: a casa seguinte não pode ser sol, senão ficam três seguidos. Então ela é lua.' }],
    ['contagem', 0, { ask: 'Linha de 6 casas. Toque nas casas vazias que são lua.', cols: 6, cells: ['☀', '☾', '☀', '', '☀', ''], pick: [3, 5], mark: '☾',
      no: 'Essa casa já está preenchida.', ok: 'Numa linha de 6 há 3 sóis e 3 luas. Já tem 3 sóis (casas 1, 3 e 5): 6 − 3 = 3 luas, e as duas vazias completam as luas.' }]
  ]) LESSONS.find(L => L.id === id).pages[p].try = t;
  CDL.register({ id: 'sollua', name: 'Sol e Lua', tagline: 'Metade de cada, sem três iguais seguidos.', win: 'Você vence quando a grade está cheia, com sóis e luas na mesma quantidade em cada linha e coluna e nunca três iguais seguidos.', accent: 'sl', thumb, tiers: TIERS, lessons: LESSONS, generate, play, _test: { generate, logic } });
})();
