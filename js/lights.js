// Interruptores (lights out): touching a light flips it and its four neighbours; turn every light off. Board sizes are
// those where the flip matrix is invertible over GF(2), so every board has exactly one set of touches that solves it, and
// the puzzle is built from that set. The solver below (Gaussian elimination) finds it again for the hints.
(() => {
  const { U } = CDL;
  const TIERS = [
    { name: 'Iniciante', desc: 'Painel 3×3, quatro toques.', n: 3, k: 4, lesson: 'regras' },
    { name: 'Fácil', desc: 'Painel 6×6, quatro toques.', n: 6, k: 4, lesson: 'regras' },
    { name: 'Médio', desc: 'Painel 7×7, oito toques.', n: 7, k: 8, lesson: 'perseguir' },
    { name: 'Difícil', desc: 'Painel 8×8, doze toques.', n: 8, k: 12, lesson: 'perseguir' },
    { name: 'Mestre', desc: 'Painel 10×10, dezesseis toques.', n: 10, k: 16, lesson: 'topo' }
  ];
  const flips = (n, i) => { const y = (i / n) | 0, x = i % n, o = [i]; if (y) o.push(i - n); if (y < n - 1) o.push(i + n); if (x) o.push(i - 1); if (x < n - 1) o.push(i + 1); return o; };
  const press = (n, st, i) => { for (const j of flips(n, i)) st[j] ^= 1; };

  // the touches that turn every light off, or null when the board has no unique answer
  function solve(n, lights) {
    const N = n * n, rows = U.range(N).map(r => { const row = new Uint8Array(N + 1); for (const j of flips(n, r)) row[j] = 1; row[N] = lights[r]; return row; });
    for (let c = 0, r = 0; c < N; c++, r++) {
      const p = rows.findIndex((row, k) => k >= r && row[c]); if (p < 0) return null;
      [rows[r], rows[p]] = [rows[p], rows[r]];
      for (let k = 0; k < N; k++) if (k !== r && rows[k][c]) for (let j = c; j <= N; j++) rows[k][j] ^= rows[r][j];
    }
    return U.range(N).filter(i => rows[i][N]);
  }

  function generate(t, r) {
    const { n, k } = TIERS[t], N = n * n;
    for (;;) {
      const sol = U.shuffle(r, U.range(N)).slice(0, k).sort((a, b) => a - b), lights = new Uint8Array(N);
      sol.forEach(i => press(n, lights, i));
      // a light pattern that already looks solved in a corner is dull: ask for most rows to have something lit
      if (U.range(n).filter(y => U.range(n).some(x => lights[y * n + x])).length < Math.min(n, k) * .6) continue;
      return { n, t, lights: Array.from(lights), sol };
    }
  }

  // (4×4, 5×5 and 9×9 panels have puzzles with more than one answer, so the sizes skip them)
  // ---------- board ----------
  function boardHTML(pz, st, opt = {}) {
    const { n } = pz, hl = new Set(opt.hl || []);
    let h = `<div class="lz-board" role="group" aria-label="Painel" style="--n:${n}">`;
    for (let i = 0; i < n * n; i++) {
      const cls = ['lzc', st[i] ? 'on' : '']; if (hl.has(i)) cls.push('hl');
      h += `<button type="button" class="${cls.join(' ')}" data-i="${i}" aria-label="linha ${((i / n) | 0) + 1} coluna ${i % n + 1}: ${st[i] ? 'acesa' : 'apagada'}"></button>`;
    }
    return h + '</div>';
  }

  const ex = n => { const s = new Uint8Array(n * n); press(n, s, 4); return s; };
  const LESSONS = [
    { id: 'regras', title: 'As regras', tier: 0, pages: [
      { html: `<p>Tocar numa luz <b>inverte</b> ela e as quatro vizinhas (em cima, embaixo e dos lados): as acesas apagam, as apagadas acendem.</p><div class="ex">${boardHTML({ n: 3 }, ex(3))}</div><p>Aqui, um toque no centro acendeu a cruz. Tocar de novo no centro apaga tudo: <b>tocar duas vezes na mesma casa desfaz</b>, e a ordem dos toques não importa.</p><p>O objetivo é <b>apagar todas as luzes</b>. Cada painel tem um conjunto exato de toques que resolve, e os níveis dizem quantos são.</p>` }
    ] },
    { id: 'perseguir', title: 'Perseguindo as luzes', tier: 2, pages: [
      { html: '<p>Há um método que sempre avança: <b>linha por linha, de cima para baixo</b>, toque na casa logo abaixo de cada luz acesa. Isso apaga a luz de cima sem mexer nas linhas que você já limpou.</p><p>No fim, todas as luzes acesas ficam na última linha. Se sobrar alguma, o segredo está em escolher certos toques na <b>primeira linha</b> e perseguir de novo.</p>' }
    ] },
    { id: 'topo', title: 'O truque da primeira linha', tier: 4, pages: [
      { html: '<p>Depois de perseguir as luzes, o que sobra na última linha diz exatamente quais casas da primeira linha você precisava ter tocado. Anote o padrão que sobrou, toque essas casas lá em cima e persiga outra vez.</p><p>Se não lembrar a tabela, use a dica: ela mostra um toque da solução mais curta, calculada resolvendo o sistema de luzes.</p>' }
    ] }
  ];

  function play(el, pz, ctx) {
    const { n } = pz, N = n * n;
    let st = Uint8Array.from(pz.lights), hist = [], hl = null, taps = 0;
    el.board.innerHTML = '<div class="lz-wrap"></div>';
    el.side.innerHTML = `<p class="lz-info" aria-live="polite"></p><p class="muted small">Toque numa luz para inverter ela e as vizinhas. Apague todas.</p>`;
    const wrap = el.board.firstChild, info = el.side.querySelector('.lz-info');
    const render = () => { wrap.innerHTML = boardHTML(pz, st, { hl }); info.innerHTML = `Acesas: <b>${st.reduce((a, b) => a + b, 0)}</b> · toques: <b>${taps}</b> · mínimo: ${pz.sol.length}`; };
    function tap(i) { hist.push([st.slice(), taps]); press(n, st, i); taps++; hl = null; render(); ctx.save(); if (st.every(v => !v)) { const extra = taps - 2 * pz.sol.length; if (extra > 0) ctx.mistake(Math.ceil(extra / 2)); ctx.solved(); } } // taps far beyond the minimum count as mistakes
    wrap.addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (b) tap(+b.dataset.i); });
    function hint() {
      ctx.assist();
      const x = solve(n, st);
      // prefer the chasing move (under a lit cell) when it belongs to the answer, so the hints follow the lesson
      const chase = x.find(i => i >= n && st[i - n]);
      const i = chase ?? x[0];
      hl = [i]; render();
      const at = k => `linha ${((k / n) | 0) + 1}, coluna ${k % n + 1}`;
      const why = chase != null ? `A luz da ${at(chase - n)} está acesa. Toque logo abaixo dela (${at(chase)}): o toque inverte a casa de cima, que apaga, e não mexe nas linhas acima dela. Depois continue descendo, linha por linha.`
        : `Pelo cálculo do painel, a menor solução daqui tem ${x.length} toque${x.length > 1 ? 's' : ''}, e a ${at(i)} é um deles. A ordem dos toques não importa.`;
      ctx.say(`<p>${why}</p>`, [{ label: 'Tocar', fn: () => { ctx.say(''); tap(i); } }]);
    }
    render();
    return {
      hint,
      undo() { if (hist.length) { [st, taps] = hist.pop(); hl = null; render(); ctx.save(); } },
      restart() { st = Uint8Array.from(pz.lights); hist = []; taps = 0; hl = null; render(); },
      getState: () => ({ st: Array.from(st), taps }), setState(s) { if (s && Array.isArray(s.st) && s.st.length === N) { st = Uint8Array.from(s.st); taps = +s.taps || 0; render(); } },
      destroy() { }
    };
  }
  const thumb = '<svg viewBox="0 0 90 90" aria-hidden="true"><rect x="3" y="3" width="84" height="84" rx="4" fill="none" stroke="currentColor" stroke-width="3"/><g fill="currentColor">' + U.range(9).map(k => `<rect x="${11 + (k % 3) * 24}" y="${11 + ((k / 3) | 0) * 24}" width="20" height="20" rx="4" ${[1, 3, 4, 5, 7].includes(k) ? '' : 'opacity=".2"'}/>`).join('') + '</g></svg>';
  // exercises (CDL.drill): on these lesson pages the player does the step instead of reading it
  for (const [id, p, t] of [
    ['regras', 0, { ask: 'Apague as 5 luzes acesas com <b>um</b> toque.', cols: 3, cells: ['', { c: 'lit' }, '', { c: 'lit' }, { c: 'lit' }, { c: 'lit' }, '', { c: 'lit' }, ''], pick: [4], mark: '✓',
      no: i => [0, 2, 6, 8].includes(i) ? 'Um canto inverte ele e 2 vizinhas: acenderia o canto e apagaria só 2 luzes.' : 'Esta casa inverte ela e 3 vizinhas: apagaria algumas luzes e acenderia cantos.',
      ok: 'O centro inverte ele e as 4 vizinhas: exatamente as 5 luzes acesas. Um toque apaga tudo.' }],
    ['perseguir', 0, { ask: 'Pelo método de perseguir, há uma luz acesa na linha 1. Toque onde vai o próximo toque.', cols: 3, cells: ['', { c: 'lit' }, '', '', '', '', '', '', ''], pick: [4], mark: '✓',
      no: i => i === 1 ? 'Tocar na própria luz apagaria ela, mas acenderia as vizinhas da linha 1. No método, o toque vai logo abaixo.' : 'No método, o toque vai na casa logo abaixo da luz acesa.',
      ok: 'Tocar logo abaixo apaga a luz de cima sem mexer no resto da linha 1. O que acende fica nas linhas de baixo, e você continua descendo.' }]
  ]) LESSONS.find(L => L.id === id).pages[p].try = t;
  CDL.register({ id: 'luzes', name: 'Interruptores', tagline: 'Cada toque inverte a cruz. Apague tudo.', win: 'Você vence quando todas as luzes do painel estão apagadas.', accent: 'lz', ver: 2, thumb, tiers: TIERS, lessons: LESSONS, generate, play, _test: { generate, solve, press } });
})();
