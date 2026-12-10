// Setas (arrows): tap an arrow to slide it out the way it points; it only leaves if the path to the edge is clear
(() => {
  const { U } = CDL;
  const TIERS = [
    { name: 'Iniciante', desc: 'Grade 6×7.', w: 6, h: 7, len: 6, lives: 3, lesson: 'regras' },
    { name: 'Fácil', desc: 'Grade 8×10.', w: 8, h: 10, len: 10, lives: 3, lesson: 'borda' },
    { name: 'Médio', desc: 'Grade 10×13, setas que serpenteiam.', w: 10, h: 13, len: 15, lives: 3, lesson: 'cadeia' },
    { name: 'Difícil', desc: 'Grade 13×16, labirinto cheio.', w: 13, h: 16, len: 22, lives: 3, lesson: 'cadeia' },
    { name: 'Mestre', desc: 'Grade 16×20, setas enormes.', w: 16, h: 20, len: 30, lives: 2, lesson: 'mestre' }
  ];
  const D = [[-1, 0], [0, 1], [1, 0], [0, -1]]; // up, right, down, left
  const STYLES = ['reto', 'serpente', 'serpente', 'caracol', 'caracol', 'caracol'];
  const stepper = (w, h) => (i, k) => { const y = ((i / w) | 0) + D[k][0], x = i % w + D[k][1]; return y < 0 || x < 0 || y >= h || x >= w ? -1 : y * w + x; };
  const ray = (w, h, i, d) => { const o = [], st = stepper(w, h); let c = st(i, d); while (c >= 0) { o.push(c); c = st(c, d); } return o; };
  function generate(t, r) {
    const T = TIERS[t], { w, h } = T, N = w * h, step = stepper(w, h);
    const nbs = i => [0, 1, 2, 3].map(k => step(i, k)).filter(j => j >= 0);
    const dirOf = (from, to) => [0, 1, 2, 3].find(k => step(from, k) === to);
    let best = null;
    for (let att = 0; att < 40 && !(att >= 8 && best && best.ones === 0); att++) { // a board with one-cell arrows is only a last resort
      // 1) split the whole grid into paths (snakes, spirals, straight lines)
      const own = new Int16Array(N).fill(-1); let paths = [];
      const freeN = i => nbs(i).filter(j => own[j] < 0).length;
      for (;;) {
        let start = -1, bestF = 9;
        for (const i of U.shuffle(r, U.range(N))) if (own[i] < 0) { const f = freeN(i); if (f < bestF) { bestF = f; start = i; if (f <= 1) break; } }
        if (start < 0) break;
        const id = paths.length, P = [start]; own[start] = id;
        const want = 2 + Math.floor((T.len - 1) * r() ** 2);
        const style = U.pick(r, STYLES); let dir = U.int(r, 4), run = 0, seg = 1 + U.int(r, 3), side = r() < .5 ? 1 : 3, turns = 0;
        while (P.length < want) {
          const tail = P[P.length - 1];
          const cand = [0, 1, 2, 3].filter(k => { const j = step(tail, k); return j >= 0 && own[j] < 0; });
          if (!cand.length) break;
          // do not leave isolated cells behind
          const lonely = cand.filter(k => freeN(step(tail, k)) === 0);
          let k;
          if (lonely.length) k = lonely[0];
          else {
            const L = (dir + side) % 4, Rt = (dir + 4 - side) % 4;
            const pref = style === 'reto' ? (r() < .8 ? [dir, L, Rt] : [L, Rt, dir]) : run >= seg ? [L, dir, Rt] : [dir, L, Rt];
            k = pref.find(x => cand.includes(x)); if (k == null) k = U.pick(r, cand);
          }
          if (k !== dir) { turns++; run = 0; if (style === 'serpente' && k === (dir + side) % 4) { side = 4 - side; seg = 1 + U.int(r, 4); } if (style === 'caracol' && turns % 2 === 0) seg++; } else run++;
          dir = k; const j = step(tail, k); P.push(j); own[j] = id;
          if (lonely.length) break;
        }
        paths.push(P);
      }
      // loose cells: attach them to the end of a neighbouring path when possible
      paths.forEach((P, id) => {
        if (P.length !== 1) return; const c = P[0];
        for (const j of nbs(c)) { const Q = paths[own[j]]; if (Q.length < 2) continue; if (Q[Q.length - 1] === j) { Q.push(c); own[c] = own[j]; P.length = 0; return; } if (Q[0] === j) { Q.unshift(c); own[c] = own[j]; P.length = 0; return; } }
      });
      paths = paths.filter(P => P.length);
      // 2) simulate solving: pick each arrow's direction at the moment it can leave; split the stuck ones
      let alive = paths.map(P => P.slice()); const done = [];
      const owner = new Int16Array(N).fill(-1); alive.forEach((P, k) => P.forEach(i => owner[i] = k));
      const gone = new Uint8Array(N);
      let guard = 0, okAll = true;
      while (alive.some(Boolean)) {
        if (guard++ > 4000) { okAll = false; break; }
        let pick = null;
        alive.forEach((P, k) => {
          if (!P) return;
          const opts = P.length === 1 ? [0, 1, 2, 3].map(d => ({ head: P[0], body: P, d })) : [{ head: P[P.length - 1], body: P.slice().reverse(), d: dirOf(P[P.length - 2], P[P.length - 1]) }, { head: P[0], body: P.slice(), d: dirOf(P[1], P[0]) }];
          for (const o of opts) {
            const rr = ray(w, h, o.head, o.d); if (rr.some(i => owner[i] >= 0)) continue;
            const sc = rr.filter(i => gone[i]).length + r() * .5;
            if (!pick || sc > pick.sc) pick = { k, o, sc };
          }
        });
        if (pick) {
          const { k, o } = pick; done.push({ cells: o.body, d: o.d }); for (const i of o.body) { owner[i] = -1; gone[i] = 1; } alive[k] = null; continue;
        }
        // nobody can leave: split the longest arrow in two
        let kk = -1; alive.forEach((P, k) => { if (P && P.length >= 2 && (kk < 0 || P.length > alive[kk].length)) kk = k; });
        if (kk < 0) { okAll = false; break; }
        const P = alive[kk], cut = P.length >= 4 ? 2 + U.int(r, P.length - 3) : 1 + U.int(r, P.length - 1); // avoid one-cell pieces
        alive[kk] = P.slice(0, cut); alive.push(P.slice(cut)); alive[alive.length - 1].forEach(i => owner[i] = alive.length - 1);
      }
      if (!okAll) continue;
      // exit order is the reverse of construction: the first to leave is the last in the list
      const cand = { w, h, arrows: done.reverse(), lives: T.lives, filled: 1 };
      cand.depth = layers(cand);
      const L = cand.arrows.map(a => a.cells.length), ones = L.filter(x => x === 1).length;
      const sc = cand.depth * 2 - ones * 1000 + Math.min(...[L.length, N / 3]) * .1;
      if (!best || sc > best.sc) best = { ...cand, sc, ones };
    }
    delete best.sc; delete best.ones;
    return best;
  }
  // arrows that can leave right now
  function free(pz, gone) {
    const { w, h } = pz, own = new Int16Array(w * h).fill(-1);
    pz.arrows.forEach((a, k) => { if (!gone.has(k)) for (const i of a.cells) own[i] = k; });
    return pz.arrows.map((a, k) => !gone.has(k) && ray(w, h, a.cells[0], a.d).every(i => own[i] < 0));
  }
  // dependency depth (how many "layers" until everything is free)
  function layers(pz) { const gone = new Set(); let L = 0; while (gone.size < pz.arrows.length) { const f = free(pz, gone); if (!f.some(Boolean)) return 999; f.forEach((ok, k) => ok && gone.add(k)); L++; } return L; }

  function svg(pz, gone, opt = {}) {
    const { w, h } = pz, s = 10; let o = `<svg viewBox="-2 -2 ${w * s + 4} ${h * s + 4}" class="ar-svg">`;
    if (opt.grid) { let g = ''; for (let x = 0; x <= w; x++) g += `M${x * s} 0V${h * s}`; for (let y = 0; y <= h; y++) g += `M0 ${y * s}H${w * s}`; o += `<path d="${g}" class="grid"/>`; }
    pz.arrows.forEach((a, k) => {
      if ((gone.has(k) && opt.anim !== k) || (opt.skip && opt.skip.has(k))) return;
      const pts = a.cells.slice().reverse().map(i => [(i % w + .5) * s, (((i / w) | 0) + .5) * s]);
      const [hx, hy] = pts[pts.length - 1], [dy, dx] = D[a.d];
      const tip = [hx + dx * s * .42, hy + dy * s * .42], base = [tip[0] - dx * s * .32, tip[1] - dy * s * .32], hw = s * .2;
      const head = `${tip[0]},${tip[1]} ${base[0] - dy * hw},${base[1] + dx * hw} ${base[0] + dy * hw},${base[1] - dx * hw}`;
      const pl = pts.concat([base]).map(p => p.map(v => +v.toFixed(2)).join(',')).join(' ');
      const cls = ['arw']; if (opt.hl === k) cls.push('hl'); if (opt.bad === k) cls.push('bad'); if (opt.anim === k) cls.push('out');
      o += `<g class="${cls.join(' ')}" data-k="${k}" style="--dx:${dx * (w + 2) * s}px;--dy:${dy * (h + 2) * s}px"><polyline class="hit" points="${pl}"/><polyline class="ln" points="${pl}"/><polygon points="${head}"/></g>`;
    });
    return o + '</svg>';
  }
  const LESSONS = [
    { id: 'regras', title: 'As regras', tier: 0, pages: [
      { html: '<p>Cada seta sai do tabuleiro <b>na direção da ponta</b>, levando o corpo junto. Toque numa seta para soltá-la.</p><p>Ela só consegue sair se não houver <b>nenhuma outra seta</b> na linha reta entre a ponta e a borda. Se estiver bloqueada, ela bate e você perde uma vida.</p><p>Esvazie o tabuleiro sem perder todas as vidas. Cada batida conta como erro. ' + CDL.ruleText.starsShort() + '</p>' }
    ] },
    { id: 'borda', title: 'Olhe a linha da ponta', tier: 1, pages: [
      { html: '<p>Antes de tocar, siga com os olhos a linha reta que sai da ponta da seta até a borda. Se ela cruza o corpo de qualquer outra seta, ainda não é a hora.</p><p>As setas na borda apontando para fora estão sempre livres: comece por elas.</p><p>O corpo não importa para a própria seta, só a linha à frente da ponta.</p>' }
    ] },
    { id: 'cadeia', title: 'Cadeias de bloqueio', tier: 2, pages: [
      { html: '<p>Uma seta bloqueada pode depender de outra, que depende de outra… Encontre a seta que bloqueia e pergunte: o que bloqueia <b>ela</b>?</p><p>Siga a cadeia até achar uma seta livre. Soltando-a, a cadeia toda se abre em sequência.</p><p>Cuidado com setas que dobram: o corpo delas pode atravessar a linha de várias outras ao mesmo tempo. Soltá-las costuma liberar muita coisa.</p>' }
    ] },
    { id: 'mestre', title: 'Calma no tabuleiro cheio', tier: 4, pages: [
      { html: '<p>No Mestre há só duas vidas. Não existe ordem "errada" entre setas livres: soltar uma nunca prende outra. O único risco é tocar numa seta bloqueada.</p><p>Então o segredo é conferir sempre a linha da ponta antes de tocar. Na dúvida, solte primeiro as que têm certeza, porque cada uma que sai abre espaço.</p>' }
    ] }
  ];

  function play(el, pz, ctx) {
    let gone = new Set(), lives = pz.lives, errors = 0, hist = [], hl = -1, bad = -1, anim = -1, busy = false; const moving = new Set();
    let grid = !!CDL.Store.get('ar:grid', false);
    el.board.innerHTML = `<div class="ar-board" style="aspect-ratio:${pz.w + .4}/${pz.h + .4};width:min(var(--bw2), calc(74vh * ${(pz.w + .4) / (pz.h + .4)}))"></div>`;
    el.side.innerHTML = '<p class="ar-lives" aria-live="polite"></p><p class="muted small">Toque numa seta para soltá-la. Ela só sai se a linha em frente à ponta estiver livre até a borda.</p><div class="row-btns"><button type="button" class="btn tog" data-a="grid" aria-pressed="false">Mostrar grade</button></div>';
    const box0 = el.board.firstChild; box0.innerHTML = `<div class="ar-st"></div><svg class="ar-fx" viewBox="-2 -2 ${pz.w * 10 + 4} ${pz.h * 10 + 4}" aria-hidden="true"></svg>`;
    const box = box0.querySelector('.ar-st'), fx = box0.querySelector('.ar-fx'), livesEl = el.side.querySelector('.ar-lives'), gb = el.side.querySelector('[data-a=grid]');
    const syncGrid = () => { gb.classList.toggle('on', grid); gb.setAttribute('aria-pressed', grid); };
    gb.onclick = () => { grid = !grid; CDL.Store.set('ar:grid', grid); syncGrid(); render(); }; syncGrid();
    function render() {
      box.innerHTML = svg(pz, gone, { hl, bad, anim, grid, skip: moving });
      livesEl.innerHTML = `Vidas: ${'<b class="heart">♥</b>'.repeat(lives)}${'<b class="heart off">♥</b>'.repeat(Math.max(0, pz.lives - lives))} · ${pz.arrows.length - gone.size} setas restantes`;
    }
    // a tap releases on pointerdown: the board is redrawn when another arrow finishes leaving, and a click whose
    // target was redrawn between press and lift never fires, so a quick second tap would be lost. Keyboard and
    // other synthetic clicks (detail 0) still go through click.
    box.addEventListener('pointerdown', e => {
      if (e.button) return; const g = e.target.closest('[data-k]'); if (g) release(+g.dataset.k);
    });
    box.addEventListener('click', e => {
      if (e.detail) return; const g = e.target.closest('[data-k]'); if (g) release(+g.dataset.k);
    });
    // ---------- animation: the arrow travels along its own path (the body follows the head) ----------
    const S = 10, reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    function geom(k) {
      const a = pz.arrows[k], { w, h } = pz;
      const pts = a.cells.slice().reverse().map(i => [(i % w + .5) * S, (((i / w) | 0) + .5) * S]);
      const [dy, dx] = D[a.d], hd = pts[pts.length - 1], far = (w + h + 4) * S;
      const full = pts.concat([[hd[0] + dx * far, hd[1] + dy * far]]);
      return { full, B: (pts.length - 1) * S + .42 * S, n: pts.length };
    }
    function pointAt(full, dist) {
      for (let i = 1; i < full.length; i++) {
        const [ax, ay] = full[i - 1], [bx, by] = full[i], L = Math.hypot(bx - ax, by - ay);
        if (dist <= L || i === full.length - 1) { const ux = (bx - ax) / L, uy = (by - ay) / L; return [ax + ux * dist, ay + uy * dist, ux, uy]; }
        dist -= L;
      }
    }
    function run(k, travel, bump, done) {
      if (reduce) return done();
      const G = geom(k), NS = 'http://www.w3.org/2000/svg';
      const g = document.createElementNS(NS, 'g'); g.setAttribute('class', 'arw fx' + (bump ? ' bad' : ''));
      const ln = document.createElementNS(NS, 'polyline'), hd = document.createElementNS(NS, 'polygon');
      ln.setAttribute('class', 'ln'); ln.setAttribute('points', G.full.map(p => p.join(',')).join(' '));
      ln.setAttribute('stroke-dasharray', `${G.B - .32 * S} 99999`);
      g.append(ln, hd); fx.appendChild(g);
      const dur = bump ? 420 : Math.min(800, 180 + travel / S * 28), t0 = performance.now();
      const frame = now => {
        const p = Math.min(1, (now - t0) / dur);
        // success: accelerate out; mistake: move until touching the blocker, then come back
        const e = bump ? (p < .45 ? (p / .45) ** 2 : 1 - ((p - .45) / .55) ** .7 * 1) : p * p * (1.4 - .4 * p);
        const tip = G.B + travel * Math.max(0, e);
        ln.setAttribute('stroke-dashoffset', -(tip - G.B));
        const [x, y, ux, uy] = pointAt(G.full, tip), bx = x - ux * .32 * S, by = y - uy * .32 * S, hw = .2 * S;
        hd.setAttribute('points', `${x},${y} ${bx - uy * hw},${by + ux * hw} ${bx + uy * hw},${by - ux * hw}`);
        if (p < 1) requestAnimationFrame(frame); else { g.remove(); done(); }
      };
      requestAnimationFrame(frame);
    }
    function blocker(k) {
      const { w, h } = pz, own = new Int16Array(w * h).fill(-1);
      pz.arrows.forEach((a, q) => { if (!gone.has(q)) for (const i of a.cells) own[i] = q; });
      const rr = ray(w, h, pz.arrows[k].cells[0], pz.arrows[k].d), j = rr.findIndex(i => own[i] >= 0);
      return { j, q: own[rr[j]], len: rr.length };
    }
    function release(k) {
      if (lives <= 0 || !pz.arrows[k] || gone.has(k) || moving.has(k)) return;
      hl = -1;
      if (free(pz, gone)[k]) {
        const len = ray(pz.w, pz.h, pz.arrows[k].cells[0], pz.arrows[k].d).length;
        hist.push(new Set(gone)); gone.add(k); moving.add(k); render(); ctx.save();
        run(k, (len + 1) * S + geom(k).B + S, false, () => { moving.delete(k); render(); if (gone.size === pz.arrows.length && !moving.size) ctx.solved(); });
      } else {
        const bl = blocker(k);
        lives--; errors++; ctx.mistake(); moving.add(k); bad = bl.q; render(); ctx.save();
        run(k, (bl.j + .08) * S, true, () => { moving.delete(k); bad = -1; render(); });
        if (lives <= 0) { ctx.spoil(); outOfLives(); }
        else ctx.say('Bateu: tem outra seta na frente da ponta. −1 vida.');
      }
    }
    function hint() {
      if (lives <= 0) return; ctx.assist();
      const f = free(pz, gone);
      // prefer a free arrow whose exit frees another one
      let pickK = -1, bestGain = -1;
      f.forEach((ok, k) => { if (!ok) return; const g2 = new Set(gone); g2.add(k); const gain = free(pz, g2).filter(Boolean).length; if (gain > bestGain) { bestGain = gain; pickK = k; } });
      if (pickK < 0) return;
      hl = pickK; render();
      ctx.say('A seta destacada tem a linha livre até a borda. Soltá-la abre espaço para as outras.', [{ label: 'Soltar', fn: () => { ctx.say(''); release(pickK); } }]);
    }
    // also when a game lost earlier is opened again, so the board never sits there dead with no way out
    const outOfLives = () => ctx.say('<p><b>Sem vidas.</b> Use "Recomeçar" para tentar este tabuleiro de novo.</p>', [{ label: 'Recomeçar', fn: () => ctx.restart() }]);
    function restart() { gone = new Set(); lives = pz.lives; hist = []; hl = -1; render(); }
    render();
    return {
      hint, undo() { if (hist.length && lives > 0 && !moving.size) { gone = hist.pop(); hl = -1; render(); ctx.save(); } }, restart,
      getState: () => ({ g: [...gone], l: lives }), setState(s) { if (s && s.g) { gone = new Set(s.g); lives = s.l; render(); if (lives <= 0) outOfLives(); } }, destroy() { }
    };
  }
  const thumb = '<svg viewBox="0 0 90 90" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"><polyline points="15,75 15,45 40,45"/><polyline points="75,75 50,75" opacity=".45"/><polyline points="60,15 60,40" opacity=".45"/></g><g fill="currentColor"><polygon points="52,45 38,35 38,55"/><polygon points="38,75 52,65 52,85" opacity=".45"/><polygon points="60,52 50,38 70,38" opacity=".45"/></g></svg>';
  // exercises (CDL.drill): on these lesson pages the player does the step instead of reading it
  for (const [id, p, t] of [
    ['regras', 0, { ask: 'Só uma destas setas consegue sair agora sem bater. Toque nela.', cols: 3, cells: ['→', '', '←', '', '↑', '', '↑', '', '←'], pick: [4], mark: '✓',
      no: i => ({ 0: 'Seguindo a ponta para a direita, ela passa pela seta do canto direito: bateria.', 2: 'Para a esquerda, ela passa pela seta do canto esquerdo: bateria.', 6: 'Subindo, ela passa pela seta do canto de cima: bateria.', 8: 'Para a esquerda, ela passa pela seta do canto de baixo: bateria.' })[i] || 'Esta casa está vazia: toque numa seta.',
      ok: 'A seta do meio aponta para cima, e a casa acima dela está vazia até a borda. As outras têm outra seta no caminho da ponta.' }]
  ]) LESSONS.find(L => L.id === id).pages[p].try = t;
  CDL.register({ id: 'setas', name: 'Setas', tagline: 'Solte as setas na ordem certa, sem bater.', win: 'Você vence quando todas as setas saem do tabuleiro antes de você perder todas as vidas.', accent: 'ar', thumb, tiers: TIERS, lessons: LESSONS, generate, play, ver: 3, _test: { generate, layers, free } });
})();
