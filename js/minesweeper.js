// Campo Minado (minesweeper) without guessing: every board is generated together with a logical solution from the
// opening area, so there is never a 50/50. The same solver drives the hints and grades the tiers.
(() => {
  const { U } = CDL;
  const TIERS = [
    { name: 'Iniciante', desc: 'Campo 8×8 com 9 minas.', w: 8, h: 8, m: 9, max: 1, lesson: 'regras' },
    { name: 'Fácil', desc: 'Campo 9×9 com 13 minas.', w: 9, h: 9, m: 13, max: 1, lesson: 'contagem' },
    { name: 'Médio', desc: 'Campo 10×10, exige comparar números vizinhos.', w: 10, h: 10, m: 18, max: 2, lesson: 'pares' },
    { name: 'Difícil', desc: 'Campo 12×12, exige testar hipóteses.', w: 12, h: 12, m: 28, max: 3, lesson: 'teste' },
    { name: 'Mestre', desc: 'Campo 14×14 com 40 minas.', w: 14, h: 14, m: 40, max: 3, lesson: 'teste' }
  ];
  const nbOf = (w, h) => U.range(w * h).map(i => {
    const r = (i / w) | 0, c = i % w, out = [];
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
      if (!dr && !dc) continue; const rr = r + dr, cc = c + dc;
      if (rr >= 0 && rr < h && cc >= 0 && cc < w) out.push(rr * w + cc);
    }
    return out;
  });
  const cap = s => s[0].toUpperCase() + s.slice(1);
  const minas = k => `${k} mina${k === 1 ? '' : 's'}`;
  const casas = k => `${k} casa${k === 1 ? '' : 's'}`;

  // the board a game or the solver works on: mines, neighbours, numbers, and what is open or flagged
  function field(pz) {
    const { w, h } = pz, N = w * h, mine = new Uint8Array(N); pz.mines.forEach(i => mine[i] = 1);
    const nb = nbOf(w, h), num = U.range(N).map(i => nb[i].filter(j => mine[j]).length);
    const where = i => `linha ${((i / w) | 0) + 1}, coluna ${i % w + 1}`;
    return { w, h, N, mine, nb, num, where };
  }
  // opening a cell with no mines around opens its neighbours too
  function reveal(F, open, flag, i) {
    const q = [i];
    while (q.length) {
      const k = q.pop(); if (open[k] || flag[k]) continue; open[k] = 1;
      if (!F.mine[k] && F.num[k] === 0) for (const j of F.nb[k]) if (!open[j] && !flag[j]) q.push(j);
    }
  }

  // ---------- logic engine ----------
  // A deduction: cells that are certainly safe or certainly mines, the cells to highlight and an explanation.
  function step(F, open, flag, max) {
    const C = [];
    for (let i = 0; i < F.N; i++) {
      if (!open[i] || F.mine[i]) continue;
      const unk = F.nb[i].filter(j => !open[j] && !flag[j]); if (!unk.length) continue;
      C.push({ i, unk, need: F.num[i] - F.nb[i].filter(j => flag[j]).length });
    }
    const name = c => `o ${F.num[c.i]} (${F.where(c.i)})`;
    for (const c of C) {
      if (c.need === 0) return { lvl: 1, safe: c.unk, mine: [], cells: [c.i, ...c.unk], txt: `${cap(name(c))} pede ${minas(F.num[c.i])} e já tem ${F.num[c.i]} marcada${F.num[c.i] === 1 ? '' : 's'} em volta: ${F.num[c.i]} − ${F.num[c.i]} = 0 faltando. ${c.unk.length === 1 ? 'A outra casa fechada em volta dele é segura' : `As outras ${c.unk.length} casas fechadas em volta dele são seguras`}.` };
      if (c.need === c.unk.length) return { lvl: 1, safe: [], mine: c.unk, cells: [c.i, ...c.unk], txt: `${cap(name(c))} pede ${minas(F.num[c.i])}${F.num[c.i] > c.need ? `; já tem ${F.num[c.i] - c.need} marcada${F.num[c.i] - c.need === 1 ? '' : 's'}, então faltam ${F.num[c.i]} − ${F.num[c.i] - c.need} = ${c.need}` : ''}. Em volta dele há exatamente ${casas(c.unk.length)} fechada${c.unk.length === 1 ? '' : 's'}: ${c.need} mina${c.need === 1 ? '' : 's'} para ${c.unk.length} casa${c.unk.length === 1 ? '' : 's'}, ${c.unk.length === 1 ? 'ela é mina' : 'todas são minas'}.` };
    }
    // the mine counter: once every mine is marked, the rest is safe (and the other way round)
    const left = F.N - open.reduce((a, v) => a + v, 0) - flag.reduce((a, v) => a + v, 0), toFlag = F.mineCount - flag.reduce((a, v) => a + v, 0);
    if (left && toFlag === 0) { const s = U.range(F.N).filter(j => !open[j] && !flag[j]); return { lvl: 1, safe: s, mine: [], cells: s, txt: `O campo tem ${minas(F.mineCount)}, e todas já estão marcadas: ${F.mineCount} − ${F.mineCount} = 0 faltando. As casas fechadas que sobraram são seguras.` }; }
    if (left && toFlag === left) { const s = U.range(F.N).filter(j => !open[j] && !flag[j]); return { lvl: 1, safe: [], mine: s, cells: s, txt: `O contador diz que faltam ${minas(toFlag)}, e restam exatamente ${casas(left)} fechadas: uma mina para cada casa. Todas são minas.` }; }
    if (max < 2) return null;
    // two numbers that share closed cells
    for (const a of C) for (const b of C) {
      if (a === b) continue;
      const common = b.unk.filter(j => a.unk.includes(j)); if (!common.length) continue;
      const onlyA = a.unk.length - common.length, onlyB = b.unk.filter(j => !a.unk.includes(j)); if (!onlyB.length) continue;
      const lo = Math.max(0, a.need - onlyA), hi = Math.min(common.length, a.need);
      if (b.need === lo && lo > 0) return { lvl: 2, safe: onlyB, mine: [], cells: [a.i, b.i, ...onlyB], txt: `Compare ${name(a)} com ${name(b)}. O primeiro precisa de ${minas(a.need)}, e fora das casas que divide com o segundo só tem ${casas(onlyA)} fechada${onlyA === 1 ? '' : 's'}: então nas casas comuns há pelo menos ${a.need} − ${onlyA} = ${minas(lo)}. O segundo precisa de exatamente ${minas(b.need)}, que já estão nas casas comuns. As outras casas fechadas do segundo são seguras.` };
      if (b.need - hi === onlyB.length) return { lvl: 2, safe: [], mine: onlyB, cells: [a.i, b.i, ...onlyB], txt: `Compare ${name(a)} com ${name(b)}. Nas casas que eles dividem cabem no máximo ${minas(hi)}, porque o primeiro só precisa de ${a.need}. O segundo precisa de ${b.need}: ${b.need} − ${hi} = ${onlyB.length} têm de estar nas casas que são só dele, e elas são exatamente ${onlyB.length}. Todas são minas.` };
    }
    if (max < 3) return null;
    // try every way to place mines around one number and its neighbours: cells that never change are decided
    for (const a of C) {
      const group = C.filter(c => c === a || c.unk.some(j => a.unk.includes(j)));
      const cells = [...new Set(group.flatMap(c => c.unk))]; if (cells.length > 14) continue;
      const pos = new Map(cells.map((j, k) => [j, k])), masks = group.map(c => c.unk.reduce((m, j) => m | 1 << pos.get(j), 0));
      let all = -1, any = 0, n = 0;
      for (let m = 0; m < 1 << cells.length; m++) {
        let ok = true; for (let k = 0; k < group.length; k++) if (popcnt(m & masks[k]) !== group[k].need) { ok = false; break; }
        if (!ok) continue; n++; all &= m; any |= m;
      }
      if (!n) continue;
      const mine = cells.filter((j, k) => all >> k & 1), safe = cells.filter((j, k) => !(any >> k & 1));
      if (mine.length || safe.length) return { lvl: 3, safe, mine, cells: [a.i, ...safe, ...mine], txt: `Teste as possibilidades em volta d${name(a)}: em toda forma de colocar as minas que respeita os números vizinhos, as casas destacadas dão sempre o mesmo resultado (${safe.length ? 'seguras' : 'minas'}${safe.length && mine.length ? ' ou minas, como indicado' : ''}).` };
    }
    return null;
  }
  const { popcnt } = U;
  // solve from the opening, as a player would; reports the hardest technique needed
  function logic(pz, max) {
    const F = field(pz); F.mineCount = pz.mines.length;
    const open = new Uint8Array(F.N), flag = new Uint8Array(F.N); reveal(F, open, flag, pz.start);
    let s, used = 0, safeLeft = () => { for (let i = 0; i < F.N; i++) if (!open[i] && !F.mine[i]) return true; return false; };
    while (safeLeft() && (s = step(F, open, flag, max))) {
      used = Math.max(used, s.lvl);
      for (const j of s.safe) reveal(F, open, flag, j); for (const j of s.mine) flag[j] = 1;
    }
    return { solved: !safeLeft(), used };
  }
  function generate(t, r) {
    const T = TIERS[t], { w, h, m } = T, N = w * h; let fallback = null;
    for (let att = 0; att < 600; att++) {
      const sr = 1 + U.int(r, h - 2), sc = 1 + U.int(r, w - 2), start = sr * w + sc;
      const near = new Set(nbOf(w, h)[start].concat(start));
      const mines = U.shuffle(r, U.range(N).filter(i => !near.has(i))).slice(0, m).sort((a, b) => a - b);
      const pz = { w, h, start, mines }, res = logic(pz, T.max);
      if (!res.solved) continue;
      if (res.used === T.max || T.max === 1) return pz;
      fallback ||= pz;
      if (att > 500) return fallback; // rarely, accept a board that needs an easier technique
    }
    if (fallback) return fallback;
    throw new Error('falhou');
  }

  // ---------- board ----------
  const FLAG = '<svg viewBox="0 0 100 100" class="mn-ic" aria-hidden="true"><path d="M34 14v72" stroke="currentColor" stroke-width="9" stroke-linecap="round"/><path d="M38 16l40 16-40 16z" fill="var(--bad)"/></svg>';
  const MINE = '<svg viewBox="0 0 100 100" class="mn-ic" aria-hidden="true"><g stroke="currentColor" stroke-width="8" stroke-linecap="round"><path d="M50 12v76M12 50h76M23 23l54 54M77 23L23 77"/></g><circle cx="50" cy="50" r="24" fill="currentColor"/><circle cx="42" cy="42" r="6" fill="var(--paper)"/></svg>';
  function boardHTML(F, st, opt = {}) {
    const hl = new Set(opt.hl || []), bad = new Set(opt.bad || []);
    let h = `<div class="mn-board" role="group" aria-label="Campo minado" style="--w:${F.w};--h:${F.h}">`;
    for (let i = 0; i < F.N; i++) {
      const cls = ['mc'], o = st.open[i], f = st.flag[i]; let inner = '', lab;
      if (o && F.mine[i]) { cls.push('boom'); inner = MINE; lab = 'mina'; }
      else if (o) { cls.push('op', 'n' + F.num[i]); inner = F.num[i] || ''; lab = F.num[i] ? `${minas(F.num[i])} em volta` : 'vazia'; }
      else if (f) { cls.push('fl'); inner = FLAG; lab = 'marcada como mina'; }
      else { cls.push('cl'); lab = 'fechada'; }
      if (opt.show && F.mine[i] && !o) { inner = f ? FLAG : MINE; cls.push('shown'); }
      if (hl.has(i)) cls.push('hl'); if (bad.has(i)) cls.push('bad');
      h += `<button type="button" class="${cls.join(' ')}" data-i="${i}" aria-label="${F.where(i)}: ${lab}">${inner}</button>`;
    }
    return h + '</div>';
  }

  const ex = (w, h, mines, open, flag = [], hl = []) => {
    const F = field({ w, h, mines }); const st = { open: new Uint8Array(w * h), flag: new Uint8Array(w * h) };
    open.forEach(i => st.open[i] = 1); flag.forEach(i => st.flag[i] = 1);
    return `<div class="ex">${boardHTML(F, st, { hl })}</div>`;
  };
  const LESSONS = [
    { id: 'regras', title: 'As regras', tier: 0, pages: [
      { html: `<p>O campo esconde minas. Abra <b>todas as casas sem mina</b> para vencer.</p><p>Cada número diz quantas minas existem nas <b>8 casas em volta</b> dele (lados e diagonais). Uma casa vazia não tem nenhuma, e por isso abre as vizinhas sozinha.</p><p><b>Como jogar aqui:</b> toque numa casa para abrir. Para marcar uma mina, use o modo <b>Marcar</b>, um toque longo ou o botão direito do mouse. Tocar num número que já tem todas as minas marcadas abre o resto em volta dele.</p><p>Aqui nunca é preciso chutar: todo campo pode ser resolvido só com lógica a partir da área aberta.</p>` },
      { html: `<p><b>As duas regras básicas:</b></p><p><b>1. Contas fechadas.</b> Se um número tem exatamente esse tanto de casas fechadas em volta, todas são minas.</p>${ex(4, 3, [3], [0, 1, 2, 4, 5, 6, 7, 8, 9, 10, 11], [], [2, 3])}<p>O 1 destacado só tem uma casa fechada em volta: ela é a mina.</p><p><b>2. Número completo.</b> Se um número já tem todas as minas marcadas, as outras casas fechadas em volta dele são seguras.</p>` }
    ] },
    { id: 'contagem', title: 'O contador de minas', tier: 1, pages: [
      { html: '<p>O painel mostra quantas minas ainda faltam marcar. No fim do jogo ele vira uma pista:</p><p>Se faltam <b>0 minas</b>, todas as casas fechadas que sobraram são seguras.</p><p>Se faltam <b>3 minas</b> e restam exatamente <b>3 casas fechadas</b>, todas são minas.</p><p>Marque as minas que você já deduziu: assim o contador fica certo e os números "completos" ficam fáceis de ver.</p>' }
    ] },
    { id: 'pares', title: 'Comparando dois números', tier: 2, pages: [
      { html: `<p>Quando nenhum número sozinho resolve, compare <b>dois números vizinhos</b> que dividem casas fechadas.</p><p>Exemplo clássico, numa borda: um <b>1</b> ao lado de um <b>2</b>. As casas do 1 são parte das casas do 2. O 1 põe exatamente uma mina nas casas que eles dividem; o 2 precisa de mais uma, que só pode estar na casa que é só dele.</p>${ex(4, 2, [0, 2], [4, 5, 6, 7], [], [4, 5, 2])}<p>O contrário também vale: se os dois números pedem a mesma quantidade e um cobre o outro, as casas que sobram no maior são seguras.</p>` }
    ] },
    { id: 'teste', title: 'Testando hipóteses', tier: 3, pages: [
      { html: '<p>Nos campos difíceis, olhe para um grupo pequeno de casas fechadas na fronteira e pense em <b>todas</b> as formas de colocar minas nelas respeitando cada número vizinho.</p><p>Se uma casa é mina em todas as formas que funcionam, ela é mina. Se nunca é mina, é segura. As outras continuam em aberto por enquanto.</p><p>Comece pelas pontas da fronteira, onde há menos possibilidades. A dica do app mostra o grupo testado e o que ficou decidido.</p>' }
    ] }
  ];

  function play(el, pz, ctx) {
    const F = field(pz); F.mineCount = pz.mines.length;
    const fresh = () => { const s = { open: new Uint8Array(F.N), flag: new Uint8Array(F.N), boom: -1 }; reveal(F, s.open, s.flag, pz.start); return s; };
    let st = fresh(), hist = [], hl = null, bad = null, mode = 'open', won = false;
    el.board.innerHTML = '<div class="mn-wrap"></div>';
    el.side.innerHTML = `<div class="row-btns mn-mode" role="group" aria-label="Modo do toque"><button type="button" class="btn tog on" data-mode="open" aria-pressed="true">Abrir</button><button type="button" class="btn tog" data-mode="flag" aria-pressed="false">${FLAG} Marcar</button></div><p class="mn-live" aria-live="polite"></p><p class="muted small">Toque longo ou botão direito também marcam. Tocar num número completo abre as vizinhas.</p>`;
    const wrap = el.board.firstChild, live = el.side.querySelector('.mn-live');
    const snap = () => ({ open: st.open.slice(), flag: st.flag.slice(), boom: st.boom });
    function render() {
      wrap.innerHTML = boardHTML(F, st, { hl, bad, show: won || st.boom >= 0 });
      const marked = st.flag.reduce((a, v) => a + v, 0);
      live.textContent = won ? 'Campo limpo!' : `Minas: ${F.mineCount - marked} de ${F.mineCount} por marcar`;
    }
    const setMode = m => { mode = m; el.side.querySelectorAll('[data-mode]').forEach(b => { const on = b.dataset.mode === m; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }); };
    el.side.querySelector('.mn-mode').addEventListener('click', e => { const b = e.target.closest('[data-mode]'); if (b) setMode(b.dataset.mode); });
    function check() {
      for (let i = 0; i < F.N; i++) if (!F.mine[i] && !st.open[i]) return;
      won = true; pz.mines.forEach(i => st.flag[i] = 1); hl = bad = null; render(); ctx.solved();
    }
    function boom(i) {
      st.boom = i; ctx.mistake(2); render();
      ctx.say('<p><b>Era uma mina!</b> Desfaça a jogada e procure uma casa que a lógica garante.</p>', [{ label: 'Desfazer', fn: () => { undo(); ctx.say(''); } }, { label: 'Recomeçar', fn: () => ctx.restart() }]);
    }
    function act(i, flagIt) {
      if (won || st.boom >= 0) return;
      if (st.open[i]) {
        // chord: a number with all its mines marked opens the rest around it
        const around = F.nb[i].filter(j => !st.open[j] && !st.flag[j]);
        if (!F.num[i] || !around.length || F.nb[i].filter(j => st.flag[j]).length !== F.num[i]) return;
        hist.push(snap()); hl = bad = null;
        const hit = around.find(j => F.mine[j]); if (hit != null) { st.open[hit] = 1; return boom(hit); }
        around.forEach(j => reveal(F, st.open, st.flag, j));
      } else if (flagIt) { hist.push(snap()); st.flag[i] ^= 1; hl = bad = null; }
      else {
        if (st.flag[i]) return;
        hist.push(snap()); hl = bad = null;
        if (F.mine[i]) { st.open[i] = 1; return boom(i); }
        reveal(F, st.open, st.flag, i);
      }
      render(); ctx.save(); check();
    }
    let press = null, longDone = false;
    wrap.addEventListener('pointerdown', e => {
      const b = e.target.closest('[data-i]'); if (!b || e.button) return; longDone = false;
      clearTimeout(press); press = setTimeout(() => { longDone = true; act(+b.dataset.i, true); navigator.vibrate?.(20); }, 450);
    });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => wrap.addEventListener(ev, () => clearTimeout(press)));
    wrap.addEventListener('click', e => {
      const b = e.target.closest('[data-i]'); if (!b) return;
      if (longDone) { longDone = false; return; }
      act(+b.dataset.i, mode === 'flag');
    });
    wrap.addEventListener('contextmenu', e => { const b = e.target.closest('[data-i]'); if (!b) return; e.preventDefault(); clearTimeout(press); if (!longDone) act(+b.dataset.i, true); longDone = false; });

    function hint() {
      if (won) return;
      if (st.boom >= 0) return ctx.say('<p>Uma mina foi aberta. Desfaça a última jogada para continuar.</p>', [{ label: 'Desfazer', fn: () => { undo(); ctx.say(''); } }]);
      ctx.assist();
      const wrong = U.range(F.N).filter(i => st.flag[i] && !F.mine[i]);
      if (wrong.length) { bad = wrong; hl = null; render(); return ctx.say(`<p>${wrong.length === 1 ? 'A marcação destacada está errada: ali não há mina.' : 'As marcações destacadas estão erradas: ali não há minas.'}</p>`, [{ label: 'Remover', fn: () => { hist.push(snap()); wrong.forEach(i => st.flag[i] = 0); bad = null; render(); ctx.say(''); ctx.save(); } }]); }
      const s = step(F, st.open, st.flag, 3);
      if (!s) return ctx.say('Não achei um passo lógico.');
      hl = s.cells; bad = null; render();
      ctx.say(`<p>${s.txt}</p>`, [{ label: s.safe.length ? 'Abrir' : 'Marcar', fn: () => { hist.push(snap()); s.safe.forEach(j => reveal(F, st.open, st.flag, j)); s.mine.forEach(j => st.flag[j] = 1); hl = null; render(); ctx.say(''); ctx.save(); check(); } }]);
    }
    function undo() { if (won || !hist.length) return; st = hist.pop(); hl = bad = null; render(); ctx.save(); }
    render();
    const bits = a => Array.from(a).join('');
    return {
      hint, undo,
      restart() { st = fresh(); hist = []; hl = bad = null; won = false; render(); },
      getState: () => ({ o: bits(st.open), f: bits(st.flag), b: st.boom }),
      setState(s) {
        if (!s || typeof s.o !== 'string' || s.o.length !== F.N || s.f.length !== F.N) return;
        st = { open: Uint8Array.from(s.o, Number), flag: Uint8Array.from(s.f, Number), boom: s.b ?? -1 }; render();
        if (st.boom >= 0) boom(st.boom);
      },
      destroy() { clearTimeout(press); }
    };
  }
  const thumb = `<svg viewBox="0 0 90 90" aria-hidden="true"><rect x="3" y="3" width="84" height="84" rx="4" fill="none" stroke="currentColor" stroke-width="3"/><path d="M31 3v84M59 3v84M3 31h84M3 59h84" stroke="currentColor" stroke-width="2"/><rect x="59" y="3" width="28" height="28" fill="currentColor" opacity=".25"/><rect x="3" y="59" width="56" height="28" fill="currentColor" opacity=".25"/><text x="17" y="24" font-size="18" font-weight="800" text-anchor="middle" fill="currentColor">1</text><text x="45" y="24" font-size="18" font-weight="800" text-anchor="middle" fill="currentColor">2</text><text x="73" y="52" font-size="18" font-weight="800" text-anchor="middle" fill="currentColor">1</text><path d="M68 64v18" stroke="currentColor" stroke-width="3" stroke-linecap="round"/><path d="M69 64l12 5-12 5z" fill="currentColor"/><g stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M45 33v24M33 45h24M37 37l16 16M53 37L37 53"/></g><circle cx="45" cy="45" r="7" fill="currentColor"/></svg>`;
  // exercises (CDL.drill): on these lesson pages the player does the step instead of reading it
  for (const [id, p, t] of [
    ['regras', 0, { ask: 'As casas escuras estão fechadas. Toque na casa que com certeza é mina.', cols: 3, cells: [{ c: 'blk' }, '1', { v: '·', c: 'mute' }, '1', '1', { v: '·', c: 'mute' }, { v: '·', c: 'mute' }, { v: '·', c: 'mute' }, { v: '·', c: 'mute' }], pick: [0], mark: '🚩',
      no: 'Essa casa já está aberta: só a casa escura está fechada.', ok: 'Cada 1 tem só uma casa fechada em volta: a do canto. Um número 1 com uma casa fechada: ela é a mina.' }],
    ['contagem', 0, { ask: 'O contador diz que faltam <b>2</b> minas, e sobram exatamente 2 casas fechadas no campo. O que elas são?', opts: ['As duas são minas', 'As duas são seguras', 'Não dá para saber'], ans: 0,
      why: ['', 'Se fossem seguras, onde estariam as 2 minas que faltam?', 'Dá sim: 2 minas para 2 casas.'],
      ok: '2 minas faltando ÷ 2 casas fechadas: cada casa tem uma mina. Marque as duas.' }],
    ['pares', 0, { ask: 'As 3 casas de cima estão fechadas. Toque nas que são minas.', cols: 3, cells: [{ c: 'blk' }, { c: 'blk' }, { c: 'blk' }, '1', '2', '1', { v: '·', c: 'mute' }, { v: '·', c: 'mute' }, { v: '·', c: 'mute' }], pick: [0, 2], mark: '🚩',
      no: i => i === 1 ? 'Se esta fosse mina, os dois 1 já teriam a sua, e o 2 ficaria com uma só. Não fecha a conta.' : 'Essa casa já está aberta.',
      ok: 'O 2 precisa de 2 minas nas 3 casas de cima. Se a do meio fosse mina, os dois 1 estariam completos e não caberia a segunda mina do 2. Então as minas são as duas pontas: 1 para cada 1, e 2 para o 2.' }]
  ]) LESSONS.find(L => L.id === id).pages[p].try = t;
  CDL.register({ id: 'minado', name: 'Campo Minado', tagline: 'Abra o campo sem pisar em mina, e sem chutar.', win: 'Você vence quando abre todas as casas sem mina; abrir uma mina encerra a partida.', accent: 'mn', thumb, tiers: TIERS, lessons: LESSONS, generate, play, _test: { generate, logic, field, step } });
})();
