// Setas: toque numa seta para ela sair pela direção que aponta; só sai se o caminho até a borda estiver livre
(() => {
  const { U } = CDL;
  const TIERS = [
    { name: 'Iniciante', desc: 'Grade 6×6, setas curtas.', n: 6, len: 3, lives: 3, lesson: 'regras', styles: ['reto', 'reto', 'serpente'] },
    { name: 'Fácil', desc: 'Grade 8×8, setas que dobram.', n: 8, len: 6, lives: 3, lesson: 'borda', styles: ['reto', 'serpente', 'caracol'] },
    { name: 'Médio', desc: 'Grade 10×10, serpentes e caracóis.', n: 10, len: 9, lives: 3, lesson: 'cadeia', styles: ['reto', 'serpente', 'serpente', 'caracol', 'caracol'] },
    { name: 'Difícil', desc: 'Grade 12×12, tabuleiro cheio.', n: 12, len: 12, lives: 3, lesson: 'cadeia', styles: ['reto', 'serpente', 'serpente', 'caracol', 'caracol'] },
    { name: 'Mestre', desc: 'Grade 14×14, setas longas.', n: 14, len: 16, lives: 2, lesson: 'mestre', styles: ['reto', 'serpente', 'caracol', 'caracol'] }
  ];
  const D = [[-1, 0], [0, 1], [1, 0], [0, -1]]; // cima, direita, baixo, esquerda
  const ray = (n, i, d) => { const o = []; let r = (i / n) | 0, c = i % n; while (true) { r += D[d][0]; c += D[d][1]; if (r < 0 || c < 0 || r >= n || c >= n) return o; o.push(r * n + c); } };
  function generate(t, r) {
    const T = TIERS[t], n = T.n, N = n * n;
    let best = null;
    for (let att = 0; att < 10; att++) {
      const own = new Int16Array(N).fill(-1), arrows = [];
      const tryOne = () => {
        const free = U.range(N).filter(i => own[i] < 0); const head = U.pick(r, free), d = U.int(r, 4);
        if (ray(n, head, d).some(i => own[i] >= 0)) return null;
        const body = [head]; const want = Math.max(2, Math.ceil(T.len * .35)) + U.int(r, Math.ceil(T.len * .65) + 1);
        // cresce o corpo para trás (sem entrar na linha de saída da própria cabeça), com um "jeito" de andar:
        // reto (poucas curvas), serpente (curvas alternadas, em S) ou caracol (curvas sempre para o mesmo lado, trechos crescendo)
        const front = new Set(ray(n, head, d)), style = U.pick(r, T.styles);
        let dir = (d + 2) % 4, run = 0, seg = 1 + U.int(r, 2), side = r() < .5 ? 1 : 3, turns = 0;
        const step = (i, k) => { const y = ((i / n) | 0) + D[k][0], x = i % n + D[k][1]; return y < 0 || x < 0 || y >= n || x >= n ? -1 : y * n + x; };
        const okCell = i => i >= 0 && own[i] < 0 && !body.includes(i) && !front.has(i);
        while (body.length < want) {
          const tail = body[body.length - 1], L = (dir + side) % 4, Rt = (dir + 4 - side) % 4;
          let pref;
          if (style === 'reto') pref = r() < .75 ? [dir, L, Rt] : U.shuffle(r, [L, Rt]).concat([dir]);
          else if (style === 'serpente') pref = run >= seg ? [L, dir, Rt] : [dir, L, Rt];
          else pref = run >= seg ? [L, dir] : [dir, L];
          const k = pref.find(k => okCell(step(tail, k)));
          if (k == null) break;
          if (k !== dir) {
            turns++; run = 0;
            if (style === 'serpente' && k === L) { side = 4 - side; seg = 1 + U.int(r, 3); }
            if (style === 'caracol' && turns % 2 === 0) seg++;
          } else run++;
          dir = k; body.push(step(tail, k));
        }
        if (style === 'caracol' && turns < 3 && body.length >= 5 && r() < .5) return null;
        if (body.length < 2) return null;
        // quantas setas já colocadas passam a depender desta (o corpo cruza a linha delas)
        const cells = new Set(body); let blocks = 0;
        for (const a of arrows) if (ray(n, a.cells[0], a.d).some(i => cells.has(i))) blocks++;
        return { cells: body, d, blocks, sc: blocks + (t ? turns * .6 + (style === 'caracol' && turns >= 3 ? 2 : 0) : 0) };
      };
      const K = [1, 2, 4, 6, 8][t];
      let fails = 0;
      for (let tries = 0; tries < N * 40 && fails < 60 && own.some(x => x < 0); tries++) {
        let pick = null;
        for (let q = 0; q < K * 3 && (!pick || q < K * 3); q++) { const o = tryOne(); if (o && (!pick || o.sc > pick.sc)) pick = o; if (pick && q >= K) break; }
        if (!pick) { fails++; continue; }
        fails = 0;
        for (const i of pick.cells) own[i] = arrows.length;
        arrows.push({ cells: pick.cells, d: pick.d });
      }
      const filled = own.filter(x => x >= 0).length / N;
      const cand = { n, arrows, filled, lives: T.lives }; cand.depth = layers(cand);
      const sc = cand.depth * 2 + filled * 10;
      if (!best || sc > best.sc) best = { ...cand, sc };
      if (filled > .88 && cand.depth >= [3, 4, 6, 8, 10][t]) break;
    }
    return best;
  }
  // setas que podem sair agora
  function free(pz, gone) {
    const own = new Int16Array(pz.n * pz.n).fill(-1);
    pz.arrows.forEach((a, k) => { if (!gone.has(k)) for (const i of a.cells) own[i] = k; });
    return pz.arrows.map((a, k) => !gone.has(k) && ray(pz.n, a.cells[0], a.d).every(i => own[i] < 0));
  }
  // profundidade de dependência (quantas "camadas" até liberar tudo)
  function layers(pz) { const gone = new Set(); let L = 0; while (gone.size < pz.arrows.length) { const f = free(pz, gone); f.forEach((ok, k) => ok && gone.add(k)); L++; if (L > 500) break; } return L; }

  // caminho com cantos arredondados (curva suave em cada dobra)
  function roundPath(P, rad) {
    const f = v => +v.toFixed(2); let d = `M${f(P[0][0])} ${f(P[0][1])}`;
    for (let i = 1; i < P.length - 1; i++) {
      const [ax, ay] = P[i - 1], [bx, by] = P[i], [cx, cy] = P[i + 1];
      const turn = (bx - ax) * (cy - by) - (by - ay) * (cx - bx);
      if (Math.abs(turn) < 1e-6) { continue; }
      const l1 = Math.hypot(bx - ax, by - ay), l2 = Math.hypot(cx - bx, cy - by), q = Math.min(rad, l1 / 2, l2 / 2);
      d += ` L${f(bx - (bx - ax) / l1 * q)} ${f(by - (by - ay) / l1 * q)} Q${f(bx)} ${f(by)} ${f(bx + (cx - bx) / l2 * q)} ${f(by + (cy - by) / l2 * q)}`;
    }
    const L = P[P.length - 1]; return d + ` L${f(L[0])} ${f(L[1])}`;
  }
  const COLS = ['#e8590c', '#1971c2', '#2f9e44', '#c2255c', '#7048e8', '#0c8599', '#e67700', '#5c940d', '#d6336c', '#364fc7'];
  function svg(pz, gone, opt = {}) {
    const { n } = pz, s = 100 / n; let h = `<svg viewBox="0 0 100 100" class="ar-svg">`;
    for (let i = 0; i < n * n; i++) h += `<circle cx="${(i % n + .5) * s}" cy="${(((i / n) | 0) + .5) * s}" r="${s * .06}" class="dot"/>`;
    pz.arrows.forEach((a, k) => {
      if (gone.has(k) && opt.anim !== k) return;
      const pts = a.cells.slice().reverse().map(i => [(i % n + .5) * s, (((i / n) | 0) + .5) * s]);
      const [hx, hy] = pts[pts.length - 1], [dy, dx] = D[a.d];
      const tip = [hx + dx * s * .4, hy + dy * s * .4], base = [tip[0] - dx * s * .34, tip[1] - dy * s * .34], w = s * .3;
      const head = `${tip[0]},${tip[1]} ${base[0] - dy * w},${base[1] + dx * w} ${base[0] + dy * w},${base[1] - dx * w}`;
      const dd = roundPath(pts.concat([base]), s * .42);
      const cls = ['arw']; if (opt.hl === k) cls.push('hl'); if (opt.bad === k) cls.push('bad'); if (opt.anim === k) cls.push('out');
      h += `<g class="${cls.join(' ')}" data-k="${k}" style="--c:${COLS[k % COLS.length]};--dx:${dx * 110}px;--dy:${dy * 110}px"><path class="hit" d="${dd}" style="stroke-width:${s * .7}"/><path class="ln" d="${dd}" style="stroke-width:${s * .11}"/><polygon points="${head}"/></g>`;
    });
    return h + '</svg>';
  }
  const LESSONS = [
    { id: 'regras', title: 'As regras', tier: 0, pages: [
      { html: '<p>Cada seta sai do tabuleiro <b>na direção da ponta</b>, levando o corpo junto. Toque numa seta para soltá-la.</p><p>Ela só consegue sair se não houver <b>nenhuma outra seta</b> na linha reta entre a ponta e a borda. Se estiver bloqueada, ela bate e você perde uma vida.</p><p>Esvazie o tabuleiro sem perder todas as vidas. Sem erros e sem dicas, 3 estrelas.</p>' }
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
    let gone = new Set(), lives = pz.lives, errors = 0, hist = [], hl = -1, bad = -1, anim = -1, busy = false;
    el.board.innerHTML = '<div class="ar-board"></div>';
    el.side.innerHTML = '<p class="ar-lives" aria-live="polite"></p><p class="muted small">Toque numa seta para soltá-la. Ela só sai se a linha em frente à ponta estiver livre até a borda.</p>';
    const box = el.board.firstChild, livesEl = el.side.querySelector('.ar-lives');
    function render() {
      box.innerHTML = svg(pz, gone, { hl, bad, anim });
      livesEl.innerHTML = `Vidas: ${'<b class="heart">♥</b>'.repeat(lives)}${'<b class="heart off">♥</b>'.repeat(Math.max(0, pz.lives - lives))} · ${pz.arrows.length - gone.size} setas restantes`;
    }
    box.addEventListener('click', e => {
      const g = e.target.closest('[data-k]'); if (g) release(+g.dataset.k);
    });
    function release(k) {
      if (busy || lives <= 0 || gone.has(k)) return;
      hl = -1;
      if (free(pz, gone)[k]) {
        hist.push(new Set(gone)); gone.add(k); anim = k; busy = true; render(); ctx.save();
        setTimeout(() => { anim = -1; busy = false; render(); if (gone.size === pz.arrows.length) ctx.solved(); }, 320);
      } else {
        lives--; errors++; ctx.assist(); bad = k; render(); ctx.save();
        setTimeout(() => { bad = -1; render(); }, 450);
        if (lives <= 0) ctx.say('<p><b>Sem vidas.</b> Use "Recomeçar" para tentar este tabuleiro de novo.</p>', [{ label: 'Recomeçar', fn: () => { restart(); ctx.say(''); } }]);
        else ctx.say('Bloqueada: tem outra seta na frente da ponta. −1 vida.');
      }
    }
    function hint() {
      if (lives <= 0) return; ctx.assist();
      const f = free(pz, gone);
      // prefere uma seta livre que, ao sair, libere outra
      let pickK = -1, bestGain = -1;
      f.forEach((ok, k) => { if (!ok) return; const g2 = new Set(gone); g2.add(k); const gain = free(pz, g2).filter(Boolean).length; if (gain > bestGain) { bestGain = gain; pickK = k; } });
      hl = pickK; render();
      ctx.say('A seta destacada tem a linha livre até a borda. Soltá-la abre espaço para as outras.', [{ label: 'Soltar', fn: () => { ctx.say(''); release(pickK); } }]);
    }
    function restart() { gone = new Set(); lives = pz.lives; hist = []; hl = -1; render(); }
    render();
    return {
      hint, undo() { if (hist.length && lives > 0) { gone = hist.pop(); hl = -1; render(); ctx.save(); } }, restart,
      getState: () => ({ g: [...gone], l: lives }), setState(s) { if (s && s.g) { gone = new Set(s.g); lives = s.l; render(); } }, destroy() { }
    };
  }
  const thumb = '<svg viewBox="0 0 90 90" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"><polyline points="15,75 15,45 40,45"/><polyline points="75,75 50,75" opacity=".45"/><polyline points="60,15 60,40" opacity=".45"/></g><g fill="currentColor"><polygon points="52,45 38,35 38,55"/><polygon points="38,75 52,65 52,85" opacity=".45"/><polygon points="60,52 50,38 70,38" opacity=".45"/></g></svg>';
  CDL.register({ id: 'setas', name: 'Setas', tagline: 'Solte as setas na ordem certa, sem bater.', accent: 'ar', thumb, tiers: TIERS, lessons: LESSONS, generate, play, _test: { generate, layers, free } });
})();
