// Batalha Naval (battleship solitaire): find the fleet from the number of ship parts in each row and column. Ships are
// straight and never touch, not even diagonally. A few cells are revealed, only as many as the logic needs; the same
// engine explains the hints.
(() => {
  const { U } = CDL;
  const TIERS = [
    { name: 'Iniciante', desc: 'Mar 6×6, cinco navios.', n: 6, fleet: [3, 2, 2, 1, 1], lesson: 'regras' },
    { name: 'Fácil', desc: 'Mar 7×7, seis navios.', n: 7, fleet: [3, 2, 2, 1, 1, 1], lesson: 'regras' },
    { name: 'Médio', desc: 'Mar 8×8, seis navios.', n: 8, fleet: [4, 3, 2, 2, 1, 1], lesson: 'pontas' },
    { name: 'Difícil', desc: 'Mar 9×9, sete navios.', n: 9, fleet: [4, 3, 3, 2, 2, 1, 1], lesson: 'frota' },
    { name: 'Mestre', desc: 'Mar 10×10, a frota completa de dez navios.', n: 10, fleet: [4, 3, 3, 2, 2, 2, 1, 1, 1, 1], lesson: 'frota' }
  ];
  const W = 1, S = 2; // cell states: 0 unknown, 1 water, 2 ship

  function place(n, fleet, r) {
    for (let att = 0; att < 500; att++) {
      const g = new Uint8Array(n * n), ships = []; let ok = true;
      for (const L of fleet) {
        let done = false;
        for (let k = 0; k < 200 && !done; k++) {
          const v = r() < .5, rr = U.int(r, v ? n - L + 1 : n), cc = U.int(r, v ? n : n - L + 1);
          const cells = U.range(L).map(s => (rr + (v ? s : 0)) * n + cc + (v ? 0 : s));
          if (cells.some(i => { const y = (i / n) | 0, x = i % n; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const yy = y + a, xx = x + b; if (yy >= 0 && yy < n && xx >= 0 && xx < n && g[yy * n + xx]) return true; } return false; })) continue;
          cells.forEach(i => g[i] = 1); ships.push(cells); done = true;
        }
        if (!done) { ok = false; break; }
      }
      if (ok) return { g, ships };
    }
    return null;
  }
  // the shape a ship cell shows: s single, m middle, or the side its ship continues to (r, l, d, u)
  function shapeOf(n, ship, i) {
    if (!ship(i)) return 'w';
    const y = (i / n) | 0, x = i % n, R = x < n - 1 && ship(i + 1), L = x > 0 && ship(i - 1), D = y < n - 1 && ship(i + n), Up = y > 0 && ship(i - n);
    const k = R + L + D + Up;
    return k === 0 ? 's' : k === 2 ? 'm' : R ? 'r' : L ? 'l' : D ? 'd' : 'u';
  }

  // ---------- logic engine ----------
  // st: per-cell state, narrowed in place. onSet(i, value, why) is told about each deduction; return true to stop.
  function engine(pz, st, onSet) {
    const { n } = pz, N = n * n, maxL = Math.max(...pz.fleet);
    const nb = (i, dy, dx) => { const y = ((i / n) | 0) + dy, x = i % n + dx; return y >= 0 && y < n && x >= 0 && x < n ? y * n + x : -1; };
    let stop = false;
    const set = (i, v, why) => { if (i < 0 || st[i] || stop) return false; st[i] = v; if (onSet && onSet(i, v, why)) stop = true; return true; };
    // revealed cells
    for (const [k, t] of Object.entries(pz.given)) {
      const i = +k; set(i, t === 'w' ? W : S, 'revelada');
      if (t === 'w') continue;
      const dirs = { r: [0, 1], l: [0, -1], d: [1, 0], u: [-1, 0] };
      if (t === 's') for (const [a, b] of Object.values(dirs)) set(nb(i, a, b), W, 'Um submarino (navio de uma casa) não tem nada encostado.');
      if ('rldu'.includes(t)) for (const [d, [a, b]] of Object.entries(dirs)) set(nb(i, a, b), d === t ? S : W, d === t ? 'A ponta do navio aponta para cá: o navio continua nesta casa.' : 'Ao lado da ponta de um navio, fora da direção dele, só pode haver água.');
    }
    for (let changed = true; changed && !stop;) {
      changed = false;
      for (let i = 0; i < N && !stop; i++) {
        if (st[i] !== S) continue;
        // ships never touch diagonally
        for (const [a, b] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) if (set(nb(i, a, b), W, 'Navios nunca se encostam, nem na diagonal: em volta de uma parte de navio, as diagonais são água.')) changed = true;
        // a ship lying across forbids anything above and below (and the other way round)
        const hz = [nb(i, 0, 1), nb(i, 0, -1)].some(j => j >= 0 && st[j] === S), vt = [nb(i, 1, 0), nb(i, -1, 0)].some(j => j >= 0 && st[j] === S);
        if (hz) for (const j of [nb(i, 1, 0), nb(i, -1, 0)]) if (set(j, W, 'Este navio está deitado na horizontal: acima e abaixo dele só pode haver água.')) changed = true;
        if (vt) for (const j of [nb(i, 0, 1), nb(i, 0, -1)]) if (set(j, W, 'Este navio está em pé, na vertical: dos lados dele só pode haver água.')) changed = true;
        // 'middle' reveal: if one axis is closed, the ship runs along the other
        if (pz.given[i] === 'm') {
          const closed = (a, b) => { const j = nb(i, a, b); return j < 0 || st[j] === W; };
          if (closed(0, 1) || closed(0, -1)) for (const [a, b] of [[1, 0], [-1, 0]]) if (set(nb(i, a, b), S, 'O meio de um navio que não pode estar deitado continua para cima e para baixo.')) changed = true;
          if (closed(1, 0) || closed(-1, 0)) for (const [a, b] of [[0, 1], [0, -1]]) if (set(nb(i, a, b), S, 'O meio de um navio que não pode estar em pé continua para os dois lados.')) changed = true;
        }
      }
      // straight runs as long as the biggest ship are closed at both ends
      for (let i = 0; i < N && !stop; i++) {
        if (st[i] !== S) continue;
        for (const [a, b] of [[0, 1], [1, 0]]) {
          if (nb(i, -a, -b) >= 0 && st[nb(i, -a, -b)] === S) continue; // not the start of a run
          let len = 1, j = i; while (nb(j, a, b) >= 0 && st[nb(j, a, b)] === S) { j = nb(j, a, b); len++; }
          if (len === maxL) for (const e of [nb(i, -a, -b), nb(j, a, b)]) if (set(e, W, `Este navio já tem ${maxL} casas, o tamanho do maior da frota: as pontas fecham com água.`)) changed = true;
        }
      }
      // row and column counts
      for (let k = 0; k < n && !stop; k++) for (const [cells, want, what] of [[U.range(n).map(c => k * n + c), pz.rows[k], `linha ${k + 1}`], [U.range(n).map(r => r * n + k), pz.cols[k], `coluna ${k + 1}`]]) {
        const ships = cells.filter(i => st[i] === S).length, open = cells.filter(i => !st[i]);
        if (!open.length) continue;
        if (ships === want) { for (const i of open) if (set(i, W, `A ${what} pede ${want} parte${want === 1 ? '' : 's'} de navio e já tem todas: o resto é água.`)) changed = true; }
        else if (ships + open.length === want) { for (const i of open) if (set(i, S, `A ${what} pede ${want} parte${want === 1 ? '' : 's'} de navio${ships ? ` e já tem ${ships}: faltam ${want} − ${ships} = ${want - ships}` : ''}. Sobra${open.length === 1 ? '' : 'm'} exatamente ${open.length} casa${open.length === 1 ? '' : 's'} livre${open.length === 1 ? '' : 's'}: ${open.length === 1 ? 'é navio' : 'todas são navio'}.`)) changed = true; }
      }
    }
  }
  const solved = (pz, st) => st.every(v => v);

  function generate(t, r) {
    const T = TIERS[t], { n, fleet } = T, N = n * n;
    for (let att = 0; att < 30; att++) {
      const P = place(n, fleet, r); if (!P) continue;
      const ship = i => P.g[i] === 1;
      const pz = { n, fleet, rows: U.range(n).map(y => U.range(n).filter(x => ship(y * n + x)).length), cols: U.range(n).map(x => U.range(n).filter(y => ship(y * n + x)).length), given: {} };
      const run = () => { const st = new Uint8Array(N); engine(pz, st); return st; };
      for (let k = 0; k < N; k++) {
        const st = run(); if (solved(pz, st)) break;
        const open = U.range(N).filter(i => !st[i]), shipsOpen = open.filter(ship);
        const i = shipsOpen.length && r() < .7 ? U.pick(r, shipsOpen) : U.pick(r, open);
        pz.given[i] = shapeOf(n, ship, i);
      }
      for (const k of U.shuffle(r, Object.keys(pz.given))) { const v = pz.given[k]; delete pz.given[k]; if (!solved(pz, run())) pz.given[k] = v; }
      // a puzzle that gives away half the fleet is no fun: try another layout
      if (Object.keys(pz.given).length > fleet.length) continue;
      pz.sol = U.range(N).filter(ship);
      return pz;
    }
    throw new Error('falhou');
  }

  // ---------- board ----------
  function boardHTML(pz, st, opt = {}) {
    const { n } = pz, hl = new Set(opt.hl || []), bad = new Set(opt.bad || []);
    const ship = i => st[i] === S;
    let h = `<div class="nv-board" role="group" aria-label="Mar" style="--n:${n}">`;
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        const i = y * n + x, g = pz.given[i], sh = st[i] === S ? (g && g !== 'w' ? g : shapeOf(n, ship, i)) : '';
        const cls = ['nc', st[i] === W ? 'wt' : st[i] === S ? 'sh sh-' + sh : '']; if (g) cls.push('giv'); if (hl.has(i)) cls.push('hl'); if (bad.has(i)) cls.push('bad');
        h += `<button type="button" class="${cls.join(' ')}" data-i="${i}" aria-label="linha ${y + 1} coluna ${x + 1}: ${st[i] === W ? 'água' : st[i] === S ? 'navio' : 'vazia'}${g ? ', revelada' : ''}">${st[i] === S ? '<i></i>' : st[i] === W ? '<span>~</span>' : ''}</button>`;
      }
      const c = U.range(n).filter(x => st[y * n + x] === S).length;
      h += `<span role="img" class="nv-k${c === pz.rows[y] ? ' ok' : c > pz.rows[y] ? ' over' : ''}" aria-label="linha ${y + 1}: ${pz.rows[y]} partes">${pz.rows[y]}</span>`;
    }
    for (let x = 0; x < n; x++) { const c = U.range(n).filter(y => st[y * n + x] === S).length; h += `<span role="img" class="nv-k${c === pz.cols[x] ? ' ok' : c > pz.cols[x] ? ' over' : ''}" aria-label="coluna ${x + 1}: ${pz.cols[x]} partes">${pz.cols[x]}</span>`; }
    return h + '<span></span></div>';
  }
  // ships the player has already closed off (water or border on both ends)
  function foundShips(pz, st) {
    const { n } = pz, out = [], seen = new Set();
    for (let i = 0; i < n * n; i++) {
      if (st[i] !== S || seen.has(i)) continue;
      const cells = [i], q = [i]; seen.add(i);
      while (q.length) { const j = q.pop(); for (const k of [j - 1, j + 1, j - n, j + n]) if (k >= 0 && k < n * n && Math.abs((k % n) - (j % n)) <= 1 && st[k] === S && !seen.has(k)) { seen.add(k); cells.push(k); q.push(k); } }
      const closed = cells.every(j => [j - 1, j + 1, j - n, j + n].every(k => k < 0 || k >= n * n || Math.abs((k % n) - (j % n)) > 1 || st[k] === S || st[k] === W));
      if (closed) out.push(cells.length);
    }
    return out;
  }

  const exPz = { n: 4, fleet: [2, 1], rows: [2, 0, 0, 1], cols: [1, 1, 0, 1], given: {} };
  const exSt = Uint8Array.from([S, S, W, W, W, W, W, W, W, W, W, W, W, W, W, S]);
  const LESSONS = [
    { id: 'regras', title: 'As regras', tier: 0, pages: [
      { html: `<p>A frota está escondida no mar. Os números ao lado de cada linha e embaixo de cada coluna dizem <b>quantas partes de navio</b> há nelas.</p><p>1. Os navios são retos: deitados ou em pé.<br>2. Navios <b>nunca se encostam</b>, nem na diagonal.<br>3. A lista ao lado mostra o tamanho de cada navio.</p><div class="ex">${boardHTML(exPz, exSt)}</div><p><b>Como jogar aqui:</b> toque numa casa para marcar água (~), de novo para navio, de novo para limpar. Casas com borda grossa foram reveladas e mostram o formato da peça: ponta, meio ou submarino (navio de uma casa).</p>` }
    ] },
    { id: 'pontas', title: 'Pontas e diagonais', tier: 2, pages: [
      { html: '<p>Toda parte de navio tem água nas <b>quatro diagonais</b>. Marque isso sempre: abre muito espaço.</p><p>Uma <b>ponta</b> revelada diz para que lado o navio continua: a casa seguinte é navio, e os outros lados são água.</p><p>Um <b>submarino</b> revelado tem água em toda a volta.</p><p>Quando uma linha já tem todas as partes que pede, o resto dela é água. Quando as casas livres são exatamente as que faltam, todas são navio.</p>' }
    ] },
    { id: 'frota', title: 'Pensando na frota', tier: 3, pages: [
      { html: '<p>O maior navio limita os outros: um trecho reto com o tamanho do maior navio está completo, e as pontas são água.</p><p>Olhe também as linhas com números grandes: uma linha que pede 4 partes num mar de 9 colunas quase sempre abriga um navio deitado.</p><p>Compare as contagens das colunas com o que já sabe: cada coluna com 0 é água inteira, o que muitas vezes deixa um único lugar para os navios grandes.</p>' }
    ] }
  ];

  function play(el, pz, ctx) {
    const { n } = pz, N = n * n, isShip = new Set(pz.sol);
    const fresh = () => { const st = new Uint8Array(N); for (const [k, t] of Object.entries(pz.given)) st[k] = t === 'w' ? W : S; return st; };
    let st = fresh(), hist = [], hl = null, bad = null;
    el.board.innerHTML = '<div class="nv-wrap"></div>';
    el.side.innerHTML = '<div class="nv-fleet" aria-live="polite"></div><p class="muted small">Toque: água, navio, limpar. Os números dizem quantas partes de navio há em cada linha e coluna.</p>';
    const wrap = el.board.firstChild, fleetEl = el.side.querySelector('.nv-fleet');
    function render() {
      wrap.innerHTML = boardHTML(pz, st, { hl, bad });
      const got = foundShips(pz, st).sort((a, b) => b - a), left = got.slice();
      fleetEl.innerHTML = `<b>Frota</b><div class="nv-list">${pz.fleet.map(L => { const k = left.indexOf(L); if (k >= 0) left.splice(k, 1); return `<span role="img" class="nv-s${k >= 0 ? ' ok' : ''}" aria-label="navio de ${L} casa${L > 1 ? 's' : ''}${k >= 0 ? ', encontrado' : ''}">${'<i></i>'.repeat(L)}</span>`; }).join('')}</div>`;
    }
    function check() { if (U.range(N).every(i => (st[i] === S) === isShip.has(i))) { for (let i = 0; i < N; i++) if (!st[i]) st[i] = W; render(); ctx.solved(); } }
    wrap.addEventListener('click', e => {
      const b = e.target.closest('[data-i]'); if (!b) return; const i = +b.dataset.i; if (pz.given[i]) return;
      hist.push(st.slice()); st[i] = (st[i] + 1) % 3; hl = bad = null; render(); ctx.save(); check();
    });
    function hint() {
      ctx.assist();
      const wrong = U.range(N).filter(i => st[i] && (st[i] === S) !== isShip.has(i));
      if (wrong.length) { bad = wrong; hl = null; render(); return ctx.say(`<p>${wrong.length === 1 ? 'A casa destacada está marcada errada' : 'As casas destacadas estão marcadas erradas'}.</p>`, [{ label: 'Limpar', fn: () => { hist.push(st.slice()); wrong.forEach(i => st[i] = 0); bad = null; render(); ctx.say(''); ctx.save(); } }]); }
      const s2 = st.slice(); let found = null;
      engine(pz, s2, (i, v, why) => { if (!st[i]) { found = { i, v, why }; return true; } });
      if (!found) { const i = U.range(N).find(k => !st[k]); found = { i, v: isShip.has(i) ? S : W, why: 'Pelo que já está marcado,' }; }
      const { i, v, why } = found; hl = [i]; bad = null; render();
      ctx.say(`<p>${why} Dá para decidir a casa destacada: navio ou água?</p>`, [{ label: 'Marcar', fn: () => { hist.push(st.slice()); st[i] = v; hl = null; render(); ctx.say(''); ctx.save(); check(); } }]);
    }
    render();
    return {
      hint,
      undo() { if (hist.length) { st = hist.pop(); hl = bad = null; render(); ctx.save(); } },
      restart() { st = fresh(); hist = []; hl = bad = null; render(); },
      // cells that contradict the solution: the app watches it to offer help after a run of mistakes
      wrong: () => U.range(N).filter(i => st[i] && (st[i] === S) !== isShip.has(i)).length,
      getState: () => Array.from(st), setState(s) { if (Array.isArray(s) && s.length === N) { st = Uint8Array.from(s); render(); } },
      destroy() { }
    };
  }
  const thumb = '<svg viewBox="0 0 90 90" aria-hidden="true"><rect x="3" y="3" width="84" height="84" rx="4" fill="none" stroke="currentColor" stroke-width="3"/><g fill="currentColor"><rect x="10" y="12" width="50" height="16" rx="8"/><circle cx="72" cy="52" r="8"/><rect x="18" y="44" width="16" height="36" rx="8"/></g><g fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" opacity=".55"><path d="M48 50q4-4 8 0t8 0"/><path d="M48 72q4-4 8 0t8 0"/><path d="M62 30q4-4 8 0t8 0"/></g></svg>';
  // exercises (CDL.drill): on these lesson pages the player does the step instead of reading it
  for (const [id, p, t] of [
    ['regras', 0, { ask: 'A casa escura é parte de um navio. Toque nas 4 casas que com certeza são água.', cols: 3, cells: ['', '', '', '', { v: '■', c: 'blk' }, '', '', '', ''], pick: [0, 2, 6, 8], mark: '~',
      no: i => i === 4 ? 'Essa é a parte do navio.' : 'Ao lado (não na diagonal) o navio pode continuar: ainda não dá para saber se é água.',
      ok: 'Navios nunca se encostam, nem na diagonal. Então as 4 diagonais de qualquer parte de navio são sempre água.' }],
    ['pontas', 0, { ask: 'Esta linha pede <b>2</b> partes de navio e já tem 2. Toque nas casas que são água.', cols: 6, cells: [{ v: '■', c: 'blk' }, { v: '■', c: 'blk' }, '', '', '', ''], pick: [2, 3, 4, 5], mark: '~',
      no: 'Essa já é parte de navio.', ok: 'O número da linha é 2 e as 2 partes já estão lá: 2 − 2 = 0 partes faltando. Todo o resto da linha é água.' }]
  ]) LESSONS.find(L => L.id === id).pages[p].try = t;
  CDL.register({ id: 'naval', name: 'Batalha Naval', tagline: 'Ache a frota pelas contagens das linhas.', win: 'Você vence quando encontra toda a frota, batendo as contagens de cada linha e coluna.', accent: 'nv', thumb, tiers: TIERS, lessons: LESSONS, generate, play, _test: { generate, engine, solved, foundShips } });
})();
