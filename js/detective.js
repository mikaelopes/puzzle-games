// Detetive (detective): placement logic with rooms and clues ("grid mystery" genre)
(() => {
  const { U } = CDL;
  const NAMES = ['Vítor', 'Ana', 'Bruno', 'Carla', 'Davi', 'Elisa', 'Fábio', 'Gabi', 'Hugo'];
  const COLORS = ['#3a3a3a', '#d9480f', '#1971c2', '#c2255c', '#2b8a3e', '#7048e8', '#e67700', '#0c8599', '#5f3dc4'];
  const ROOMS = [['Sala', 'na'], ['Cozinha', 'na'], ['Quarto', 'no'], ['Banheiro', 'no'], ['Escritório', 'no'], ['Biblioteca', 'na'], ['Jardim', 'no'], ['Garagem', 'na'], ['Varanda', 'na'], ['Adega', 'na']];
  const SH = '<ellipse cx="52" cy="90" rx="34" ry="6" fill="#000" opacity=".18"/>';
  const OBJ = {
    table: { block: true, a: 'uma mesa', label: 'Mesa', svg: SH + '<rect x="12" y="22" width="76" height="58" rx="6" fill="#8b5a2b"/><rect x="12" y="22" width="76" height="52" rx="6" fill="#b07a45"/><path d="M14 35h72M14 48h72M14 61h72" stroke="#8b5a2b" stroke-width="1.5" opacity=".6"/><rect x="40" y="38" width="20" height="16" rx="3" fill="#f1f3f5" opacity=".85"/><circle cx="25" cy="40" r="5" fill="#e9ecef"/>' },
    plant: { block: true, a: 'uma planta', label: 'Planta', svg: SH + '<circle cx="50" cy="56" r="22" fill="#9c5b31"/><circle cx="50" cy="56" r="17" fill="#5c3a1e"/><path d="M50 56C30 40 26 24 34 14c8 10 14 26 16 42zM50 56c20-16 26-30 18-40-8 10-16 24-18 40zM50 56C28 58 16 52 12 42c12-2 26 4 38 14zM50 56c22 2 34-4 38-14-12-2-26 4-38 14z" fill="#2f9e44"/><path d="M50 56C40 42 40 30 46 20M50 56c8-12 12-22 10-32" stroke="#1b6e2e" stroke-width="2" fill="none"/>' },
    shelf: { block: true, a: 'uma estante', label: 'Estante', svg: SH + '<rect x="10" y="12" width="80" height="74" rx="4" fill="#5c3d22"/><rect x="14" y="16" width="72" height="20" fill="#3d2814"/><rect x="14" y="40" width="72" height="20" fill="#3d2814"/><rect x="14" y="64" width="72" height="18" fill="#3d2814"/><g><rect x="17" y="18" width="7" height="18" fill="#c92a2a"/><rect x="25" y="20" width="6" height="16" fill="#1c7ed6"/><rect x="32" y="18" width="8" height="18" fill="#f08c00"/><rect x="44" y="21" width="6" height="15" fill="#2b8a3e"/><rect x="51" y="18" width="7" height="18" fill="#862e9c"/><rect x="66" y="19" width="9" height="17" fill="#e9ecef"/><rect x="18" y="43" width="9" height="17" fill="#2b8a3e"/><rect x="28" y="42" width="6" height="18" fill="#e8590c"/><rect x="45" y="44" width="8" height="16" fill="#1c7ed6"/><rect x="54" y="42" width="6" height="18" fill="#c92a2a"/><rect x="70" y="43" width="10" height="17" fill="#fab005"/><rect x="20" y="66" width="8" height="16" fill="#1864ab"/><rect x="40" y="67" width="7" height="15" fill="#c2255c"/><rect x="60" y="66" width="12" height="16" fill="#adb5bd"/></g>' },
    chair: { block: false, on: 'numa cadeira', a: 'uma cadeira', label: 'Cadeira', svg: SH + '<rect x="22" y="16" width="56" height="18" rx="7" fill="#7a4b22"/><rect x="18" y="30" width="12" height="44" rx="5" fill="#9a6232"/><rect x="70" y="30" width="12" height="44" rx="5" fill="#9a6232"/><rect x="28" y="32" width="44" height="46" rx="8" fill="#d0864a"/><rect x="33" y="37" width="34" height="36" rx="6" fill="#e39a5c"/>' },
    rug: { block: false, on: 'sobre um tapete', a: 'um tapete', label: 'Tapete', svg: '<rect x="8" y="16" width="84" height="68" rx="3" fill="#a61e4d"/><rect x="15" y="23" width="70" height="54" fill="#c2255c"/><rect x="22" y="30" width="56" height="40" fill="none" stroke="#fcc419" stroke-width="3"/><path d="M50 36l12 14-12 14-12-14z" fill="#fcc419"/><path d="M8 20h-4M8 30h-4M8 40h-4M8 50h-4M8 60h-4M8 70h-4M8 80h-4M92 20h4M92 30h4M92 40h4M92 50h4M92 60h4M92 70h4M92 80h4" stroke="#f3d9fa" stroke-width="2"/>' },
    bed: { block: false, on: 'numa cama', a: 'uma cama', label: 'Cama', svg: SH + '<rect x="16" y="6" width="68" height="86" rx="6" fill="#6b4423"/><rect x="20" y="10" width="60" height="78" rx="5" fill="#f8f9fa"/><rect x="26" y="14" width="22" height="14" rx="5" fill="#fff" stroke="#ced4da"/><rect x="52" y="14" width="22" height="14" rx="5" fill="#fff" stroke="#ced4da"/><rect x="20" y="36" width="60" height="52" rx="4" fill="#4c6ef5"/><path d="M20 44h60" stroke="#364fc7" stroke-width="3"/><path d="M28 56h44M28 66h44M28 76h44" stroke="#5c7cfa" stroke-width="2"/>' }
  };
  const OBJKEYS = Object.keys(OBJ);
  const CASES = ['O relógio parado', 'A xícara fria', 'Luzes apagadas', 'O último brinde', 'Chave perdida', 'A carta rasgada', 'Pegadas na lama', 'O cofre aberto', 'Silêncio no jantar', 'A janela entreaberta', 'Perfume no corredor', 'O piano desafinado', 'Noite de tempestade', 'O retrato torto', 'Vela derretida', 'A herança', 'Bilhete sem assinatura', 'O jardim molhado', 'Sapato trocado', 'Visita inesperada'];
  // floor texture for each kind of room
  const FLOOR = { Sala: 'wood', Cozinha: 'tile', Quarto: 'carpet', Banheiro: 'tile2', 'Escritório': 'wood2', Biblioteca: 'wood2', Jardim: 'grass', Garagem: 'concrete', Varanda: 'stone', Adega: 'brick' };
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

  // ---------- Generation ----------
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
      const rows = U.shuffle(r, U.range(n)); // person p sits in row rows[p]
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
  // Solver: counts solutions (up to limit) that satisfy the rules and the clues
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

  // ---------- Drawing ----------
  const icon = o => `<svg class="obj" viewBox="0 0 100 100" aria-hidden="true">${OBJ[o].svg}</svg>`;
  const token = p => `<span class="tok${p.victim ? ' vic' : ''}" style="--pc:${p.color}">${p.name[0]}</span>`;
  const floorOf = (pz, R) => FLOOR[pz.roomNames[R][0]] || 'wood';
  function boardHTML(pz, st = {}) {
    const { n, room, obj } = pz; let h = `<div class="dt-board" style="--n:${n}">`;
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
      const i = r * n + c, R = room[i]; const cls = ['dc', 'fl-' + floorOf(pz, R)];
      if (!r || room[i - n] !== R) cls.push('bt'); if (r === n - 1 || room[i + n] !== R) cls.push('bb');
      if (!c || room[i - 1] !== R) cls.push('bl'); if (c === n - 1 || room[i + 1] !== R) cls.push('br');
      if (obj[i] && OBJ[obj[i]].block) cls.push('ob');
      if (st.hl && st.hl.includes(i)) cls.push('hl'); if (st.bad && st.bad.has(i)) cls.push('bad'); if (st.drop === i) cls.push('drop');
      const p = st.at ? st.at.indexOf(i) : -1;
      if (st.lines && p < 0 && st.at && st.at.some(j => j >= 0 && (((j / n) | 0) === r || j % n === c))) cls.push('blk');
      if (st.sel != null && st.sel >= 0 && p === st.sel) cls.push('me');
      const nt = st.notes && st.notes[i] && st.notes[i].length ? `<span class="nts">${st.notes[i].map(q => `<i class="${pz.people[q].victim ? 'vic' : ''}" style="--pc:${pz.people[q].color}">${pz.people[q].name[0]}</i>`).join('')}</span>` : '';
      h += `<button type="button" class="${cls.join(' ')}" data-i="${i}" aria-label="linha ${r + 1} coluna ${c + 1}, ${pz.roomNames[R][0]}${obj[i] ? ', ' + OBJ[obj[i]].label : ''}${p >= 0 ? ', ' + pz.people[p].name : ''}">${obj[i] ? icon(obj[i]) : ''}${p >= 0 ? token(pz.people[p]) : st.x && st.x.has(i) ? '<span class="xm">×</span>' : nt}</button>`;
    }
    for (const L of roomLabels(pz)) h += `<span class="rl" style="--x:${L.x};--y:${L.y}">${pz.roomNames[L.R][0]}</span>`;
    if (st.axis) { for (let k = 0; k < n; k++) h += `<span class="axn c" style="--k:${k}">${k + 1}</span><span class="axn r" style="--k:${k}">${k + 1}</span>`; }
    return h + '</div>';
  }
  // where each room name goes: near the top of the room, on its widest horizontal run
  function roomLabels(pz) {
    if (pz._labels) return pz._labels;
    const { n, room } = pz, out = [];
    pz.roomNames.forEach((_, R) => {
      let best = null;
      for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
        if (room[r * n + c] !== R || (c > 0 && room[r * n + c - 1] === R)) continue;
        let e = c; while (e + 1 < n && room[r * n + e + 1] === R) e++;
        const len = e - c + 1, sc = Math.min(len, 3) * 3 - r * .8;
        if (!best || sc > best.sc) best = { sc, x: (c + e + 1) / 2, y: r + .2, R };
      }
      out.push(best);
    });
    return (pz._labels = out);
  }
  function legendHTML(pz) {
    const used = [...new Set(pz.obj.filter(Boolean))];
    return `<div class="dt-lg">${used.map(o => `<figure><span class="lg-ic${OBJ[o].block ? ' ob' : ''}">${icon(o)}</span><figcaption>${OBJ[o].label}<small>${OBJ[o].block ? 'bloqueia a casa' : 'dá para ficar em cima'}</small></figcaption></figure>`).join('')}</div>
      <h4 class="dt-sep"><span>Cômodos</span></h4><div class="dt-lg">${pz.roomNames.map((R, k) => `<figure><span class="lg-fl dc fl-${floorOf(pz, k)}"></span><figcaption>${R[0]}</figcaption></figure>`).join('')}</div>`;
  }

  // ---------- Hints by propagation ----------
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
      { html: '<p><b>Como jogar aqui:</b> toque no <b>cartão</b> de uma pessoa e depois numa casa da planta. No cartão dá para trocar entre <b>Colocar</b> e <b>Anotar</b> (marcar onde ela talvez esteja). Toque numa pessoa já na planta para tirá-la, ou arraste para mudar de lugar.</p><p><b>Segure</b> uma casa para riscar a linha ou a coluna inteira com ×. O botão <b>?</b> acima da planta mostra a legenda dos objetos e todos os controles.</p><p>"Ao lado de" significa casa vizinha na horizontal ou na vertical, nunca na diagonal, e <b>dentro do mesmo cômodo</b>: um objeto do outro lado de uma parede não conta.</p>' }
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

  // ---------- Game ----------
  const RULES = '<ol class="dt-ol"><li>Cada linha e cada coluna tem <b>exatamente uma</b> pessoa, inclusive a vítima.</li><li>Mesa, planta e estante <b>bloqueiam</b> a casa (aparecem hachuradas). Cadeira, tapete e cama podem ser ocupados.</li><li>"Ao lado de" um objeto é a casa vizinha (sem diagonal) <b>no mesmo cômodo</b>: parede no meio não conta. Pistas entre pessoas ("linha acima de…") ignoram paredes.</li><li>O culpado é a <b>única pessoa que estava sozinha com a vítima</b> no mesmo cômodo.</li><li>Com todos no lugar, toque em <b>Acusar</b>.</li></ol>';
  const CONTROLS = '<ol class="dt-ol"><li>Toque no cartão de uma pessoa: <b>Colocar</b> fica ativo. No cartão, troque para <b>Anotar</b> ou toque de novo para cancelar.</li><li><b>Colocar:</b> toque numa casa para posicionar (as anotações dela somem). Toque numa pessoa já na planta para tirá-la.</li><li><b>Anotar:</b> toque nas casas para marcar onde a pessoa <i>talvez</i> esteja. Toque de novo para apagar.</li><li><b>Segure</b> uma casa para marcar × na linha ou na coluna inteira.</li><li><b>Arraste</b> uma pessoa da planta para movê-la, ou para trocar de lugar com outra.</li><li>Toque numa pista para riscá-la quando já tiver usado.</li></ol>';
  function play(el, pz, ctx) {
    const P = pz.people.length, n = pz.n; let at = Array(P).fill(-1), xs = new Set(), notes = {}, selP = -1, mode = 'place', hist = [], struck = new Set(), hl = null, accusing = false, xMode = false, lines = true, drop = -1;
    const title = CASES[U.hashStr(pz.pos.join(',') + pz.texts.join('')) % CASES.length];
    el.board.innerHTML = `<div class="dt-top"><h3 class="dt-title">${title}</h3><button type="button" class="dt-q" aria-label="Como jogar">?</button></div><div class="dt-wrap"></div>
      <div class="dt-tools"><button type="button" class="tl" data-t="x" aria-pressed="false" title="Marcar ×"><b>×</b><span>Marcar</span></button><button type="button" class="tl" data-t="lines" aria-pressed="true" title="Hachurar linhas e colunas ocupadas"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="3" fill="currentColor"/></svg><span>Linhas</span></button><button type="button" class="tl" data-t="leg" title="Legenda"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1" fill="currentColor"/><rect x="14" y="3" width="7" height="7" rx="1" fill="none" stroke="currentColor" stroke-width="2"/><rect x="3" y="14" width="7" height="7" rx="1" fill="none" stroke="currentColor" stroke-width="2"/><rect x="14" y="14" width="7" height="7" rx="1" fill="currentColor"/></svg><span>Legenda</span></button><button type="button" class="btn pri dt-acc" data-t="acc" disabled>Acusar</button></div>
      <dialog class="dt-dlg"><div class="dlg-h"><h3>Como jogar</h3><button type="button" class="dlg-x" aria-label="Fechar">×</button></div><div class="seg dlg-tabs" role="tablist"><button type="button" data-tab="leg" role="tab">Legenda</button><button type="button" data-tab="rules" role="tab">Regras</button><button type="button" data-tab="ctl" role="tab">Controles</button></div><div class="dlg-b"></div></dialog>`;
    el.side.innerHTML = `<p class="small muted dt-help"></p><div class="dt-cards"></div>`;
    const wrap = el.board.querySelector('.dt-wrap'), cards = el.side.querySelector('.dt-cards'), help = el.side.querySelector('.dt-help');
    const dlg = el.board.querySelector('.dt-dlg'), dlgB = dlg.querySelector('.dlg-b'), accBtn = el.board.querySelector('.dt-acc');
    const snap = () => { hist.push({ at: at.slice(), xs: new Set(xs), notes: JSON.parse(JSON.stringify(notes)) }); if (hist.length > 200) hist.shift(); };
    // clues grouped by person (general ones apart), without repeating the name at the start
    const groups = pz.people.map(() => []), general = [];
    pz.clues.forEach((k, idx) => (k.p != null ? groups[k.p] : general).push(idx));
    const short = (idx, p) => { const t = pz.texts[idx], nm = p != null ? pz.people[p].name + ' ' : ''; return nm && t.startsWith(nm) ? t[nm.length].toUpperCase() + t.slice(nm.length + 1) : t; };
    function openHelp(tab) {
      const T = { leg: legendHTML(pz), rules: RULES, ctl: CONTROLS };
      dlgB.innerHTML = T[tab]; dlg.querySelectorAll('[data-tab]').forEach(b => { b.classList.toggle('on', b.dataset.tab === tab); b.setAttribute('aria-selected', b.dataset.tab === tab); });
      if (!dlg.open) dlg.showModal ? dlg.showModal() : dlg.setAttribute('open', '');
    }
    dlg.addEventListener('click', e => { const t = e.target.closest('[data-tab]'); if (t) return openHelp(t.dataset.tab); if (e.target.closest('.dlg-x') || e.target === dlg) dlg.close ? dlg.close() : dlg.removeAttribute('open'); });
    el.board.querySelector('.dt-q').onclick = () => openHelp('ctl');
    function placeP(p, i) {
      const old = at.indexOf(i); if (old >= 0) at[old] = -1;
      at[p] = i; xs.delete(i); delete notes[i];
      for (const k in notes) { notes[k] = notes[k].filter(q => q !== p); if (!notes[k].length) delete notes[k]; }
    }
    function conflicts() {
      const bad = new Set();
      at.forEach((i, p) => at.forEach((j, q) => { if (p < q && i >= 0 && j >= 0 && (((i / n) | 0) === ((j / n) | 0) || i % n === j % n)) { bad.add(i); bad.add(j); } }));
      return bad;
    }
    const where = i => `linha ${((i / n) | 0) + 1}, coluna ${i % n + 1}`;
    function render() {
      wrap.innerHTML = boardHTML(pz, { at, x: xs, notes, hl, bad: conflicts(), lines, sel: selP, drop, axis: pz.clues.some(k => k.t === 'row' || k.t === 'col') });
      cards.innerHTML = pz.people.map((p, k) => `<section class="pcard${selP === k ? ' sel' : ''}${at[k] >= 0 ? ' placed' : ''}" style="--pc:${p.color}">
        <button type="button" class="pc-h" data-p="${k}" aria-pressed="${selP === k}">${token(p)}<span class="pc-n">${p.name}${p.victim ? ' <em>vítima</em>' : ''}${selP === k ? ` · ${mode === 'note' ? 'Anotando' : 'Colocando'}` : ''}</span><span class="pc-s">${at[k] >= 0 ? '✓ ' + where(at[k]) : ''}</span></button>
        ${groups[k].length ? `<ul class="pc-c">${groups[k].map(idx => `<li data-k="${idx}" class="${struck.has(idx) ? 'done' : ''}">${U.esc(short(idx, k))}</li>`).join('')}</ul>` : `<p class="pc-none">Sem pista própria.</p>`}
        ${selP === k ? `<div class="pc-m"><button type="button" class="${mode === 'place' ? 'on' : ''}" data-m="place">Colocar</button><button type="button" class="${mode === 'note' ? 'on' : ''}" data-m="note">Anotar</button></div>` : ''}</section>`).join('')
        + (general.length ? `<section class="pcard gen"><div class="pc-h"><span class="pc-n">Pistas gerais</span></div><ul class="pc-c">${general.map(idx => `<li data-k="${idx}" class="${struck.has(idx) ? 'done' : ''}">${U.esc(pz.texts[idx])}</li>`).join('')}</ul></section>` : '');
      const tx = el.board.querySelector('[data-t=x]'), tlns = el.board.querySelector('[data-t=lines]');
      tx.classList.toggle('on', xMode); tx.setAttribute('aria-pressed', xMode); tlns.classList.toggle('on', lines); tlns.setAttribute('aria-pressed', lines);
      accBtn.disabled = at.some(v => v < 0);
      const nm = selP >= 0 ? `<b>${pz.people[selP].name}</b>` : '';
      help.innerHTML = xMode ? 'Marcar ×: toque nas casas para riscar ou desmarcar.'
        : selP < 0 ? 'Toque no cartão de uma pessoa e depois numa casa da planta.'
        : mode === 'note' ? `Anotar: toque nas casas onde ${nm} talvez esteja.` : `Toque numa casa para colocar ${nm}.`;
    }
    cards.addEventListener('click', e => {
      const m = e.target.closest('[data-m]'); if (m) { mode = m.dataset.m; render(); return; }
      const li = e.target.closest('li[data-k]'); if (li) { const k = +li.dataset.k; struck.has(k) ? struck.delete(k) : struck.add(k); render(); ctx.save(); return; }
      const h = e.target.closest('[data-p]'); if (!h) return; const k = +h.dataset.p;
      if (selP === k) selP = -1; else { selP = k; mode = 'place'; } xMode = false; render();
    });
    el.board.querySelector('.dt-tools').addEventListener('click', e => {
      const b = e.target.closest('[data-t]'); if (!b) return; const t = b.dataset.t;
      if (t === 'x') { xMode = !xMode; if (xMode) selP = -1; }
      if (t === 'lines') lines = !lines;
      if (t === 'leg') return openHelp('leg');
      if (t === 'acc') return tryAccuse();
      render();
    });
    // tap, long-press (marks a row/column) and drag (moves a person)
    let press = null, suppress = false;
    const cellAt = (x, y) => { const e = document.elementFromPoint(x, y); const c = e && e.closest && e.closest('.dc[data-i]'); return c && wrap.contains(c) ? +c.dataset.i : -1; };
    wrap.addEventListener('pointerdown', e => {
      const c = e.target.closest('[data-i]'); if (!c || e.button > 0) return; const i = +c.dataset.i;
      press = { i, x: e.clientX, y: e.clientY, p: at.indexOf(i), drag: false, ghost: null };
      press.timer = setTimeout(() => { if (press && !press.drag) { suppress = true; lineMenu(press.i); press = null; } }, 520);
    });
    wrap.addEventListener('pointermove', e => {
      if (!press) return; const d = Math.hypot(e.clientX - press.x, e.clientY - press.y);
      if (!press.drag && d > 10) { clearTimeout(press.timer); if (press.p < 0) { press = null; return; } press.drag = true; wrap.setPointerCapture && wrap.setPointerCapture(e.pointerId); press.ghost = document.createElement('div'); press.ghost.className = 'dt-ghost'; press.ghost.innerHTML = token(pz.people[press.p]); document.body.appendChild(press.ghost); }
      if (press.drag) { e.preventDefault(); press.ghost.style.left = e.clientX + 'px'; press.ghost.style.top = e.clientY + 'px'; const j = cellAt(e.clientX, e.clientY); if (j !== drop) { drop = j; render(); } }
    });
    const endPress = e => {
      if (!press) return; clearTimeout(press.timer);
      if (press.drag) {
        suppress = true; press.ghost.remove(); const j = cellAt(e.clientX, e.clientY), p = press.p; drop = -1;
        if (j >= 0 && j !== press.i) {
          if (pz.obj[j] && OBJ[pz.obj[j]].block) ctx.say(`Ninguém pode ficar em cima de ${OBJ[pz.obj[j]].a}.`);
          else { snap(); const q = at.indexOf(j); if (q >= 0) at[q] = press.i; at[p] = j; xs.delete(j); delete notes[j]; ctx.save(); }
        }
        render(); check();
      }
      press = null;
    };
    wrap.addEventListener('pointerup', endPress); wrap.addEventListener('pointercancel', e => { if (press) { clearTimeout(press.timer); if (press.ghost) press.ghost.remove(); press = null; drop = -1; render(); } });
    wrap.addEventListener('contextmenu', e => e.preventDefault());
    function lineMenu(i) {
      const r = (i / n) | 0, c = i % n; hl = U.range(n).map(k => r * n + k).concat(U.range(n).map(k => k * n + c)); render();
      const toggle = cells => { snap(); const free = cells.filter(j => at.indexOf(j) < 0 && !(pz.obj[j] && OBJ[pz.obj[j]].block)); const all = free.every(j => xs.has(j)); free.forEach(j => all ? xs.delete(j) : xs.add(j)); hl = null; render(); ctx.save(); ctx.say(''); };
      ctx.say(`<p>Marcar × em toda a linha ${r + 1} ou coluna ${c + 1}? (Tocar de novo desmarca.)</p>`, [
        { label: `Linha ${r + 1}`, fn: () => toggle(U.range(n).map(k => r * n + k)) },
        { label: `Coluna ${c + 1}`, fn: () => toggle(U.range(n).map(k => k * n + c)) },
        { label: 'Cancelar', fn: () => { hl = null; render(); ctx.say(''); } }]);
    }
    wrap.addEventListener('click', e => {
      if (suppress) { suppress = false; return; }
      const b = e.target.closest('[data-i]'); if (!b) return; const i = +b.dataset.i; hl = null;
      const here = at.indexOf(i);
      if (here >= 0) { snap(); at[here] = -1; render(); ctx.save(); return; }
      if (xMode) { snap(); xs.has(i) ? xs.delete(i) : xs.add(i); render(); ctx.save(); return; }
      if (selP < 0) { ctx.say('Escolha primeiro uma pessoa nos cartões.'); return; }
      if (pz.obj[i] && OBJ[pz.obj[i]].block) { ctx.say(`Ninguém pode ficar em cima de ${OBJ[pz.obj[i]].a}.`); return; }
      snap();
      if (mode === 'note') {
        const L = notes[i] || []; notes[i] = L.includes(selP) ? L.filter(q => q !== selP) : [...L, selP].sort((a, b) => a - b);
        if (!notes[i].length) delete notes[i]; xs.delete(i); render(); ctx.save(); return;
      }
      placeP(selP, i);
      // move on to the next person not yet placed on the plan
      const nx = U.range(P).map(k => (selP + 1 + k) % P).find(k => at[k] < 0); selP = nx ?? -1; mode = 'place';
      render(); ctx.save(); check();
    });
    function check() {
      if (at.some(v => v < 0)) return;
      if (at.some((v, k) => v !== pz.pos[k])) { ctx.say('Todo mundo está na planta, mas algo não bate com as pistas. Confira linhas, colunas e cômodos.'); return; }
      ctx.say('<p>Todos no lugar certo! Agora toque em <b>Acusar</b>.</p>', [{ label: 'Acusar', fn: tryAccuse }]);
    }
    function tryAccuse() {
      if (at.some(v => v < 0)) return;
      if (at.some((v, k) => v !== pz.pos[k])) return check();
      accuse();
    }
    function accuse() {
      if (accusing) return; accusing = true;
      ctx.say(`<p><b>Quem é o culpado?</b> É a única pessoa sozinha com ${pz.people[0].name} no mesmo cômodo.</p>`, pz.people.filter(p => !p.victim).map((p, k) => ({
        label: p.name, fn: () => {
          const idx = k + 1; accusing = false;
          if (idx === pz.murderer) { const R = pz.roomNames[pz.room[pz.pos[0]]]; ctx.say(`<p><b>${p.name}</b> estava sozinho(a) com ${pz.people[0].name} ${R[1]} ${R[0]}. Caso encerrado.</p>`); ctx.solved(); }
          else { ctx.mistake(); ctx.say(`Não foi ${p.name}. Procure quem divide o cômodo com a vítima.`); setTimeout(accuse, 1600); }
        }
      })));
    }
    function hint() {
      ctx.assist();
      const wrongP = at.findIndex((v, k) => v >= 0 && v !== pz.pos[k]);
      if (wrongP >= 0) { hl = [at[wrongP]]; render(); return ctx.say(`${pz.people[wrongP].name} não está no lugar certo.`, [{ label: 'Tirar', fn: () => { snap(); at[wrongP] = -1; hl = null; render(); ctx.say(''); ctx.save(); } }]); }
      const { dom, why } = deduce(pz, at);
      const cand = U.range(P).filter(p => at[p] < 0);
      if (!cand.length) { const k = pz.murderer, R = pz.roomNames[pz.room[pz.pos[0]]]; hl = [pz.pos[0], pz.pos[k]]; render(); return ctx.say(`<p>Olhe ${R[1]} ${R[0]}, onde está ${pz.people[0].name}: só mais uma pessoa está lá.</p>`, [{ label: 'Acusar', fn: accuse }]); }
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
      ctx.say(`<p><b>${pz.people[q].name}</b> só pode estar numa das ${hl.length} casas destacadas. Teste cada uma: alguma deixa outra pessoa sem lugar?</p>`, [{ label: 'Revelar posição', fn: () => { snap(); placeP(q, pz.pos[q]); hl = null; render(); ctx.save(); ctx.say(''); check(); } }]);
    }
    render();
    return {
      wrong: () => at.filter((v, k) => v >= 0 && v !== pz.pos[k]).length,
      hint, undo() { const h = hist.pop(); if (h) { at = h.at; xs = h.xs; notes = h.notes || {}; hl = null; render(); ctx.save(); } },
      restart() { at = Array(P).fill(-1); xs = new Set(); notes = {}; struck = new Set(); hist = []; hl = null; selP = -1; mode = 'place'; xMode = false; render(); },
      getState: () => ({ at, xs: [...xs], st: [...struck], nt: notes }), setState(s) { if (s && s.at) { at = s.at; xs = new Set(s.xs); struck = new Set(s.st); notes = s.nt || {}; render(); } },
      destroy() { if (dlg.open && dlg.close) dlg.close(); document.querySelectorAll('.dt-ghost').forEach(g => g.remove()); }
    };
  }

  const thumb = '<svg viewBox="0 0 90 90" aria-hidden="true"><rect x="2" y="2" width="86" height="86" fill="none" stroke="currentColor" stroke-width="3"/><path d="M2 46h44V2M46 46v42M46 60h42" stroke="currentColor" stroke-width="3" fill="none"/><rect x="2" y="2" width="44" height="44" fill="var(--hl)" opacity=".55"/><circle cx="24" cy="24" r="9" fill="currentColor"/><text x="24" y="28" font-size="11" font-weight="800" text-anchor="middle" fill="var(--bg)">V</text><circle cx="68" cy="24" r="9" fill="none" stroke="currentColor" stroke-width="2.5"/><text x="68" y="28" font-size="11" font-weight="800" text-anchor="middle" fill="currentColor">?</text><rect x="12" y="56" width="22" height="16" rx="3" fill="currentColor" opacity=".35"/><circle cx="72" cy="76" r="7" fill="currentColor" opacity=".35"/></svg>';

  // exercises (CDL.drill): on these lesson pages the player does the step instead of reading it
  for (const [id, p, t] of [
    ['regras', 0, { ask: 'Ana (A) já está na planta. A casa ▦ é uma mesa. Toque em todas as casas onde Bruno ainda pode estar.', cols: 3, cells: [{ v: 'A', c: 'blk' }, '', '', '', { v: '▦', c: 'mute' }, '', '', '', ''], pick: [5, 7, 8], mark: 'B',
      no: i => i === 0 ? 'Essa é a Ana.' : i === 4 ? 'Ninguém fica em cima de uma mesa.' : i < 3 ? 'A linha 1 já tem a Ana: cada linha tem uma pessoa só.' : 'A coluna 1 já tem a Ana: cada coluna tem uma pessoa só.',
      ok: 'Ana ocupa a linha 1 e a coluna 1: 4 casas a menos. Das 4 que sobram, a do meio é mesa. Bruno pode estar em 3 casas.' }],
    ['relativas', 0, { ask: '<b>Ana está numa linha acima de Bruno.</b> Em qual linha Ana com certeza NÃO está?', opts: ['Na última linha', 'Na primeira linha', 'Ela pode estar em qualquer uma'], ans: 0,
      why: ['', 'Na primeira linha ela fica acima de todo mundo: pode.', 'Na última linha não há linha abaixo dela para o Bruno.'],
      ok: 'Se Ana estivesse na última linha, Bruno não teria linha abaixo dela. Do mesmo jeito, Bruno nunca está na primeira linha. Risque essas casas.' }]
  ]) LESSONS.find(L => L.id === id).pages[p].try = t;
  CDL.register({
    id: 'detetive', ver: 2, name: 'Detetive', tagline: 'Descubra onde cada um estava e quem é o culpado.', win: 'Você vence quando põe cada pessoa no seu lugar e acusa o culpado: a única pessoa sozinha com a vítima.', accent: 'dt', thumb,
    tiers: TIERS, lessons: LESSONS, generate, play, _test: { generate, solve }
  });
})();
