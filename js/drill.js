// Lesson exercises, loaded with the first lesson or tutorial (js/app.js), not with the home screen
(() => {
  // A short exercise inside a lesson or the tutorial: the player does the move instead of reading about it.
  // x.ask: the task. x.cols + x.cells: a small board (each cell a text or { v, c: classes, s: style }); x.hl:
  // cells to highlight. Then one of: x.pick: the cells to tap (all of them), x.mark the text they get, x.no(i)
  // why another cell is wrong; x.walk: { sol, no(seq, i) } a path to draw from sol[0] through every cell, ending
  // at the last cell of sol; x.opts + x.ans: a choice, x.why[k] why option k is wrong. x.ok: the explanation
  // shown once solved. After two misses the answer can be shown. done() runs once, when it is solved.
  CDL.drill = function (el, x, done) {
    const cells = (x.cells || []).map(c => c && typeof c === 'object' ? c : { v: c == null ? '' : String(c) });
    const cols = x.cols || cells.length, got = new Set(), hl = new Set(x.hl || []);
    let seq = x.walk ? [x.walk.sol[0]] : [], miss = 0, over = false, bad = -1;
    el.innerHTML = `<div class="drill"><p class="dr-q"><b>Sua vez:</b> ${x.ask}</p>${cells.length ? `<div class="dr-g${x.wide ? ' wide' : ''}" style="--cols:${cols}"></div>` : ''}${x.opts ? `<div class="dr-o">${x.opts.map((o, k) => `<button type="button" class="btn" data-o="${k}">${o}</button>`).join('')}</div>` : ''}<p class="dr-f" aria-live="polite"></p><div class="dr-b"></div></div>`;
    el.firstChild.spec = x; // the browser tests read the task from here
    const grid = el.querySelector('.dr-g'), say = el.querySelector('.dr-f'), more = el.querySelector('.dr-b');
    const tap = !!(x.pick || x.walk), near = (a, b) => Math.abs(((a / cols) | 0) - ((b / cols) | 0)) + Math.abs(a % cols - b % cols) === 1;
    function draw() {
      if (!grid) return;
      grid.innerHTML = cells.map((c, i) => {
        const k = seq.indexOf(i), cls = `dr-c ${c.c || ''}${hl.has(i) ? ' hl' : ''}${got.has(i) || k >= 0 ? ' on' : ''}${i === bad ? ' bad' : ''}${x.walk && k === seq.length - 1 ? ' end' : ''}`;
        const v = got.has(i) && x.mark ? x.mark : c.v || (k >= 0 ? '•' : '');
        const lab = `Linha ${((i / cols) | 0) + 1}, coluna ${i % cols + 1}${c.v ? ': ' + c.v : ''}`;
        return tap ? `<button type="button" class="${cls}" data-i="${i}" aria-label="${lab}"${c.s ? ` style="${c.s}"` : ''}>${v}</button>` : `<span class="${cls}"${c.s ? ` style="${c.s}"` : ''}>${v}</span>`;
      }).join('');
    }
    function win(shown) {
      over = true; more.innerHTML = '';
      say.className = 'dr-f good'; say.innerHTML = `${shown ? '<b>Resposta:</b> ' : '<b>Isso!</b> '}${x.ok || ''}`;
      el.querySelectorAll('[data-o]').forEach(b => { b.disabled = true; if (+b.dataset.o === x.ans) b.classList.add('pri'); });
      draw(); done && done();
    }
    function wrong(msg) {
      miss++; say.className = 'dr-f bad'; say.innerHTML = msg;
      if (miss >= 2 && !more.innerHTML) {
        more.innerHTML = '<button type="button" class="btn ghost sm">Ver a resposta</button>';
        more.firstChild.onclick = () => { if (x.pick) x.pick.forEach(i => got.add(i)); if (x.walk) seq = x.walk.sol.slice(); win(true); };
      }
    }
    if (grid) grid.addEventListener('click', e => {
      const b = e.target.closest('[data-i]'); if (!b || over) return; const i = +b.dataset.i; bad = -1;
      if (x.pick) {
        if (got.has(i)) return;
        if (x.pick.includes(i)) { got.add(i); say.className = 'dr-f'; say.textContent = got.size < x.pick.length ? `Certo. Falta${x.pick.length - got.size > 1 ? 'm' : ''} ${x.pick.length - got.size}.` : ''; draw(); if (got.size === x.pick.length) win(); return; }
        bad = i; draw(); return wrong(typeof x.no === 'function' ? x.no(i) : x.no || 'Esta casa não.');
      }
      // walk: a visited cell cuts the path back to it; otherwise the path grows by one neighbouring cell
      const k = seq.indexOf(i);
      if (k >= 0) { seq = seq.slice(0, k + 1); say.textContent = ''; return draw(); }
      const last = seq[seq.length - 1], end = x.walk.sol[x.walk.sol.length - 1];
      const why = !near(last, i) ? 'O caminho só anda para uma casa vizinha, na horizontal ou na vertical, a partir da ponta.'
        : i === end && seq.length < cells.length - 1 ? 'Esta é a casa final: ela só pode ser a última, depois de todas as outras.' : x.walk.no && x.walk.no(seq, i);
      if (why) { bad = i; draw(); return wrong(why); }
      seq.push(i); say.textContent = '';
      if (seq.length === cells.length) return win();
      if (!cells.some((_, j) => near(i, j) && !seq.includes(j))) { bad = i; wrong('Sem saída: daqui não há casa livre ao lado. Toque numa casa do caminho para voltar até ela.'); }
      draw();
    });
    el.querySelectorAll('[data-o]').forEach(b => b.onclick = () => {
      if (over) return; const k = +b.dataset.o;
      if (k === x.ans) return win();
      b.disabled = true; wrong((x.why || [])[k] || 'Não é essa.');
    });
    draw();
  };
})();
