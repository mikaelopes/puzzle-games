// Detetive: lógica de posicionamento com cômodos e pistas (gênero "mistério na grade")
(() => {
  const { U } = CDL;
  const NAMES = ['Vítor', 'Ana', 'Bruno', 'Carla', 'Davi', 'Elisa', 'Fábio', 'Gabi', 'Hugo'];
  const COLORS = ['#3a3a3a', '#d9480f', '#1971c2', '#c2255c', '#2b8a3e', '#7048e8', '#e67700', '#0c8599', '#5f3dc4'];
  const ROOMS = [['Sala', 'na'], ['Cozinha', 'na'], ['Quarto', 'no'], ['Banheiro', 'no'], ['Escritório', 'no'], ['Biblioteca', 'na'], ['Jardim', 'no'], ['Garagem', 'na'], ['Varanda', 'na'], ['Adega', 'na']];
  const OBJ = {
    mesa: { block: true, a: 'uma mesa', label: 'Mesa', svg: '<rect x="16" y="26" width="68" height="48" rx="6" fill="#a8743f"/><rect x="16" y="26" width="68" height="12" rx="6" fill="#c99159"/>' },
    planta: { block: true, a: 'uma planta', label: 'Planta', svg: '<circle cx="50" cy="52" r="24" fill="#7a5233"/><circle cx="38" cy="44" r="16" fill="#2f9e44"/><circle cx="60" cy="42" r="15" fill="#40c057"/><circle cx="50" cy="60" r="15" fill="#37b24d"/>' },
    estante: { block: true, a: 'uma estante', label: 'Estante', svg: '<rect x="12" y="14" width="76" height="72" rx="4" fill="#6f4e2f"/><path d="M12 38h76M12 62h76" stroke="#4a3320" stroke-width="5"/><rect x="18" y="18" width="8" height="18" fill="#e03131"/><rect x="28" y="20" width="7" height="16" fill="#1c7ed6"/><rect x="60" y="42" width="8" height="18" fill="#f08c00"/><rect x="40" y="66" width="8" height="18" fill="#2f9e44"/>' },
    cadeira: { block: false, on: 'numa cadeira', a: 'uma cadeira', label: 'Cadeira', svg: '<rect x="28" y="22" width="44" height="12" rx="4" fill="#8a5a2b"/><rect x="28" y="34" width="44" height="40" rx="6" fill="#d0985a"/>' },
    tapete: { block: false, on: 'sobre um tapete', a: 'um tapete', label: 'Tapete', svg: '<rect x="8" y="14" width="84" height="72" rx="8" fill="#e8590c" opacity=".35"/><rect x="18" y="24" width="64" height="52" rx="4" fill="none" stroke="#c92a2a" stroke-width="4" opacity=".55"/>' },
    cama: { block: false, on: 'numa cama', a: 'uma cama', label: 'Cama', svg: '<rect x="18" y="8" width="64" height="84" rx="8" fill="#edf2ff" stroke="#748ffc" stroke-width="4"/><rect x="26" y="14" width="48" height="18" rx="6" fill="#fff" stroke="#748ffc" stroke-width="3"/><rect x="18" y="44" width="64" height="48" rx="6" fill="#91a7ff"/>' }
  };
  const OBJKEYS = Object.keys(OBJ);
  const TIERS = [
    { name: 'Iniciante', desc: '4 pessoas, pistas diretas.', n: 4, rooms: 3, objs: 4, lesson: 'regras', w: { room: 3, row: 1.5, col: 1.5, on: 2, beside: 2, notroom: 1, empty: 1 } },
    { name: 'Fácil', desc: '5 pessoas.', n: 5, rooms: 4, objs: 6, lesson: 'objetos', w: { room: 3, row: 1, col: 1, on: 2, beside: 2, notroom: 1, empty: 1, same: 1, count: 1 } },
    { name: 'Médio', desc: '6 pessoas, pistas relativas.', n: 6, rooms: 5, objs: 9, lesson: 'relativas', w: { room: 2, row: .4, col: .4, on: 2, beside: 3, notroom: 1, empty: 1, same: 2, count: 1, alone: 1, above: 1, left: 1, edge: 1 } },
    { name: 'Difícil', desc: '7 pessoas, sem linhas e colunas.', n: 7, rooms: 6, objs: 12, lesson: 'vitima', w: { room: 1.5, on: 2, beside: 3, notroom: 1, empty: 1, same: 2, count: 1.5, alone: 1.5, above: 1.5, left: 1.5, edge: 1 } },
    { name: 'Mestre', desc: '8 pessoas, casa cheia.', n: 8, rooms: 7, objs: 16, lesson: 'estrategia', w: { room: 1, on: 2, beside: 3, notroom: 1.5, empty: 1, same: 2, count: 1.5, alone: 1.5, above: 1, left: 1, edge: 1 } }
  ];

  const nb = (n, i) => { const r = (i / n) | 0, c = i % n, o = []; if (r) o.push(i - n); if (r < n - 1) o.push(i + n); if (c) o.push(i - 1); if (c < n - 1) o.push(i + 1); return o; };
  const roomText = (pz, R) => `${pz.roomNames[R][1]} ${pz.roomNames[R][0]}`;
  function clueText(pz, k) {
    const P = i => pz.people[i].name;
    switch (k.t) {
      case 'room': return `${P(k.p)} está ${roomText(pz, k.room)}.`;
      case 'notroom': return `${P(k.p)} não está ${roomText(pz, k.room)}.`;
      case 'row': return `${P(k.p)} está na linha ${k.r + 1}.`;
      case 'col': return `${P(k.p)} está na coluna ${k.c + 1}.`;
      case 'on': return `${P(k.p)} está ${OBJ[k.o].on}.`;
      case 'beside': return `${P(k.p)} está ao lado de ${OBJ[k.o].a}.`;
      case 'edge': return `${P(k.p)} está numa casa da borda.`;
      case 'same': return `${P(k.p)} e ${P(k.q)} estão no mesmo cômodo.`;
      case 'alone': return `Ninguém divide o cômodo com ${P(k.p)}.`;
      case 'above': return `${P(k.p)} está numa linha acima de ${P(k.q)}.`;
      case 'left': return `${P(k.p)} está numa coluna à esquerda de ${P(k.q)}.`;
      case 'empty': return `Ninguém está ${roomText(pz, k.room)}.`;
      case 'count': return `Há exatamente ${k.k} pessoa${k.k > 1 ? 's' : ''} ${roomText(pz, k.room)}.`;
    }
  }

  // ---------- Geração ----------
  function makeBoard(T, r) {
    const n = T.n, N = n * n;
    for (let tries = 0; tries < 200; tries++) {
      const room = new Int8Array(N).fill(-1);
      const seeds = U.shuffle(r, U.range(N)).slice(0, T.rooms);
      seeds.forEach((s, k) => room[s] = k);
      let left = N - T.rooms;
      while (left) {
        const k = U.int(r, T.rooms);
        const fr = []; for (let i = 0; i < N; i++) if (room[i] === k) for (const j of nb(n, i)) if (room[j] < 0) fr.push(j);
        if (!fr.length) continue; room[U.pick(r, fr)] = k; left--;
      }
      const sizes = U.range(T.rooms).map(k => room.filter(x => x === k).length);
      if (Math.min(...sizes) < 2 || Math.max(...sizes) > N * 0.42) continue;
      const obj = Array(N).fill('');
      for (const i of U.shuffle(r, U.range(N)).slice(0, T.objs)) obj[i] = U.pick(r, OBJKEYS);
      return { n, room, obj };
    }
  }
  function placePeople(b, r) {
    const n = b.n;
    for (let t = 0; t < 400; t++) {
      const cols = U.shuffle(r, U.range(n));
      if (cols.some((c, rr) => b.obj[rr * n + c] && OBJ[b.obj[rr * n + c]].block)) continue;
      const rows = U.shuffle(r, U.range(n)); // pessoa p fica na linha rows[p]
      const pos = rows.map(rr => rr * n + cols[rr]);
      const vRoom = b.room[pos[0]];
      const inV = pos.filter(i => b.room[i] === vRoom).length;
      if (inV !== 2) continue;
      return pos;
    }
  }
  function cluePool(pz, T) {
    const { n, room, obj, pos } = pz, out = [], K = pz.roomNames.length;
    const occ = U.range(K).map(R => pos.filter(i => room[i] === R).length);
    pos.forEach((i, p) => {
      const r = (i / n) | 0, c = i % n, R = room[i];
      out.push({ t: 'room', p, room: R }, { t: 'row', p, r }, { t: 'col', p, c });
      const others = U.range(K).filter(x => x !== R); out.push({ t: 'notroom', p, room: others[p % others.length] });
      if (obj[i]) out.push({ t: 'on', p, o: obj[i] });
      const seen = new Set(); for (const j of nb(n, i)) if (room[j] === R && obj[j] && OBJ[obj[j]].block && !seen.has(obj[j])) { seen.add(obj[j]); out.push({ t: 'beside', p, o: obj[j] }); }
      if (r === 0 || c === 0 || r === n - 1 || c === n - 1) out.push({ t: 'edge', p });
      if (occ[R] === 1) out.push({ t: 'alone', p });
      pos.forEach((j, q) => {
        if (q <= p) return;
        if (room[j] === R) out.push({ t: 'same', p, q });
        const rq = (j / n) | 0, cq = j % n;
        out.push(r < rq ? { t: 'above', p, q } : { t: 'above', p: q, q: p });
        out.push(c < cq ? { t: 'left', p, q } : { t: 'left', p: q, q: p });
      });
    });
    U.range(K).forEach(R => { if (!occ[R]) out.push({ t: 'empty', room: R }); else if (occ[R] >= 2) out.push({ t: 'count', room: R, k: occ[R] }); });
    return out.filter(k => T.w[k.t]);
  }
  // Solucionador: conta soluções (até limit) respeitando as regras e as pistas
  function solve(pz, clues, limit = 2, nodeLimit = 40000) {
    const { n, room, obj } = pz, N = n * n, P = pz.people.length, K = pz.roomNames.length;
    const isEdge = i => { const r = (i / n) | 0, c = i % n; return !r || !c || r === n - 1 || c === n - 1; };
    const dom = U.range(P).map(() => U.range(N).filter(i => !(obj[i] && OBJ[obj[i]].block)));
    const bin = [], alone = new Set(), cnt = {}, emptyR = new Set();
    for (const k of clues) {
      const f = {
        room: i => room[i] === k.room, notroom: i => room[i] !== k.room, row: i => ((i / n) | 0) === k.r, col: i => i % n === k.c,
        on: i => obj[i] === k.o, beside: i => nb(n, i).some(j => obj[j] === k.o && room[j] === room[i]), edge: isEdge
      }[k.t];
      if (f) dom[k.p] = dom[k.p].filter(f);
      else if (k.t === 'alone') alone.add(k.p);
      else if (k.t === 'empty') emptyR.add(k.room);
      else if (k.t === 'count') cnt[k.room] = k.k;
      else bin.push(k);
    }
    for (let p = 0; p < P; p++) dom[p] = dom[p].filter(i => !emptyR.has(room[i]));
    const ord = U.range(P).sort((a, b) => dom[a].length - dom[b].length);
    const at = Array(P).fill(-1), rowU = Array(n).fill(false), colU = Array(n).fill(false), rc = Array(K).fill(0);
    let count = 0, nodes = 0, sol = null, aborted = false;
    const okBin = p => bin.every(k => {
      if (k.p !== p && k.q !== p) return true; const a = at[k.p], b = at[k.q]; if (a < 0 || b < 0) return true;
      if (k.t === 'same') return room[a] === room[b];
      if (k.t === 'above') return ((a / n) | 0) < ((b / n) | 0);
      if (k.t === 'left') return a % n < b % n;
      return true;
    });
    function rec(d) {
      if (++nodes > nodeLimit) { aborted = true; return true; }
      if (d === P) {
        if (rc[room[at[0]]] !== 2) return false;
        for (const R in cnt) if (rc[R] !== cnt[R]) return false;
        count++; sol = at.slice(); return count >= limit;
      }
      const p = ord[d];
      for (const i of dom[p]) {
        const r = (i / n) | 0, c = i % n, R = room[i];
        if (rowU[r] || colU[c]) continue;
        if (alone.has(p) && rc[R] > 0) continue;
        if (rc[R] > 0 && [...alone].some(q => at[q] >= 0 && room[at[q]] === R)) continue;
        if (cnt[R] != null && rc[R] + 1 > cnt[R]) continue;
        if (at[0] >= 0 && R === room[at[0]] && rc[R] + 1 > 2) continue;
        if (p === 0 && rc[R] > 1) continue;
        at[p] = i; rowU[r] = colU[c] = true; rc[R]++;
        let ok = okBin(p);
        if (ok) for (let e = d + 1; e < P && ok; e++) { const q = ord[e]; ok = dom[q].some(j => !rowU[(j / n) | 0] && !colU[j % n]); }
        if (ok && rec(d + 1)) return true;
        at[p] = -1; rowU[r] = colU[c] = false; rc[R]--;
      }
      return false;
    }
    rec(0);
    return { count, aborted, sol, dom };
  }
  function generate(t, r) {
    const T = TIERS[t];
    for (let att = 0; att < 80; att++) {
      const b = makeBoard(T, r); if (!b) continue;
      const pos = placePeople(b, r); if (!pos) continue;
      const names = U.shuffle(r, ROOMS.slice()).slice(0, T.rooms);
      const pz = { ...b, pos, roomNames: names, people: NAMES.slice(0, T.n).map((name, i) => ({ name, color: COLORS[i], victim: i === 0 })) };
      const pool = cluePool(pz, T).map(k => ({ k, key: -Math.log(r() + 1e-9) / T.w[k.t] })).sort((a, b) => a.key - b.key).map(x => x.k);
      const chosen = []; let unique = false;
      for (const k of pool) {
        chosen.push(k);
        if (chosen.length < T.n) continue;
        const s = solve(pz, chosen); if (!s.aborted && s.count === 1) { unique = true; break; }
      }
      if (!unique) continue;
      for (const k of U.shuffle(r, chosen.slice())) {
        if (t < 2 && chosen.length <= T.n + 2 - t) break;
        const rest = chosen.filter(x => x !== k); const s = solve(pz, rest);
        if (!s.aborted && s.count === 1) chosen.splice(chosen.indexOf(k), 1);
      }
      const order = ['empty', 'count'];
      chosen.sort((a, b) => (order.includes(b.t) - order.includes(a.t)) || ((a.p ?? 0) - (b.p ?? 0)));
      pz.clues = chosen; pz.texts = chosen.map(k => clueText(pz, k));
      pz.murderer = pos.findIndex((i, p) => p > 0 && pz.room[i] === pz.room[pos[0]]);
      return pz;
    }
    throw new Error('falhou');
  }

  // ---------- Desenho ----------
  const RCOL = ['#ffe8cc', '#d3f9d8', '#d0ebff', '#f3d9fa', '#fff3bf', '#ffdeeb', '#c3fae8', '#e5dbff', '#ffe3e3', '#e9ecef'];
  const RCOLD = ['#5c3d1e', '#1e4d2b', '#1b3b5c', '#4a2752', '#55491a', '#5a2440', '#14473c', '#352a5c', '#5c2626', '#3a3d42'];
  const icon = o => `<svg class="obj" viewBox="0 0 100 100" aria-hidden="true">${OBJ[o].svg}</svg>`;
  const token = p => `<span class="tok${p.victim ? ' vic' : ''}" style="--pc:${p.color}">${p.name[0]}</span>`;
  function boardHTML(pz, st = {}) {
    const { n, room, obj } = pz; let h = `<div class="dt-board" style="--n:${n}"><span></span>`;
    for (let c = 0; c < n; c++) h += `<span class="ax">${c + 1}</span>`;
    for (let r = 0; r < n; r++) {
      h += `<span class="ax">${r + 1}</span>`;
      for (let c = 0; c < n; c++) {
        const i = r * n + c, R = room[i]; const cls = ['dc'];
        if (!r || room[i - n] !== R) cls.push('bt'); if (r === n - 1 || room[i + n] !== R) cls.push('bb');
        if (!c || room[i - 1] !== R) cls.push('bl'); if (c === n - 1 || room[i + 1] !== R) cls.push('br');
        if (st.hl && st.hl.includes(i)) cls.push('hl'); if (st.bad && st.bad.has(i)) cls.push('bad');
        const p = st.at ? st.at.indexOf(i) : -1;
        if (p < 0 && st.at && st.at.some(j => j >= 0 && (((j / n) | 0) === r || j % n === c))) cls.push('blk');
        const nt = st.notes && st.notes[i] && st.notes[i].length ? `<span class="nts">${st.notes[i].map(q => `<i class="${pz.people[q].victim ? 'vic' : ''}" style="--pc:${pz.people[q].color}">${pz.people[q].name[0]}</i>`).join('')}</span>` : '';
        h += `<button type="button" class="${cls.join(' ')}" data-i="${i}" style="--rc:${RCOL[R]};--rcd:${RCOLD[R]}" aria-label="linha ${r + 1} coluna ${c + 1}, ${pz.roomNames[R][0]}${obj[i] ? ', ' + OBJ[obj[i]].label : ''}${p >= 0 ? ', ' + pz.people[p].name : ''}">${obj[i] ? icon(obj[i]) : ''}${p >= 0 ? token(pz.people[p]) : st.x && st.x.has(i) ? '<span class="xm">×</span>' : nt}</button>`;
      }
    }
    for (const L of roomLabels(pz)) h += `<span class="rl" style="--x:${L.x};--y:${L.y}">${pz.roomNames[L.R][0]}</span>`;
    return h + '</div>';
  }
  // posição do nome de cada cômodo: centro da faixa horizontal mais larga, perto do meio do cômodo
  function roomLabels(pz) {
    if (pz._labels) return pz._labels;
    const { n, room } = pz, out = [];
    pz.roomNames.forEach((_, R) => {
      const cells = U.range(n * n).filter(i => room[i] === R);
      const cr = cells.reduce((a, i) => a + ((i / n) | 0), 0) / cells.length, cc = cells.reduce((a, i) => a + i % n, 0) / cells.length;
      let best = null;
      for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
        if (room[r * n + c] !== R || (c > 0 && room[r * n + c - 1] === R)) continue;
        let e = c; while (e + 1 < n && room[r * n + e + 1] === R) e++;
        const len = e - c + 1, mid = (c + e + 1) / 2;
        const sc = len * 3 - Math.abs(r + .5 - cr - .5) - Math.abs(mid - cc - .5) * .5;
        if (!best || sc > best.sc) best = { sc, x: mid, y: r + .84, R };
      }
      out.push(best);
    });
    return (pz._labels = out);
  }
  function legend(pz) {
    const used = [...new Set(pz.obj.filter(Boolean))];
    return `<div class="dt-leg">${pz.roomNames.map((R, k) => `<span><i style="--rc:${RCOL[k]};--rcd:${RCOLD[k]}"></i>${R[0]}</span>`).join('')}</div>
      <div class="dt-leg objs">${used.map(o => `<span>${icon(o)}${OBJ[o].label}${OBJ[o].block ? ' <em>(bloqueia)</em>' : ''}</span>`).join('')}</div>`;
  }

  // ---------- Dica por propagação ----------
  function deduce(pz, fixed) {
    const { n, room, obj } = pz, P = pz.people.length, N = n * n;
    const unary = U.range(P).map(() => []);
    const base = solve(pz, pz.clues.filter(k => ['room', 'notroom', 'row', 'col', 'on', 'beside', 'edge', 'empty'].includes(k.t)), 1, 1);
    const dom = base.dom.map(d => d.slice());
    pz.clues.forEach((k, idx) => { if (k.p != null && ['room', 'notroom', 'row', 'col', 'on', 'beside', 'edge'].includes(k.t)) unary[k.p].push(idx); });
    fixed.forEach((i, p) => { if (i >= 0) dom[p] = [i]; });
    const why = U.range(P).map(p => new Set(unary[p]));
    let changed = true, guard = 0;
    while (changed && guard++ < 50) {
      changed = false;
      for (let p = 0; p < P; p++) if (dom[p].length === 1) {
        const i = dom[p][0];
        for (let q = 0; q < P; q++) if (q !== p) { const L = dom[q].filter(j => ((j / n) | 0) !== ((i / n) | 0) && j % n !== i % n); if (L.length < dom[q].length) { dom[q] = L; changed = true; why[q].add('rc'); } }
      }
      pz.clues.forEach((k, idx) => {
        if (k.t === 'same') for (const [a, b] of [[k.p, k.q], [k.q, k.p]]) { const rs = new Set(dom[b].map(i => room[i])); const L = dom[a].filter(i => rs.has(room[i])); if (L.length < dom[a].length) { dom[a] = L; changed = true; why[a].add(idx); } }
        if (k.t === 'above' || k.t === 'left') {
          const f = k.t === 'above' ? i => (i / n) | 0 : i => i % n;
          const maxQ = Math.max(...dom[k.q].map(f)), minP = Math.min(...dom[k.p].map(f));
          const L1 = dom[k.p].filter(i => f(i) < maxQ), L2 = dom[k.q].filter(i => f(i) > minP);
          if (L1.length < dom[k.p].length) { dom[k.p] = L1; changed = true; why[k.p].add(idx); }
          if (L2.length < dom[k.q].length) { dom[k.q] = L2; changed = true; why[k.q].add(idx); }
        }
      });
      for (const ax of [0, 1]) for (let x = 0; x < n; x++) {
        const f = ax ? i => i % n : i => (i / n) | 0;
        const who = U.range(P).filter(p => dom[p].some(i => f(i) === x));
        if (who.length === 1 && dom[who[0]].length > 1) { const L = dom[who[0]].filter(i => f(i) === x); if (L.length < dom[who[0]].length) { dom[who[0]] = L; changed = true; why[who[0]].add(ax ? 'hc' + x : 'hr' + x); } }
      }
    }
    return { dom, why };
  }

  const LESSONS = [
    { id: 'regras', title: 'O caso', tier: 0, pages: [
      { html: '<p><b>Vítor</b> foi encontrado sem vida na mansão. Cada pessoa estava parada numa casa da planta.</p><p><b>Regras:</b><br>1. Cada linha e cada coluna tem <b>exatamente uma</b> pessoa.<br>2. Ninguém fica em cima de mesa, planta ou estante. Cadeira, tapete e cama podem ser ocupados.<br>3. O culpado é a <b>única pessoa que estava sozinha com Vítor</b> no mesmo cômodo.</p><p>Use as pistas para descobrir onde cada um estava e depois aponte o culpado.</p>' },
      { html: '<p><b>Como jogar aqui:</b> toque numa pessoa (embaixo da planta) e depois numa casa. Toque numa pessoa já posicionada para tirá-la.</p><p>O modo <b>Marcar ×</b> serve para riscar casas que você já descartou. Toque numa pista para riscá-la quando terminar de usá-la.</p><p>"Ao lado de" significa casa vizinha na horizontal ou na vertical, nunca na diagonal, e <b>dentro do mesmo cômodo</b>: um objeto do outro lado de uma parede não conta.</p>' }
    ] },
    { id: 'objetos', title: 'Pistas de lugar', tier: 1, pages: [
      { html: '<p>Comece pelas pistas mais restritivas: "está numa cama" quando só existe uma cama, ou "está ao lado de uma estante" quando há poucas estantes.</p><p>Cruze duas pistas da mesma pessoa: "está na Cozinha" + "está numa cadeira" muitas vezes deixa uma casa só.</p><p>"Ninguém está na Garagem" tira o cômodo inteiro do jogo, e "há exatamente 2 pessoas na Sala" limita quem cabe ali.</p>' },
      { html: '<p><b>Linhas e colunas são a arma principal.</b> Toda vez que você posiciona alguém, a linha e a coluna dessa pessoa somem para todo o resto.</p><p>Faça a pergunta inversa também: quem <b>pode</b> estar na linha 3? Se só uma pessoa consegue chegar lá, ela está nessa linha.</p>' }
    ] },
    { id: 'relativas', title: 'Pistas relativas', tier: 2, pages: [
      { html: '<p>"Ana está numa linha acima de Bruno" não diz onde ninguém está, mas corta extremos: Ana não pode estar na última linha e Bruno não pode estar na primeira.</p><p>"Carla e Davi estão no mesmo cômodo" restringe os dois aos cômodos possíveis para ambos.</p><p>"Ninguém divide o cômodo com Elisa" é ótima depois que outras pessoas estão posicionadas: o cômodo delas fica proibido para Elisa.</p>' }
    ] },
    { id: 'vitima', title: 'O cômodo da vítima', tier: 3, pages: [
      { html: '<p>A regra do culpado também é uma pista: no cômodo de Vítor há <b>exatamente duas</b> pessoas.</p><p>Então o cômodo de Vítor não pode ser um cômodo onde já cabem três, nem um cômodo onde mais ninguém consegue chegar.</p><p>Nos níveis difíceis, vale perguntar cedo: em quais cômodos Vítor pode estar, e quem conseguiria estar com ele?</p>' }
    ] },
    { id: 'estrategia', title: 'Método de investigação', tier: 4, pages: [
      { html: '<p>1. Para cada pessoa, marque mentalmente (ou com ×) as casas possíveis usando só as pistas dela.<br>2. Posicione quem tem uma casa só e corte linha e coluna.<br>3. Procure linhas ou colunas que só uma pessoa alcança.<br>4. Use as pistas relativas para cortar extremos.<br>5. Se travar, escolha a pessoa com menos opções e pergunte: "se ela estiver aqui, alguém fica sem lugar?"</p><p>O botão <b>Dica</b> faz exatamente esse raciocínio e mostra as casas que ainda são possíveis.</p>' }
    ] }
  ];

  // ---------- Jogo ----------
  function play(el, pz, ctx) {
    const P = pz.people.length; let at = Array(P).fill(-1), xs = new Set(), notes = {}, selP = -1, mode = 'place', hist = [], struck = new Set(), hl = null, accusing = false;
    el.board.innerHTML = '<div class="dt-wrap"></div><div class="dt-legw"></div>';
    el.side.innerHTML = `<div class="dt-tray"></div><p class="small muted dt-help"></p><div class="row-btns"><button type="button" class="btn tog" data-a="note" aria-pressed="false">Notas</button><button type="button" class="btn tog" data-a="x" aria-pressed="false">Marcar ×</button></div><h3 class="h3">Pistas</h3><ol class="clues">${pz.texts.map((t, k) => `<li data-k="${k}" tabindex="0">${U.esc(t)}</li>`).join('')}</ol>`;
    el.board.querySelector('.dt-legw').innerHTML = legend(pz);
    const wrap = el.board.querySelector('.dt-wrap'), tray = el.side.querySelector('.dt-tray');
    const snap = () => { hist.push({ at: at.slice(), xs: new Set(xs), notes: JSON.parse(JSON.stringify(notes)) }); if (hist.length > 200) hist.shift(); };
    const help = el.side.querySelector('.dt-help');
    function placeP(p, i) {
      const old = at.indexOf(i); if (old >= 0) at[old] = -1;
      at[p] = i; xs.delete(i); delete notes[i];
      for (const k in notes) { notes[k] = notes[k].filter(q => q !== p); if (!notes[k].length) delete notes[k]; }
    }
    function conflicts() {
      const bad = new Set(), n = pz.n;
      at.forEach((i, p) => at.forEach((j, q) => { if (p < q && i >= 0 && j >= 0 && (((i / n) | 0) === ((j / n) | 0) || i % n === j % n)) { bad.add(i); bad.add(j); } }));
      return bad;
    }
    function render() {
      wrap.innerHTML = boardHTML(pz, { at, x: xs, notes, hl, bad: conflicts() });
      tray.innerHTML = pz.people.map((p, k) => `<button type="button" class="pchip${selP === k ? ' sel' : ''}${at[k] >= 0 ? ' placed' : ''}" data-p="${k}">${token(p)}<span>${p.name}${p.victim ? ' <em>vítima</em>' : ''}</span></button>`).join('');
      el.side.querySelectorAll('.clues li').forEach(li => li.classList.toggle('done', struck.has(+li.dataset.k)));
      for (const m of ['note', 'x']) { const b = el.side.querySelector(`[data-a=${m}]`); b.classList.toggle('on', mode === m); b.setAttribute('aria-pressed', mode === m); }
      const nm = selP >= 0 ? `<b>${pz.people[selP].name}</b>` : '';
      help.innerHTML = mode === 'x' ? 'Modo ×: toque nas casas para riscar ou desmarcar.'
        : mode === 'note' ? (selP >= 0 ? `Notas: toque nas casas onde ${nm} talvez esteja. Toque de novo para apagar a nota.` : 'Notas: escolha uma pessoa e toque nas casas possíveis.')
        : selP >= 0 ? `Toque numa casa para posicionar ${nm}.` : 'Toque numa pessoa e depois numa casa. Toque numa pessoa já posicionada para tirá-la.';
    }
    tray.addEventListener('click', e => { const b = e.target.closest('[data-p]'); if (!b) return; const k = +b.dataset.p; selP = selP === k ? -1 : k; if (mode === 'x') mode = 'place'; render(); });
    el.side.querySelector('[data-a=note]').onclick = () => { mode = mode === 'note' ? 'place' : 'note'; render(); };
    el.side.querySelector('[data-a=x]').onclick = () => { mode = mode === 'x' ? 'place' : 'x'; selP = -1; render(); };
    el.side.querySelector('.clues').addEventListener('click', e => { const li = e.target.closest('li'); if (!li) return; const k = +li.dataset.k; struck.has(k) ? struck.delete(k) : struck.add(k); render(); ctx.save(); });
    wrap.addEventListener('click', e => {
      const b = e.target.closest('[data-i]'); if (!b) return; const i = +b.dataset.i; hl = null;
      const here = at.indexOf(i);
      if (here >= 0) { snap(); at[here] = -1; if (selP === here) selP = -1; render(); ctx.save(); return; }
      if (mode === 'x') { snap(); xs.has(i) ? xs.delete(i) : xs.add(i); render(); ctx.save(); return; }
      if (selP < 0) { ctx.say('Escolha primeiro uma pessoa, embaixo da planta.'); return; }
      if (pz.obj[i] && OBJ[pz.obj[i]].block) { ctx.say(`Ninguém pode ficar em cima de ${OBJ[pz.obj[i]].a}.`); return; }
      snap();
      if (mode === 'note') {
        const L = notes[i] || []; notes[i] = L.includes(selP) ? L.filter(q => q !== selP) : [...L, selP].sort((a, b) => a - b);
        if (!notes[i].length) delete notes[i]; xs.delete(i); render(); ctx.save(); return;
      }
      placeP(selP, i); selP = -1;
      render(); ctx.save(); check();
    });
    function check() {
      if (at.some(v => v < 0)) return;
      if (at.some((v, k) => v !== pz.pos[k])) { ctx.say('Todo mundo está na planta, mas algo não bate com as pistas. Confira as regras de linha, coluna e cômodo.'); return; }
      accuse();
    }
    function accuse() {
      if (accusing) return; accusing = true;
      ctx.say(`<p>Todas as posições estão corretas. <b>Quem é o culpado?</b></p>`, pz.people.filter(p => !p.victim).map((p, k) => ({
        label: p.name, fn: () => {
          const idx = k + 1; accusing = false;
          if (idx === pz.murderer) { const R = pz.roomNames[pz.room[pz.pos[0]]]; ctx.say(`<p><b>${p.name}</b> estava sozinho(a) com Vítor ${R[1]} ${R[0]}. Caso encerrado.</p>`); ctx.solved(); }
          else { ctx.assist(); ctx.say(`Não foi ${p.name}. Procure quem divide o cômodo de Vítor.`); setTimeout(accuse, 1600); }
        }
      })));
    }
    function hint() {
      ctx.assist();
      const wrongP = at.findIndex((v, k) => v >= 0 && v !== pz.pos[k]);
      if (wrongP >= 0) { hl = [at[wrongP]]; render(); return ctx.say(`${pz.people[wrongP].name} não está no lugar certo.`, [{ label: 'Tirar', fn: () => { snap(); at[wrongP] = -1; hl = null; render(); ctx.say(''); ctx.save(); } }]); }
      const { dom, why } = deduce(pz, at);
      const cand = U.range(P).filter(p => at[p] < 0);
      if (!cand.length) return accuse();
      const p = cand.find(q => dom[q].length === 1);
      const reasons = q => [...why[q]].filter(x => typeof x === 'number').map(k => `“${U.esc(pz.texts[k])}”`);
      if (p != null) {
        hl = dom[p]; render();
        const rs = reasons(p); const extra = [...why[p]].filter(x => typeof x === 'string');
        const tail = extra.some(x => x === 'rc') ? ' e as linhas e colunas já ocupadas' : '';
        const hid = extra.find(x => x[0] === 'h'); const hidTxt = hid ? ` Além disso, ninguém mais consegue chegar à ${hid[1] === 'r' ? 'linha' : 'coluna'} ${+hid.slice(2) + 1}.` : '';
        return ctx.say(`<p>Combine ${rs.length ? rs.join(', ') : 'as regras'}${tail}.${hidTxt} Sobra uma casa só para <b>${pz.people[p].name}</b>.</p>`, [{ label: 'Posicionar', fn: () => { snap(); placeP(p, pz.pos[p]); hl = null; render(); ctx.save(); ctx.say(''); check(); } }]);
      }
      const q = cand.sort((a, b) => dom[a].length - dom[b].length)[0];
      hl = dom[q].filter(i => !at.includes(i)); render();
      ctx.say(`<p><b>${pz.people[q].name}</b> só pode estar numa das ${hl.length} casas destacadas. Teste cada uma: alguma deixa outra pessoa sem lugar?</p>`, [{ label: 'Revelar posição', fn: () => { ctx.assist(); snap(); placeP(q, pz.pos[q]); hl = null; render(); ctx.save(); ctx.say(''); check(); } }]);
    }
    render();
    return {
      hint, undo() { const h = hist.pop(); if (h) { at = h.at; xs = h.xs; notes = h.notes || {}; hl = null; render(); ctx.save(); } },
      restart() { at = Array(P).fill(-1); xs = new Set(); notes = {}; struck = new Set(); hist = []; hl = null; selP = -1; mode = 'place'; render(); },
      getState: () => ({ at, xs: [...xs], st: [...struck], nt: notes }), setState(s) { if (s && s.at) { at = s.at; xs = new Set(s.xs); struck = new Set(s.st); notes = s.nt || {}; render(); } }, destroy() { }
    };
  }

  const thumb = '<svg viewBox="0 0 90 90" aria-hidden="true"><rect x="2" y="2" width="86" height="86" fill="none" stroke="currentColor" stroke-width="3"/><path d="M2 46h44V2M46 46v42M46 60h42" stroke="currentColor" stroke-width="3" fill="none"/><rect x="2" y="2" width="44" height="44" fill="var(--hl)" opacity=".55"/><circle cx="24" cy="24" r="9" fill="currentColor"/><text x="24" y="28" font-size="11" font-weight="800" text-anchor="middle" fill="var(--bg)">V</text><circle cx="68" cy="24" r="9" fill="none" stroke="currentColor" stroke-width="2.5"/><text x="68" y="28" font-size="11" font-weight="800" text-anchor="middle" fill="currentColor">?</text><rect x="12" y="56" width="22" height="16" rx="3" fill="currentColor" opacity=".35"/><circle cx="72" cy="76" r="7" fill="currentColor" opacity=".35"/></svg>';

  CDL.register({
    id: 'detetive', ver: 2, name: 'Detetive', tagline: 'Descubra onde cada um estava e quem é o culpado.', accent: 'dt', thumb,
    tiers: TIERS, lessons: LESSONS, generate, play, _test: { generate, solve }
  });
})();
