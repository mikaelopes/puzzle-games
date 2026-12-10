// Palavras cruzadas (crosswords) in Portuguese, built from the word bank
(() => {
  const { U } = CDL;
  const norm = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/[^A-Z]/g, '');
  // the word bank (js/words.js, ~50 KB) is not on the home screen: the app loads it first (see `need` below)
  let BANK = null;
  const bank = () => BANK || (BANK = CDL.PALAVRAS.map(([w, clue, d]) => ({ ans: norm(w), word: w, clue, d })).filter(x => x.ans.length >= 3 && x.ans.length <= 10));
  const TIERS = [
    { name: 'Iniciante', desc: '6 palavras do dia a dia.', n: 6, mix: [1], max: 10, lesson: 'regras' },
    { name: 'Fácil', desc: '8 palavras.', n: 8, mix: [1, 1, 1, 2], max: 11, lesson: 'cruzar' },
    { name: 'Médio', desc: '10 palavras, vocabulário mais amplo.', n: 10, mix: [1, 2, 2], max: 12, lesson: 'dicas' },
    { name: 'Difícil', desc: '12 palavras, natureza, ciência e cultura.', n: 12, mix: [2, 2, 3], max: 13, lesson: 'dicas' },
    { name: 'Mestre', desc: '15 palavras, vocabulário raro.', n: 15, mix: [2, 3, 3], max: 14, lesson: 'mestre' }
  ];
  function build(list, target, max, r) {
    const cell = new Map(), dirs = new Map(), placed = [];
    const K = (y, x) => y * 1000 + x;
    let minR = 0, maxR = 0, minC = 0, maxC = 0;
    const get = (y, x) => cell.get(K(y, x));
    function fits(a, y0, x0, dir) {
      const dy = dir === 'D' ? 1 : 0, dx = dir === 'A' ? 1 : 0; let cross = 0;
      if (get(y0 - dy, x0 - dx) || get(y0 + dy * a.length, x0 + dx * a.length)) return -1;
      for (let k = 0; k < a.length; k++) {
        const y = y0 + dy * k, x = x0 + dx * k, L = get(y, x);
        if (L) { if (L !== a[k] || (dirs.get(K(y, x)) || '').includes(dir)) return -1; cross++; }
        else if (get(y + dx, x + dy) || get(y - dx, x - dy)) return -1;
      }
      const nr0 = Math.min(minR, y0), nr1 = Math.max(maxR, y0 + dy * (a.length - 1)), nc0 = Math.min(minC, x0), nc1 = Math.max(maxC, x0 + dx * (a.length - 1));
      if (nr1 - nr0 + 1 > max || nc1 - nc0 + 1 > max) return -1;
      return cross;
    }
    function put(e, y0, x0, dir) {
      const dy = dir === 'D' ? 1 : 0, dx = dir === 'A' ? 1 : 0;
      for (let k = 0; k < e.ans.length; k++) { const y = y0 + dy * k, x = x0 + dx * k; cell.set(K(y, x), e.ans[k]); dirs.set(K(y, x), (dirs.get(K(y, x)) || '') + dir); }
      minR = Math.min(minR, y0); maxR = Math.max(maxR, y0 + dy * (e.ans.length - 1)); minC = Math.min(minC, x0); maxC = Math.max(maxC, x0 + dx * (e.ans.length - 1));
      placed.push({ ...e, r: y0, c: x0, dir });
    }
    const first = list.reduce((a, b) => b.ans.length > a.ans.length ? b : a);
    put(first, 0, 0, U.int(r, 2) ? 'A' : 'D');
    for (const e of list) {
      if (placed.length >= target) break;
      if (e === first) continue;
      let best = null;
      for (const p of placed) for (let i = 0; i < p.ans.length; i++) for (let j = 0; j < e.ans.length; j++) {
        if (p.ans[i] !== e.ans[j]) continue;
        const dir = p.dir === 'A' ? 'D' : 'A';
        const cy = p.r + (p.dir === 'D' ? i : 0), cx = p.c + (p.dir === 'A' ? i : 0);
        const y0 = dir === 'D' ? cy - j : cy, x0 = dir === 'A' ? cx - j : cx;
        const cr = fits(e.ans, y0, x0, dir); if (cr < 1) continue;
        const sc = cr * 10 + r() * 4;
        if (!best || sc > best.sc) best = { sc, y0, x0, dir };
      }
      if (best) put(e, best.y0, best.x0, best.dir);
    }
    return { placed, minR, maxR, minC, maxC };
  }
  // opt.avoid: words the player met lately (js/app.js); left out while enough others remain
  function generate(t, r, opt = {}) {
    const T = TIERS[t], av = opt.avoid; let best = null;
    const byD = [1, 2, 3].map(d => {
      const all = bank().filter(x => x.d === d); if (!av || !av.size) return all;
      const f = all.filter(x => !av.has(x.ans)); return f.length >= T.n * 6 ? f : all;
    });
    for (let att = 0; att < 30; att++) {
      const used = new Set(), list = [];
      while (list.length < T.n * 4) { const e = U.pick(r, byD[U.pick(r, T.mix) - 1]); if (!used.has(e.ans)) { used.add(e.ans); list.push(e); } }
      const b = build(list, T.n, T.max, r);
      const area = (b.maxR - b.minR + 1) * (b.maxC - b.minC + 1);
      const sc = b.placed.length * 1000 - area;
      if (!best || sc > best.sc) best = { ...b, sc };
      if (b.placed.length >= T.n && att > 6) break;
    }
    return assemble(best.placed.map(p => ({ ...p, r: p.r - best.minR, c: p.c - best.minC })));
  }
  // the board from its placed words (rows and columns from 0): size, letters and clue numbers
  function assemble(words) {
    const h = Math.max(...words.map(e => e.r + (e.dir === 'D' ? e.ans.length : 1))), w = Math.max(...words.map(e => e.c + (e.dir === 'A' ? e.ans.length : 1)));
    const sol = Array(w * h).fill('');
    for (const e of words) for (let k = 0; k < e.ans.length; k++) sol[(e.r + (e.dir === 'D' ? k : 0)) * w + e.c + (e.dir === 'A' ? k : 0)] = e.ans[k];
    const starts = [...new Set(words.map(e => e.r * w + e.c))].sort((a, b) => a - b);
    for (const e of words) e.num = starts.indexOf(e.r * w + e.c) + 1;
    words.sort((a, b) => a.num - b.num);
    return { w, h, sol, words };
  }
  // A board as a short code, for a challenge link and for reopening it: since the words avoided depend on what this
  // player met lately, the seed alone would not give a friend the same board. Five characters per word: its place
  // in the bank (2), row, column (base 36) and direction (a or d).
  const B36 = n => n.toString(36);
  function code(pz) { const B = bank(); return pz.words.map(e => B36(B.findIndex(x => x.ans === e.ans && x.clue === e.clue)).padStart(2, '0') + B36(e.r) + B36(e.c) + (e.dir === 'A' ? 'a' : 'd')).join(''); }
  function decode(t, s) {
    if (typeof s !== 'string' || !/^(?:[0-9a-z]{4}[ad]){2,24}$/.test(s)) throw new Error('código');
    const B = bank(), at = new Map(), words = [];
    for (let k = 0; k < s.length; k += 5) {
      const e = B[parseInt(s.slice(k, k + 2), 36)], r = parseInt(s[k + 2], 36), c = parseInt(s[k + 3], 36), dir = s[k + 4] === 'a' ? 'A' : 'D';
      if (!e || words.some(o => o.ans === e.ans)) throw new Error('código');
      for (let i = 0; i < e.ans.length; i++) {
        const y = r + (dir === 'D' ? i : 0), x = c + (dir === 'A' ? i : 0), K = y * 100 + x, o = at.get(K);
        if (y > 15 || x > 15 || (o && (o.L !== e.ans[i] || o.d === dir))) throw new Error('código');
        at.set(K, { L: e.ans[i], d: dir });
      }
      words.push({ ...e, r, c, dir });
    }
    return assemble(words);
  }
  const cellsOf = (pz, e) => U.range(e.ans.length).map(k => (e.r + (e.dir === 'D' ? k : 0)) * pz.w + e.c + (e.dir === 'A' ? k : 0));

  const LESSONS = [
    { id: 'regras', title: 'Como funciona', tier: 0, pages: [
      { html: '<p>Cada palavra começa numa casa numerada e segue para a direita (<b>horizontal</b>) ou para baixo (<b>vertical</b>). As dicas estão listadas pelo número.</p><p>Onde duas palavras se cruzam, elas dividem a mesma letra.</p><p><b>Acentos e cedilha não contam:</b> CORAÇÃO vira CORACAO, e o Ç é escrito como C.</p><p><b>As dicas dizem a forma da resposta:</b> <b>(masc.)</b> ou <b>(fem.)</b> indica o gênero ("Da cor da neve (masc.)" é BRANCO, não BRANCA); <b>(pl.)</b> indica plural; dica que começa com verbo pede o verbo no infinitivo ("Mover-se na água" é NADAR).</p>' },
      { html: '<p><b>Como jogar aqui:</b> toque numa casa e digite. Toque de novo na mesma casa para trocar entre horizontal e vertical. Tocar numa dica leva até a palavra, e ao completar uma palavra você vai direto para a próxima.</p><p>No celular, tocar numa casa abre o teclado do aparelho. No computador, digite normalmente; Backspace apaga e as setas movem.</p><p>As letras não são conferidas enquanto você digita. Quando a grade fica cheia e algo não bate, o jogo avisa e oferece marcar as letras erradas.</p>' }
    ] },
    { id: 'cruzar', title: 'Use os cruzamentos', tier: 1, pages: [
      { html: '<p>1. Comece pelas palavras que você tem certeza, mesmo que estejam espalhadas.<br>2. Cada palavra certa dá letras de graça para as que cruzam com ela.<br>3. Conte as casas: saber que a resposta tem 5 letras já descarta muitas ideias.<br>4. Se travou numa palavra, pule para a próxima e volte depois com mais letras.</p>' }
    ] },
    { id: 'dicas', title: 'Lendo as dicas', tier: 2, pages: [
      { html: '<p><b>"ou"</b> na dica costuma indicar duplo sentido: "Unidade de massa ou capim" é GRAMA.</p><p>Dica no plural pede resposta no plural; dica no feminino pede resposta no feminino.</p><p>Desconfie das dicas óbvias demais: a palavra pode ser um sinônimo mais curto ou mais formal.</p><p>Terminações comuns ajudam a completar: -ÇÃO, -MENTE, -EIRO, -ADO.</p>' }
    ] },
    { id: 'mestre', title: 'Vocabulário raro', tier: 4, pages: [
      { html: '<p>Nos níveis altos aparecem palavras menos usadas. Algumas estratégias:</p><p>1. Pense em prefixos e radicais: "in-" (negação), "ex-" (para fora), "-fobia" (medo).<br>2. Use as vogais dos cruzamentos: em português, poucas palavras têm três consoantes seguidas.<br>3. Revele uma letra quando travar: perder uma estrela é melhor do que desistir, e você aprende a palavra.</p>' }
    ] }
  ];

  function play(el, pz, ctx) {
    const { w, h } = pz; let ent = Array(w * h).fill(''), hist = [], cur = 0, dir = 'A', bad = new Set(), revealed = new Set();
    const across = pz.words.filter(e => e.dir === 'A'), down = pz.words.filter(e => e.dir === 'D');
    const wordAt = (i, d) => pz.words.find(e => e.dir === d && cellsOf(pz, e).includes(i));
    cur = cellsOf(pz, pz.words[0])[0]; dir = pz.words[0].dir;
    el.board.innerHTML = `<div class="cw-bar"><button type="button" class="nav" data-m="-1" aria-label="Dica anterior">‹</button><p class="cw-q"></p><button type="button" class="nav" data-m="1" aria-label="Próxima dica">›</button></div><div class="cw-grid" style="--w:${w};--h:${h}"></div><input class="cw-in" type="text" aria-label="Letra da casa escolhida" autocomplete="off" autocorrect="off" autocapitalize="characters" spellcheck="false" enterkeyhint="next" value=" ">`;
    el.side.innerHTML = `<div class="row-btns"><button type="button" class="btn" data-a="word">Revelar esta palavra${ctx.price ? ctx.price('answer') : ''}</button></div><p class="small muted cw-note">Quando a grade estiver cheia, o jogo avisa se alguma letra não bate.</p><div class="cw-lists"><div><h3 class="h3">Horizontais</h3><ol class="cl" data-d="A"></ol></div><div><h3 class="h3">Verticais</h3><ol class="cl" data-d="D"></ol></div></div>`;
    const grid = el.board.querySelector('.cw-grid'), q = el.board.querySelector('.cw-q');
    const numAt = {}; pz.words.forEach(e => numAt[e.r * w + e.c] = e.num);
    // a wrong letter counts only once its word is complete and settled (CDL.wordMistakes)
    const mk = CDL.wordMistakes(pz.words.map(e => cellsOf(pz, e)), () => ctx.recount && ctx.recount());
    function render() {
      const wd = wordAt(cur, dir) || wordAt(cur, dir === 'A' ? 'D' : 'A'); if (wd) dir = wd.dir;
      const inW = new Set(wd ? cellsOf(pz, wd) : []);
      let s = '';
      for (let i = 0; i < w * h; i++) {
        if (!pz.sol[i]) { s += '<span class="blk"></span>'; continue; }
        const cls = ['cc']; if (i === cur) cls.push('cur'); else if (inW.has(i)) cls.push('inw'); if (bad.has(i)) cls.push('bad'); if (revealed.has(i)) cls.push('rev');
        s += `<button type="button" class="${cls.join(' ')}" data-i="${i}" ${ent[i] ? '' : `aria-label="casa vazia${numAt[i] ? `, ${numAt[i]}` : ''}"`}>${numAt[i] ? `<sup aria-hidden="true">${numAt[i]}</sup>` : ''}${ent[i]}</button>`;
      }
      grid.innerHTML = s;
      q.innerHTML = wd ? `<b>${wd.num} ${wd.dir === 'A' ? 'Horizontal' : 'Vertical'}</b> ${U.esc(wd.clue)} <span class="muted">(${wd.ans.length})</span>` : '';
      el.side.querySelectorAll('.cl').forEach(ol => {
        const L = ol.dataset.d === 'A' ? across : down;
        ol.innerHTML = L.map(e => `<li data-n="${e.num}" class="${e === wd ? 'on' : ''}${cellsOf(pz, e).every(i => ent[i]) ? ' full' : ''}"><b>${e.num}</b> ${U.esc(e.clue)} <span class="muted">(${e.ans.length})</span></li>`).join('');
      });
    }
    function move(step) { const wd = wordAt(cur, dir); if (!wd) return; const cs = cellsOf(pz, wd), k = cs.indexOf(cur) + step; if (k >= 0 && k < cs.length) cur = cs[k]; }
    const full = () => pz.sol.every((L, i) => !L || ent[i]);
    // the grid is full but not solved: say so once, free, and offer to mark the wrong letters (a paid check)
    function fullWrong() {
      ctx.say('<p>A grade está cheia, mas alguma letra não bate. Releia as dicas das palavras em que você tem menos certeza.</p>',
        [{ label: 'Marcar as letras erradas', kind: 'check', fn: () => { bad = new Set(U.range(w * h).filter(i => ent[i] && ent[i] !== pz.sol[i])); ctx.say(`${bad.size === 1 ? 'A letra errada está marcada' : `As ${bad.size} letras erradas estão marcadas`} em vermelho.`); render(); } }]);
    }
    // the next word with an empty box, after the current one (in clue order): its first empty box
    function nextWord() {
      const k = pz.words.indexOf(wordAt(cur, dir));
      for (let s = 1; s <= pz.words.length; s++) {
        const e = pz.words[(k + s) % pz.words.length], gap = cellsOf(pz, e).find(i => !ent[i]);
        if (gap != null) { dir = e.dir; cur = gap; return; }
      }
    }
    function type(ch) {
      const wasFull = full(), wd = wordAt(cur, dir), cs = wd ? cellsOf(pz, wd) : [], atEnd = cs.indexOf(cur) === cs.length - 1, wasDone = cs.every(i => ent[i]);
      hist.push(ent.slice()); if (hist.length > 300) hist.shift();
      if (ch === 'BS') { if (!ent[cur]) move(-1); if (!revealed.has(cur)) ent[cur] = ''; bad.delete(cur); }
      else {
        if (!revealed.has(cur)) ent[cur] = ch; bad.delete(cur); move(1);
        // a word just finished (or its last box typed): on to the next word
        if (wd && (atEnd || !wasDone) && cs.every(i => ent[i])) nextWord();
      }
      render(); ctx.save();
      if (pz.sol.every((L, i) => L === ent[i])) ctx.solved();
      else if (!wasFull && full()) fullWrong();
    }
    function jump(m) { const i = pz.words.indexOf(wordAt(cur, dir)); const e = pz.words[(i + m + pz.words.length) % pz.words.length]; dir = e.dir; cur = cellsOf(pz, e)[0]; render(); }
    grid.addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (!b) return; const i = +b.dataset.i; if (i === cur && wordAt(i, dir === 'A' ? 'D' : 'A')) dir = dir === 'A' ? 'D' : 'A'; cur = i; if (!wordAt(cur, dir)) dir = dir === 'A' ? 'D' : 'A'; render(); keys(); });
    // the device's own keyboard: a hidden field takes what is typed (phones send no usable key on keydown, only the
    // text). It holds one space, so Backspace on an empty box still arrives as a deletion
    const inp = el.board.querySelector('.cw-in');
    const keys = () => inp.focus({ preventScroll: true });
    inp.addEventListener('beforeinput', e => { if (/^delete/.test(e.inputType)) { e.preventDefault(); type('BS'); } });
    inp.addEventListener('input', () => {
      const v = inp.value; inp.value = ' ';
      if (!v) return type('BS');
      for (const ch of norm(v)) type(ch);
    });
    el.board.querySelectorAll('.nav').forEach(b => b.onclick = () => { jump(+b.dataset.m); keys(); });
    el.side.addEventListener('click', e => {
      const li = e.target.closest('li[data-n]');
      if (li) { const d = li.parentElement.dataset.d, wd = pz.words.find(x => x.dir === d && x.num === +li.dataset.n); dir = d; cur = cellsOf(pz, wd)[0]; render(); keys(); return; }
      const a = e.target.closest('[data-a]'); if (!a) return;
      if (a.dataset.a === 'word') { const wd = wordAt(cur, dir); if (!wd || !ctx.can('answer')) return; ctx.assist('answer'); hist.push(ent.slice()); for (const i of cellsOf(pz, wd)) { ent[i] = pz.sol[i]; revealed.add(i); bad.delete(i); } ctx.say(`<b>${wd.word.toUpperCase()}</b>: ${U.esc(wd.clue)}.`); render(); ctx.save(); if (pz.sol.every((L, i) => L === ent[i])) ctx.solved(); }
    });
    const onKey = e => {
      if (e.ctrlKey || e.metaKey || e.altKey || document.querySelector('.modal')) return;
      const k = norm(e.key);
      // in the hidden field, letters and deletions come through its input events
      if (e.target === inp && (e.key.length === 1 || e.key === 'Backspace' || e.key === 'Unidentified' || e.key === 'Process')) return;
      if (e.key.length === 1 && k.length === 1) { type(k); e.preventDefault(); return; }
      if (e.key === 'Backspace') { type('BS'); e.preventDefault(); return; }
      if (e.key === 'Tab' || e.key === 'Enter') { jump(e.shiftKey ? -1 : 1); e.preventDefault(); return; }
      const mv = { ArrowRight: [0, 1, 'A'], ArrowLeft: [0, -1, 'A'], ArrowDown: [1, 0, 'D'], ArrowUp: [-1, 0, 'D'] }[e.key];
      if (mv) {
        e.preventDefault();
        if (dir !== mv[2] && wordAt(cur, mv[2])) { dir = mv[2]; render(); return; }
        let y = (cur / w | 0) + mv[0], x = cur % w + mv[1];
        while (y >= 0 && y < h && x >= 0 && x < w) { if (pz.sol[y * w + x]) { cur = y * w + x; break; } y += mv[0]; x += mv[1]; }
        render();
      }
    };
    document.addEventListener('keydown', onKey);
    function hint() {
      let i = cur; if (!pz.sol[i] || ent[i] === pz.sol[i]) { const wd = wordAt(cur, dir); i = (wd ? cellsOf(pz, wd) : []).find(x => ent[x] !== pz.sol[x]) ?? U.range(w * h).find(x => pz.sol[x] && ent[x] !== pz.sol[x]); }
      if (i == null) return; ctx.assist(); cur = i; const wd = wordAt(i, dir) || wordAt(i, dir === 'A' ? 'D' : 'A'); render();
      ctx.say(`<p>Olhe a casa destacada${wd ? `, na palavra ${wd.num} ${wd.dir === 'A' ? 'horizontal' : 'vertical'}: <i>${U.esc(wd.clue)}</i>` : ''}. ${ent[i] ? 'A letra que está ali não é a certa.' : 'Que letra cruza ali?'}</p>`, [{ label: 'Revelar a letra', fn: () => { hist.push(ent.slice()); ent[i] = pz.sol[i]; revealed.add(i); bad.delete(i); ctx.say(''); render(); ctx.save();
        if (pz.sol.every((L, j) => L === ent[j])) ctx.solved(); } }]);
    }
    render();
    return {
      hint, undo() { if (hist.length) { ent = hist.pop(); bad.clear(); render(); ctx.save(); } }, restart() { ent = Array(w * h).fill(''); hist = []; bad.clear(); revealed.clear(); mk.reset(); render(); },
      // wrong letters in complete, settled words: the app counts them as mistakes and offers help after a run of them
      wrong: () => mk.count(i => ent[i], i => ent[i] === pz.sol[i]),
      getState: () => ({ e: ent, r: [...revealed] }), setState(s) { if (s && s.e) { ent = s.e; revealed = new Set(s.r); render(); } },
      destroy() { mk.stop(); document.removeEventListener('keydown', onKey); }
    };
  }

  const thumb = '<svg viewBox="0 0 90 90" aria-hidden="true"><g fill="var(--paper)" stroke="currentColor" stroke-width="2.5"><rect x="4" y="34" width="16" height="16"/><rect x="20" y="34" width="16" height="16"/><rect x="36" y="34" width="16" height="16"/><rect x="52" y="34" width="16" height="16"/><rect x="68" y="34" width="16" height="16"/><rect x="36" y="2" width="16" height="16"/><rect x="36" y="18" width="16" height="16"/><rect x="36" y="50" width="16" height="16" fill="var(--hl)"/><rect x="36" y="66" width="16" height="16"/></g><g font-size="11" font-weight="800" text-anchor="middle" fill="currentColor"><text x="12" y="46">L</text><text x="28" y="46">Ó</text><text x="44" y="46">G</text><text x="60" y="46">I</text><text x="76" y="46">C</text><text x="44" y="14">J</text><text x="44" y="30">O</text><text x="44" y="62">O</text><text x="44" y="78">S</text></g></svg>';

  // exercises (CDL.drill): on these lesson pages the player does the step instead of reading it
  for (const [id, p, t] of [
    ['regras', 0, { ask: 'Dica: <i>Da cor da neve (masc.)</i>, 6 casas. Qual é a resposta?', opts: ['BRANCO', 'BRANCA', 'NEVADO', 'CLARO'], ans: 0,
      why: ['', '(masc.) pede a forma masculina: BRANCA é feminino.', 'NEVADO quer dizer coberto de neve, não a cor.', 'CLARO tem 5 letras, e a palavra tem 6 casas.'],
      ok: '(masc.) pede o masculino e a palavra tem 6 casas: B-R-A-N-C-O.' }],
    ['dicas', 0, { ask: 'Dica: <i>Unidade de massa ou capim</i>, 5 casas. Qual é a resposta?', opts: ['GRAMA', 'QUILO', 'FENO', 'METRO'], ans: 0,
      why: ['', 'QUILO é unidade de massa, mas não é capim.', 'FENO é capim seco, mas não é unidade de massa (e tem 4 letras).', 'METRO mede comprimento, não massa.'],
      ok: 'O "ou" mostra dois sentidos da mesma palavra: GRAMA é unidade de massa e também capim.' }]
  ]) LESSONS.find(L => L.id === id).pages[p].try = t;
  CDL.register({
    id: 'cruzadas', answer: pz => pz.words.map(e => e.ans), ver: 2, need: ['js/words.js'], name: 'Palavras cruzadas', tagline: 'Dicas em português, acentos ignorados.', win: 'Você vence quando todas as palavras, na horizontal e na vertical, estão preenchidas corretamente.', accent: 'cw', thumb,
    tiers: TIERS, lessons: LESSONS, generate, code, decode, play, _test: { generate }
  });
})();
