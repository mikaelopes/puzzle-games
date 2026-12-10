// Nonograma (nonogram): fill cells to reveal the picture; the numbers give the runs in each row and column, in order
(() => {
  const { U } = CDL;
  const TIERS = [
    { name: 'Iniciante', desc: 'Grade 5×5.', n: 5, dens: .6, lesson: 'regras' },
    { name: 'Fácil', desc: 'Grade 8×8.', n: 8, dens: .5, lesson: 'sobreposicao' },
    { name: 'Médio', desc: 'Grade 10×10.', n: 10, dens: .56, lesson: 'bordas' },
    { name: 'Difícil', desc: 'Grade 12×12.', n: 12, dens: .54, lesson: 'vazias' },
    { name: 'Mestre', desc: 'Grade 15×15.', n: 15, dens: .53, lesson: 'vazias' }
  ];
  const cluesOf = line => { const o = []; let run = 0; for (const v of line) { if (v === 1) run++; else if (run) { o.push(run); run = 0; } } if (run) o.push(run); return o; };
  // solves one line: line holds -1 (unknown), 0 (empty), 1 (filled). Returns the new line or null (contradiction)
  function solveLine(cl, line) {
    const n = line.length, m = cl.length;
    const F = Array.from({ length: n + 2 }, () => new Uint8Array(m + 1));
    F[n][m] = 1; F[n + 1][m] = 1;
    for (let i = n - 1; i >= 0; i--) for (let k = m; k >= 0; k--) {
      let ok = line[i] !== 1 && F[i + 1][k];
      if (!ok && k < m) {
        const c = cl[k], end = i + c;
        if (end <= n) { let fit = true; for (let j = i; j < end; j++) if (line[j] === 0) { fit = false; break; } if (fit) ok = end === n ? F[n][k + 1] : (line[end] !== 1 && F[end + 1][k + 1]); }
      }
      F[i][k] = ok ? 1 : 0;
    }
    if (!F[0][0]) return null;
    const can0 = new Uint8Array(n), can1 = new Uint8Array(n);
    const R = Array.from({ length: n + 2 }, () => new Uint8Array(m + 1)); R[0][0] = 1;
    for (let i = 0; i < n; i++) for (let k = 0; k <= m; k++) {
      if (!R[i][k] || !F[i][k]) continue;
      if (line[i] !== 1 && F[i + 1][k]) { can0[i] = 1; R[i + 1][k] = 1; }
      if (k < m) {
        const c = cl[k], end = i + c; if (end > n) continue;
        let fit = true; for (let j = i; j < end; j++) if (line[j] === 0) { fit = false; break; }
        if (!fit) continue;
        if (end === n) { if (F[n][k + 1]) { for (let j = i; j < end; j++) can1[j] = 1; R[n][k + 1] = 1; } }
        else if (line[end] !== 1 && F[end + 1][k + 1]) { for (let j = i; j < end; j++) can1[j] = 1; can0[end] = 1; R[end + 1][k + 1] = 1; }
      }
    }
    return line.map((v, i) => v !== -1 ? v : can1[i] && !can0[i] ? 1 : can0[i] && !can1[i] ? 0 : -1);
  }
  const lineIdx = (n, L) => L < n ? U.range(n).map(c => L * n + c) : U.range(n).map(r => r * n + (L - n));
  const lineName = (n, L) => L < n ? `linha ${L + 1}` : `coluna ${L - n + 1}`;
  function logic(n, clues, g0) {
    const g = g0 ? g0.slice() : Array(n * n).fill(-1); let changed = true, passes = 0;
    while (changed) {
      changed = false; passes++;
      for (let L = 0; L < 2 * n; L++) {
        const idx = lineIdx(n, L), cur = idx.map(i => g[i]); if (!cur.includes(-1)) continue;
        const res = solveLine(clues[L], cur); if (!res) return { ok: false, g };
        res.forEach((v, k) => { if (v !== cur[k]) { g[idx[k]] = v; changed = true; } });
      }
    }
    return { ok: !g.includes(-1), g, passes };
  }
  function generate(t, r) {
    const T = TIERS[t], n = T.n, N = n * n;
    let best = null;
    for (let att = 0; att < 60; att++) {
      // smoothed noise: blobs that look like a drawing, not static
      let s = U.range(N).map(() => r() < T.dens ? 1 : 0);
      for (let pass = 0; pass < (n > 6 ? 1 : 0); pass++) s = s.map((v, i) => { const rr = (i / n) | 0, c = i % n; let a = 0, k = 0; for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) { const y = rr + dr, x = c + dc; if (y < 0 || x < 0 || y >= n || x >= n) continue; k++; a += s[y * n + x]; } return a * 2 > k ? 1 : a * 2 < k ? 0 : v; });
      for (let fix = 0; fix < 80; fix++) {
        const clues = U.range(2 * n).map(L => cluesOf(lineIdx(n, L).map(i => s[i])));
        if (clues.some(c => !c.length) && t > 1 && fix === 0) { /* empty lines make large grids too easy */ }
        const res = logic(n, clues);
        if (res.ok) { const empt = clues.filter(c => !c.length).length; const sc = res.passes - empt * 2; if (!best || sc > best.sc) best = { n, clues, sol: s.slice(), sc }; break; }
        // stuck: flip a still-undetermined cell to break the ambiguity
        const und = U.range(N).filter(i => res.g[i] === -1); const i = U.pick(r, und); s[i] = 1 - s[i];
      }
      if (best && (t < 2 || best.sc >= 3 + t)) break;
    }
    return { n: best.n, clues: best.clues, sol: best.sol };
  }
  const LESSONS = [
    { id: 'regras', title: 'As regras', tier: 0, pages: [
      { html: '<p>Os números ao lado de cada linha e acima de cada coluna dizem os <b>blocos de casas pintadas</b>, na ordem. "3 1" quer dizer: um bloco de 3, pelo menos uma casa vazia, depois um bloco de 1.</p><p>Pintando tudo certo aparece uma figura.</p><p><b>Como jogar aqui:</b> escolha <b>Pintar</b> ou <b>Marcar ×</b> e toque ou arraste pelas casas. O × marca casas que você sabe que ficam vazias. Os números ficam apagados quando a linha bate com eles.</p>' },
      { html: '<p><b>Comece pelos números grandes.</b> Numa linha de 5, um "5" pinta tudo. Um "0" deixa tudo vazio. "3 1" ocupa 3 + 1 + 1 espaço = 5 casas: cabe de um jeito só.</p><p>Some os blocos mais um espaço entre cada um. Se der o tamanho da linha, ela está resolvida.</p>' }
    ] },
    { id: 'sobreposicao', title: 'Sobreposição', tier: 1, pages: [
      { html: '<p>Numa linha de 8 com o número "6", o bloco pode começar na casa 1, 2 ou 3. Empurre-o todo para a esquerda e todo para a direita:</p><p style="font-family:monospace;font-size:1.1em">■■■■■■□□<br>□□■■■■■■</p><p>As casas que ficam pintadas <b>nos dois extremos</b> (da 3 à 6) são certas, seja qual for a posição.</p><p>Regra rápida: o número menos a folga (8 − 6 = 2) dá quantas casas certas aparecem no meio: 6 − 2 = 4.</p>' }
    ] },
    { id: 'bordas', title: 'Usando as bordas', tier: 2, pages: [
      { html: '<p>Uma casa pintada encostada na borda <b>tem que ser o começo</b> do primeiro bloco. Se o primeiro número é 4, as 4 primeiras casas são pintadas e a quinta é vazia.</p><p>O mesmo vale para casas vazias (×): se a casa 3 é vazia e o primeiro bloco é 3, ele não cabe antes dela. Então as casas 1 e 2 ficam vazias também.</p>' }
    ] },
    { id: 'vazias', title: 'Marque o que fica vazio', tier: 3, pages: [
      { html: '<p>Em grades grandes, os × valem tanto quanto as casas pintadas. Quando um bloco está completo, marque × dos dois lados dele.</p><p>Quando todos os blocos de uma linha estão no lugar, o resto da linha vira ×. Esses × entram nas colunas e criam novas folgas e sobreposições.</p><p>Alterne entre linhas e colunas: cada passo numa abre o próximo na outra. A dica do app mostra a linha onde dá para avançar agora.</p>' }
    ] }
  ];

  function play(el, pz, ctx) {
    const { n, clues, sol } = pz, N = n * n; let g = Array(N).fill(0), hist = [], mode = 'fill', hl = new Set(), hx = new Set(), hlL = -1;
    const rw = Math.max(1, ...clues.slice(0, n).map(c => c.length)), ch = Math.max(1, ...clues.slice(n).map(c => c.length));
    const fr = .62, W = n + rw * fr, H = n + ch * fr;
    let h = `<div class="ng-board" style="--n:${n};--W:${W};aspect-ratio:${W}/${H};grid-template-columns:${rw * fr}fr repeat(${n},1fr);grid-template-rows:${ch * fr}fr repeat(${n},1fr)"><div></div>`;
    for (let c = 0; c < n; c++) h += `<div class="ngk col${c % 5 === 0 && c ? ' t5' : ''}" data-ln="${n + c}">${(clues[n + c].length ? clues[n + c] : [0]).map(x => `<span>${x}</span>`).join('')}</div>`;
    for (let r = 0; r < n; r++) {
      h += `<div class="ngk row${r % 5 === 0 && r ? ' t5' : ''}" data-ln="${r}">${(clues[r].length ? clues[r] : [0]).map(x => `<span>${x}</span>`).join('')}</div>`;
      for (let c = 0; c < n; c++) h += `<div class="ngc${c % 5 === 0 && c ? ' l5' : ''}${r % 5 === 0 && r ? ' t5' : ''}" data-i="${r * n + c}"></div>`;
    }
    el.board.innerHTML = h + '</div>';
    el.side.innerHTML = '<div class="row-btns ng-mode" role="group" aria-label="Ferramenta"><button type="button" class="btn tog" data-m="fill" aria-pressed="true">■ Pintar</button><button type="button" class="btn tog" data-m="x" aria-pressed="false">× Marcar</button></div><p class="muted small">Toque ou arraste pelas casas. Tocar de novo numa casa igual apaga.</p><p class="ng-live" aria-live="polite"></p>';
    const board = el.board.firstChild, cells = [...board.querySelectorAll('.ngc')], keys = [...board.querySelectorAll('.ngk')], live = el.side.querySelector('.ng-live');
    const setMode = m => { mode = m; el.side.querySelectorAll('[data-m]').forEach(b => b.classList.toggle('on', b.dataset.m === m)); };
    el.side.querySelector('.ng-mode').addEventListener('click', e => { const b = e.target.closest('[data-m]'); if (b) setMode(b.dataset.m); });
    setMode('fill');
    function render() {
      cells.forEach((c, i) => { c.className = 'ngc' + (i % n % 5 === 0 && i % n ? ' l5' : '') + (((i / n) | 0) % 5 === 0 && i >= n ? ' t5' : '') + (g[i] === 1 ? ' f' : g[i] === 2 ? ' x' : '') + (hl.has(i) ? (hx.has(i) ? ' hl hx' : ' hl') : ''); });
      keys.forEach(k => { const L = +k.dataset.ln; const got = cluesOf(lineIdx(n, L).map(i => g[i] === 1 ? 1 : 0)); k.classList.toggle('done', got.join() === clues[L].join()); k.classList.toggle('hl', L === hlL); });
      live.textContent = `${g.filter(v => v === 1).length} casas pintadas`;
    }
    // drag: the first cell decides the value and the drag locks to one axis
    let drag = null;
    const cellAt = (x, y) => { const e = document.elementFromPoint(x, y); return e && e.closest && e.closest('.ngc') ? +e.closest('.ngc').dataset.i : -1; };
    function paint(i) { if (drag.val === 0 ? g[i] === drag.from : g[i] === 0) g[i] = drag.val; }
    board.addEventListener('pointerdown', e => {
      const c = e.target.closest('.ngc'); if (!c) return; e.preventDefault();
      const i = +c.dataset.i, want = mode === 'fill' ? 1 : 2;
      hist.push(g.slice()); drag = { start: i, from: g[i], val: g[i] === want ? 0 : want, axis: null, last: i };
      hl = new Set(); hlL = -1; g[i] = drag.val; render();
      board.setPointerCapture && board.setPointerCapture(e.pointerId);
    });
    board.addEventListener('pointermove', e => {
      if (!drag) return; const i = cellAt(e.clientX, e.clientY); if (i < 0 || i === drag.last) return;
      const r0 = (drag.start / n) | 0, c0 = drag.start % n, r1 = (i / n) | 0, c1 = i % n;
      if (!drag.axis) { if (r1 === r0 && c1 !== c0) drag.axis = 'r'; else if (c1 === c0 && r1 !== r0) drag.axis = 'c'; else return; }
      const lo = drag.axis === 'r' ? Math.min(c0, c1) : Math.min(r0, r1), hi = drag.axis === 'r' ? Math.max(c0, c1) : Math.max(r0, r1);
      for (let k = lo; k <= hi; k++) paint(drag.axis === 'r' ? r0 * n + k : k * n + c0);
      drag.last = i; render();
    });
    const end = () => { if (!drag) return; drag = null; ctx.save(); check(); };
    board.addEventListener('pointerup', end); board.addEventListener('pointercancel', end);
    function check() { if (U.range(N).every(i => (g[i] === 1) === (sol[i] === 1))) { g = g.map((v, i) => sol[i] ? 1 : v === 2 ? 2 : 0); render(); ctx.solved(); } }
    function hint() {
      ctx.assist(); hl = new Set(); hlL = -1;
      const wrong = U.range(N).filter(i => (g[i] === 1 && !sol[i]) || (g[i] === 2 && sol[i]));
      if (wrong.length) { hl = new Set(wrong); render(); return ctx.say(`${wrong.length === 1 ? 'A casa destacada está errada' : `As ${wrong.length} casas destacadas estão erradas`}.`, [{ label: 'Corrigir', fn: () => { hist.push(g.slice()); wrong.forEach(i => g[i] = 0); hl = new Set(); render(); ctx.say(''); ctx.save(); } }]); }
      const known = g.map(v => v === 1 ? 1 : v === 2 ? 0 : -1);
      let pick = null;
      for (let L = 0; L < 2 * n; L++) {
        const idx = lineIdx(n, L), cur = idx.map(i => known[i]); if (!cur.includes(-1)) continue;
        const res = solveLine(clues[L], cur); if (!res) continue;
        const nw = idx.filter((i, k) => res[k] !== -1 && cur[k] === -1).map(i => [i, res[idx.indexOf(i)]]);
        const sc = nw.length * 10 + (cur.every(v => v === -1) ? 5 : 0);
        if (nw.length && (!pick || sc > pick.sc)) pick = { L, nw, sc, blank: cur.every(v => v === -1) };
      }
      if (!pick) return ctx.say('Não achei um passo numa linha só.');
      const { L, nw } = pick, cl = clues[L].length ? clues[L].join(' ') : '0';
      const f = nw.filter(x => x[1] === 1).length, e = nw.length - f;
      hl = new Set(nw.map(x => x[0])); hx = new Set(nw.filter(x => !x[1]).map(x => x[0])); hlL = L; render();
      const what = f && e ? `${f} ${f > 1 ? 'casas ficam' : 'casa fica'} pintada${f > 1 ? 's' : ''} e ${e} vazia${e > 1 ? 's' : ''} (contorno cheio: pintar; tracejado: vazia)` : f ? `${f > 1 ? 'as casas destacadas ficam' : 'a casa destacada fica'} sempre pintada${f > 1 ? 's' : ''}` : `${e > 1 ? 'as casas destacadas ficam' : 'a casa destacada fica'} sempre vazia${e > 1 ? 's' : ''}`;
      const txt = !clues[L].length ? `A ${lineName(n, L)} tem pista 0: tudo vazio.` : pick.blank && clues[L].reduce((a, b) => a + b, 0) + clues[L].length - 1 === n ? `Na ${lineName(n, L)} (pistas ${cl}), os blocos mais um espaço entre cada um ocupam ${clues[L].join(' + ')}${clues[L].length > 1 ? ` + ${clues[L].length - 1}` : ''} = ${n} casas: a linha inteira. Só existe um jeito de encaixá-los.` : pick.blank ? (() => {
        // an empty line: the overlap arithmetic, so the player can redo it on the next line
        const sum = clues[L].reduce((a, b) => a + b, 0), tot = sum + clues[L].length - 1, fol = n - tot, big = clues[L].filter(b => b > fol);
        return `Na ${lineName(n, L)} (pistas ${cl}), os blocos e os espaços entre eles ocupam ${clues[L].length > 1 ? `${clues[L].join(' + ')} + ${clues[L].length - 1} = ` : ''}${tot} casas, numa linha de ${n}: folga ${n} − ${tot} = ${fol}. Empurre tudo para a esquerda e depois para a direita: ${big.length ? `cada bloco maior que ${fol} fica com casas pintadas nos dois casos (${big.map(b => `${b} − ${fol} = ${b - fol}`).join('; ')})` : 'o que coincide nos dois casos é certo'}. Por isso ${what}.`;
      })() : `Na ${lineName(n, L)} (pistas ${cl}), em todas as posições possíveis dos blocos, ${what}.`;
      ctx.say(`<p>${txt}</p>`, [{ label: 'Preencher', fn: () => { hist.push(g.slice()); for (const [i, v] of nw) g[i] = v ? 1 : 2; hl = new Set(); hlL = -1; render(); ctx.say(''); ctx.save(); check(); } }]);
    }
    render();
    return {
      hint, undo() { if (hist.length) { g = hist.pop(); hl = new Set(); hlL = -1; render(); ctx.save(); } },
      restart() { g = Array(N).fill(0); hist = []; hl = new Set(); hlL = -1; render(); },
      // cells that contradict the solution: the app watches it to offer help after a run of mistakes
      wrong: () => U.range(N).filter(i => (g[i] === 1 && !sol[i]) || (g[i] === 2 && sol[i])).length,
      getState: () => g, setState(s) { if (Array.isArray(s) && s.length === N) { g = s; render(); } }, destroy() { }
    };
  }
  const thumb = '<svg viewBox="0 0 90 90" aria-hidden="true"><g fill="currentColor"><rect x="30" y="30" width="14" height="14"/><rect x="44" y="30" width="14" height="14"/><rect x="58" y="44" width="14" height="14"/><rect x="30" y="58" width="14" height="14"/><rect x="44" y="58" width="14" height="14"/><rect x="58" y="58" width="14" height="14" opacity=".35"/></g><g fill="none" stroke="currentColor" stroke-width="2"><rect x="30" y="30" width="56" height="56"/></g><g font-size="12" font-weight="800" fill="currentColor" text-anchor="middle"><text x="37" y="24">1</text><text x="51" y="24">3</text><text x="65" y="24">2</text><text x="18" y="41">2</text><text x="18" y="55">1</text><text x="18" y="69">2</text></g></svg>';
  // exercises (CDL.drill): on these lesson pages the player does the step instead of reading it
  for (const [id, p, t] of [
    ['regras', 0, { ask: 'Linha de 5 casas com o número <b>3 1</b>. Pinte as casas certas.', cols: 5, cells: ['', '', '', '', ''], pick: [0, 1, 2, 4], mark: '■',
      no: 'Entre o bloco de 3 e o de 1 precisa haver pelo menos uma casa vazia: é esta.', ok: '3 + 1 espaço + 1 = 5 casas, o tamanho exato da linha: só cabe de um jeito.' }],
    ['sobreposicao', 0, { ask: 'Linha de 8 casas com o número <b>6</b>. Toque nas casas que ficam pintadas com certeza.', cols: 8, cells: ['', '', '', '', '', '', '', ''], pick: [2, 3, 4, 5], mark: '■',
      no: i => i < 2 ? 'Empurrando o bloco todo para a direita (casas 3 a 8), esta casa fica vazia.' : 'Empurrando o bloco todo para a esquerda (casas 1 a 6), esta casa fica vazia.',
      ok: 'Folga: 8 − 6 = 2. Casas certas: 6 − 2 = 4, da casa 3 à 6. Elas ficam pintadas onde quer que o bloco esteja.' }],
    ['bordas', 0, { ask: 'O primeiro número desta linha é <b>3</b>, e a primeira casa já está pintada. Pinte o resto do bloco.', cols: 6, cells: [{ v: '■', c: 'blk' }, '', '', '', '', ''], pick: [1, 2], mark: '■',
      no: i => i === 0 ? 'Essa já está pintada.' : 'O bloco começa na casa 1 e tem 3 casas: vai só até a casa 3. Esta fica de fora.',
      ok: 'Uma casa pintada na borda é o começo do primeiro bloco. Bloco de 3: casas 1, 2 e 3. A casa 4 fica vazia (×).' }]
  ]) LESSONS.find(L => L.id === id).pages[p].try = t;
  CDL.register({ id: 'nonograma', name: 'Nonograma', tagline: 'Pinte pelos números e revele a figura.', win: 'Você vence quando todas as linhas e colunas batem com os números e a figura aparece.', accent: 'ng', thumb, tiers: TIERS, lessons: LESSONS, generate, play, _test: { generate, logic, solveLine } });
})();
