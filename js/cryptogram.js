// Criptograma (cryptogram): a Brazilian proverb with every letter swapped for another. Crack the substitution.
(() => {
  const { U } = CDL;
  const PROVERBS = `Água mole em pedra dura tanto bate até que fura|Quem tem boca vai a Roma|De grão em grão a galinha enche o papo|Mais vale um pássaro na mão do que dois voando|Quem não tem cão caça com gato|Em boca fechada não entra mosquito|Cão que ladra não morde|Deus ajuda quem cedo madruga|A pressa é inimiga da perfeição|Quem espera sempre alcança|Filho de peixe peixinho é|Quem com ferro fere com ferro será ferido|Antes tarde do que nunca|Diga-me com quem andas e te direi quem és|Cada macaco no seu galho|Pimenta nos olhos dos outros é refresco|Quem semeia vento colhe tempestade|Uma andorinha só não faz verão|Casa de ferreiro, espeto de pau|O seguro morreu de velho|Quem ri por último ri melhor|Gato escaldado tem medo de água fria|A cavalo dado não se olham os dentes|Depois da tempestade vem a bonança|Quem vê cara não vê coração|Nem tudo que reluz é ouro|O hábito não faz o monge|Devagar se vai ao longe|Em terra de cego quem tem um olho é rei|Para bom entendedor meia palavra basta|Onde há fumaça há fogo|Quem não arrisca não petisca|Mais vale prevenir do que remediar|A união faz a força|O que os olhos não veem o coração não sente|Quem procura acha|Macaco velho não mete a mão em cumbuca|Ladrão que rouba ladrão tem cem anos de perdão|Quem tudo quer tudo perde|Roupa suja se lava em casa|Santo de casa não faz milagre|Errar é humano|A ocasião faz o ladrão|Tempo é dinheiro|Quem canta seus males espanta|Há males que vêm para bem|Quem avisa amigo é|Uma mão lava a outra|Pau que nasce torto morre torto|Água parada não move moinho|Quem não chora não mama|Saco vazio não para em pé|Cachorro mordido de cobra tem medo de linguiça|Vaso ruim não quebra|O apressado come cru|Panela velha é que faz comida boa|Quem casa quer casa|Querer é poder|A esperança é a última que morre|Promessa é dívida|De médico e louco todo mundo tem um pouco|Amigos, amigos, negócios à parte|O pior cego é aquele que não quer ver|Recordar é viver|Quem não deve não teme|Cada cabeça, uma sentença|Quem é vivo sempre aparece|Dinheiro não traz felicidade|Nada como um dia após o outro|O peixe morre pela boca|Rei morto, rei posto|Quem planta colhe|Mente vazia, oficina do diabo|Uma coisa é uma coisa, outra coisa é outra coisa|Quem dá aos pobres empresta a Deus|Mais vale quem Deus ajuda do que quem cedo madruga|Olho por olho, dente por dente|Cobra que não anda não engole sapo|Quem não se comunica se trumbica|Aqui se faz, aqui se paga|Quem muito escolhe pouco acerta|Longe dos olhos, perto do coração|Quem conta um conto aumenta um ponto|É dando que se recebe|Quem guarda tem|Não se faz omelete sem quebrar os ovos|Tristeza não paga dívidas|Mais vale um gosto do que seis vinténs|Cada um sabe onde aperta o sapato|O barato sai caro|Quem com porcos se mistura farelo come|Pau que bate em Chico bate em Francisco|Em casa de enforcado não se fala em corda|Os últimos serão os primeiros|O que é do homem o bicho não come|Cada um por si e Deus por todos|Mar calmo nunca fez bom marinheiro|Mais vale só do que mal acompanhado|A mentira tem perna curta|Quem bate esquece, quem apanha não esquece|Quem tem padrinho não morre pagão|Sapo de fora não chia|Quem quer faz, quem não quer manda|Bem está o que bem acaba|Cada qual com seu igual|Quem não é visto não é lembrado|Galinha velha é que dá bom caldo|Depois da casa arrombada, tranca de ferro|Não adianta chorar pelo leite derramado|Quem vai ao vento perde o assento|O sol nasce para todos|Nem oito nem oitenta|Quem cala consente|Quem ama o feio bonito lhe parece|A fome é o melhor tempero|Cada panela tem sua tampa|Uma imagem vale mais que mil palavras|Águas passadas não movem moinhos|Falar é fácil, fazer é que é difícil|De boas intenções o inferno está cheio|Quem tem telhado de vidro não atira pedra no vizinho|A voz do povo é a voz de Deus|Quem é rei nunca perde a majestade|Um dia é da caça, outro do caçador|O amor é cego|Em time que está ganhando não se mexe|Quem dá o que tem a mais não é obrigado|Gentileza gera gentileza|A prática leva à perfeição|Quem não tem dinheiro não tem vícios`.split('|');
  const norm = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase();
  const letters = s => norm(s).replace(/[^A-Z]/g, '');
  const TIERS = [
    { name: 'Iniciante', desc: 'Ditados curtos, 6 letras já reveladas.', max: 26, min: 0, reveal: 6, lesson: 'regras' },
    { name: 'Fácil', desc: 'Ditados curtos, 4 letras reveladas.', max: 32, min: 0, reveal: 4, lesson: 'curtas' },
    { name: 'Médio', desc: '2 letras reveladas.', max: 40, min: 18, reveal: 2, lesson: 'frequencia' },
    { name: 'Difícil', desc: '1 letra revelada.', max: 60, min: 22, reveal: 1, lesson: 'padroes' },
    { name: 'Mestre', desc: 'Nenhuma letra revelada.', max: 99, min: 28, reveal: 0, lesson: 'padroes' }
  ];
  const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  function generate(t, r) {
    const T = TIERS[t];
    const opts = PROVERBS.filter(d => { const n = letters(d).length; return n <= T.max && n >= T.min; });
    const text = U.pick(r, opts), plain = norm(text);
    // substitution where no letter maps to itself
    let key; do { key = U.shuffle(r, [...ABC]); } while (key.some((c, i) => c === ABC[i]));
    const enc = {}; [...ABC].forEach((c, i) => enc[c] = key[i]);
    const used = [...new Set(letters(text))];
    // which letters to reveal: picked at random among the letters actually used
    const given = U.shuffle(r, used.slice()).slice(0, T.reveal).map(c => enc[c]);
    return { text, plain, enc, given };
  }
  const FREQ = 'AEOSRINDMUTCLPVGHQBFZJXKWY';
  const LESSONS = [
    { id: 'regras', title: 'As regras', tier: 0, pages: [
      { html: '<p>Um ditado popular foi escondido: cada letra foi trocada por outra, sempre a mesma. Se o <b>E</b> virou <b>K</b>, todo K da frase é um E.</p><p>Nenhuma letra fica igual a ela mesma. Acentos e cedilha foram tirados.</p><p><b>Como jogar aqui:</b> toque numa casa e digite a letra que você acha. Ela é preenchida em todas as casas com o mesmo código. Apagar: tecla ⌫.</p>' }
    ] },
    { id: 'curtas', title: 'Palavras curtas', tier: 1, pages: [
      { html: '<p>Comece pelas palavras pequenas:</p><p><b>1 letra:</b> quase sempre A, E ou O.<br><b>2 letras:</b> DE, DO, DA, EM, NO, NA, UM, SE, OS, AS, OU, HA.<br><b>3 letras:</b> QUE, NAO, COM, UMA, POR, SEM, MAS.</p><p>Uma palavra de 3 letras que aparece duas vezes num ditado é quase sempre QUE ou NAO. E "QUEM" é muito comum em ditados!</p>' }
    ] },
    { id: 'frequencia', title: 'Frequência das letras', tier: 2, pages: [
      { html: '<p>Em português, as letras mais comuns são, em ordem: <b>A, E, O, S, R, I, N, D, M, U</b>.</p><p>Conte qual código aparece mais na frase: é bem provável que seja A, E ou O. O contador embaixo de cada letra no painel mostra isso.</p><p>Palavras terminadas no mesmo código costumam terminar em A, O, S ou E.</p>' }
    ] },
    { id: 'padroes', title: 'Padrões e ditados', tier: 3, pages: [
      { html: '<p>Procure letras repetidas dentro da palavra: um código duplo no meio quase sempre é <b>RR</b> ou <b>SS</b>.</p><p>Final de duas letras "ÃO" vira <b>AO</b>: palavras como NAO, MAO e CAO são muito comuns.</p><p>E lembre que é um ditado conhecido: com duas ou três palavras descobertas, tente reconhecer a frase inteira.</p>' }
    ] }
  ];
  function play(el, pz, ctx) {
    const plain = pz.plain, code = [...plain].map(c => /[A-Z]/.test(c) ? pz.enc[c] : null);
    const codes = [...new Set(code.filter(Boolean))];
    const dec = {}; for (const [p, c] of Object.entries(pz.enc)) dec[c] = p;
    let g = {}, hist = [], cur = null, hl = new Set(), fixed = new Set(pz.given);
    for (const c of pz.given) g[c] = dec[c];
    const cnt = {}; code.forEach(c => c && (cnt[c] = (cnt[c] || 0) + 1));
    // a wrong letter counts only once a word using its code is complete and settled (CDL.wordMistakes); set below
    // words
    const words = []; let w = [];
    [...plain].forEach((ch, i) => { if (ch === ' ') { if (w.length) words.push(w); w = []; } else w.push(i); }); if (w.length) words.push(w);
    el.board.innerHTML = `<div class="cp-wrap"><div class="cp-txt"></div><div class="kb">${['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'].map((row, k) => `<div>${[...row].map(ch => `<button type="button" data-k="${ch}">${ch}</button>`).join('')}${k === 2 ? '<button type="button" data-k="BS" class="wide" aria-label="Apagar">⌫</button>' : ''}</div>`).join('')}</div></div>`;
    el.side.innerHTML = '<p class="muted small">Toque numa casa e digite a letra. A mesma letra aparece em todas as casas com o mesmo código. Letras em cinza já foram usadas.</p><p class="cp-live" aria-live="polite"></p><div class="cp-freq"></div>';
    const txt = el.board.querySelector('.cp-txt'), live = el.side.querySelector('.cp-live'), freq = el.side.querySelector('.cp-freq');
    function render() {
      const usedP = new Set(Object.values(g));
      txt.innerHTML = words.map(ix => `<span class="cp-w">${ix.map(i => { const c = code[i]; if (!c) return `<span class="cp-p">${U.esc(plain[i])}</span>`; const v = g[c] || ''; const dup = v && Object.entries(g).some(([k, x]) => x === v && k !== c); return `<button type="button" class="cp-c${c === cur ? ' cur' : ''}${fixed.has(c) ? ' fix' : ''}${hl.has(c) ? ' hl' : ''}${dup ? ' dup' : ''}" data-c="${c}"><b>${v}</b><small>${c}</small></button>`; }).join('')}</span>`).join(' ');
      el.board.querySelectorAll('.kb [data-k]').forEach(b => b.classList.toggle('used', usedP.has(b.dataset.k)));
      live.textContent = `${codes.filter(c => g[c]).length} de ${codes.length} letras`;
      freq.innerHTML = '<p class="small"><b>Códigos mais frequentes</b></p><div class="cp-fr">' + codes.slice().sort((a, b) => cnt[b] - cnt[a]).map(c => `<span${g[c] ? ' class="ok"' : ''}><b>${c}</b>${cnt[c]}</span>`).join('') + '</div>';
    }
    function nextCode(from, d = 1) {
      const seq = code.filter(Boolean); let k = seq.indexOf(from);
      for (let s = 0; s < seq.length; s++) { k = (k + d + seq.length) % seq.length; const c = seq[k]; if (!g[c] && c !== from) return c; }
      return from;
    }
    function type(k) {
      if (!cur || fixed.has(cur)) return;
      hist.push({ ...g });
      if (k === 'BS') { delete g[cur]; }
      else { for (const [c, v] of Object.entries(g)) if (v === k && !fixed.has(c)) delete g[c]; if (Object.entries(g).some(([c, v]) => v === k && fixed.has(c))) { hist.pop(); return ctx.say(`O ${k} já está revelado em outro código.`); } g[cur] = k; cur = nextCode(cur); }
      hl = new Set(); render(); ctx.save(); check();
    }
    txt.addEventListener('click', e => { const b = e.target.closest('[data-c]'); if (!b) return; cur = b.dataset.c; render(); });
    el.board.querySelector('.kb').addEventListener('click', e => { const b = e.target.closest('[data-k]'); if (b) type(b.dataset.k); });
    const onKey = e => {
      if (e.ctrlKey || e.metaKey || e.altKey || !document.querySelector('.cp-wrap')) return;
      const k = norm(e.key);
      if (e.key.length === 1 && /^[A-Z]$/.test(k)) { type(k); e.preventDefault(); return; }
      if (e.key === 'Backspace' || e.key === 'Delete') { type('BS'); e.preventDefault(); return; }
      if (['ArrowRight', 'Tab'].includes(e.key) && cur) { cur = nextCode(cur, e.shiftKey ? -1 : 1); render(); e.preventDefault(); }
      if (e.key === 'ArrowLeft' && cur) { cur = nextCode(cur, -1); render(); e.preventDefault(); }
    };
    document.addEventListener('keydown', onKey);
    function check() { if (codes.every(c => g[c] === dec[c])) { cur = null; render(); ctx.solved(); } }
    function hint() {
      ctx.assist();
      const wrong = codes.filter(c => g[c] && g[c] !== dec[c]);
      if (wrong.length) { hl = new Set(wrong); render(); return ctx.say(`${wrong.length > 1 ? 'Os códigos destacados estão errados' : 'O código destacado está errado'}.`, [{ label: 'Apagar', fn: () => { hist.push({ ...g }); wrong.forEach(c => delete g[c]); hl = new Set(); render(); ctx.say(''); ctx.save(); } }]); }
      const open = codes.filter(c => !g[c]); if (!open.length) return;
      // prefer a one-letter word, then the most frequent code
      const one = words.find(ix => ix.length === 1 && code[ix[0]] && !g[code[ix[0]]]);
      let c, why;
      if (one) { c = code[one[0]]; why = `Uma palavra de uma letra só: em português, quase sempre A, E ou O. Qual delas?`; }
      else {
        c = open.sort((a, b) => cnt[b] - cnt[a])[0];
        const p = dec[c], rank = FREQ.indexOf(p);
        why = rank < 6 ? `O código <b>${c}</b> aparece ${cnt[c]} vezes. Códigos frequentes costumam ser letras comuns (A, E, O, S, R, I). Qual delas encaixa nas palavras?` : `Olhe as palavras com o código <b>${c}</b>: qual letra completa todas?`;
      }
      hl = new Set([c]); cur = c; render();
      ctx.say(`<p>${why}</p>`, [{ label: 'Revelar', fn: () => { hist.push({ ...g }); for (const [k, v] of Object.entries(g)) if (v === dec[c]) delete g[k]; g[c] = dec[c]; hl = new Set(); cur = nextCode(c); render(); ctx.say(''); ctx.save(); check(); } }]);
    }
    const mk = CDL.wordMistakes(words.map(ix => [...new Set(ix.map(i => code[i]).filter(Boolean))]).filter(cs => cs.length), () => ctx.recount && ctx.recount());
    cur = codes.find(c => !g[c]) || null; render();
    return {
      wrong: () => mk.count(c => g[c] || '', c => g[c] === dec[c]),
      hint, undo() { if (hist.length) { g = hist.pop(); hl = new Set(); render(); ctx.save(); } },
      restart() { g = {}; for (const c of pz.given) g[c] = dec[c]; hist = []; hl = new Set(); cur = codes.find(c => !g[c]); mk.reset(); render(); },
      getState: () => g, setState(s) { if (s && typeof s === 'object') { g = s; for (const c of pz.given) g[c] = dec[c]; render(); } },
      destroy() { mk.stop(); document.removeEventListener('keydown', onKey); }
    };
  }
  const thumb = '<svg viewBox="0 0 90 90" aria-hidden="true"><g font-weight="800" text-anchor="middle" fill="currentColor"><text x="20" y="36" font-size="20">A</text><text x="45" y="36" font-size="20">?</text><text x="70" y="36" font-size="20">O</text><text x="20" y="68" font-size="14" opacity=".55">K</text><text x="45" y="68" font-size="14" opacity=".55">T</text><text x="70" y="68" font-size="14" opacity=".55">B</text></g><g stroke="currentColor" stroke-width="3"><path d="M10 44h20M35 44h20M60 44h20"/></g></svg>';
  // exercises (CDL.drill): on these lesson pages the player does the step instead of reading it
  for (const [id, p, t] of [
    ['regras', 0, { ask: 'Você descobriu que o código <b>R</b> vale <b>A</b>. Toque em todas as casas que viram A.', cols: 5, cells: ['R', 'O', 'P', 'R', 'Z'], pick: [0, 3], mark: 'A',
      no: 'Esta casa tem outro código, então é outra letra.', ok: 'Cada código é sempre a mesma letra: os dois R viram A. Quando você digita, o jogo preenche todas as casas com aquele código de uma vez.' }],
    ['curtas', 0, { ask: 'Uma palavra codificada de 3 letras aparece duas vezes no ditado. Qual é a aposta mais provável?', opts: ['QUE', 'SOL', 'AVE', 'RIO'], ans: 0,
      why: ['', 'SOL é possível, mas raro em ditados. QUE e NAO aparecem muito mais.', 'AVE é rara em ditados. QUE e NAO aparecem muito mais.', 'RIO é raro em ditados. QUE e NAO aparecem muito mais.'],
      ok: 'QUE e NAO são as palavras de 3 letras que mais se repetem nos ditados. Teste QUE primeiro: se o Q e o U não baterem com o resto, troque por NAO.' }],
    ['frequencia', 0, { ask: 'No ditado, o código K aparece 9 vezes, mais que qualquer outro. Que letra ele deve ser?', opts: ['A, E ou O', 'Z', 'X', 'Q'], ans: 0,
      why: ['', 'Z é uma das letras mais raras do português.', 'X é raro: aparece poucas vezes numa frase.', 'Q quase só aparece antes de U (QUE, QUEM).'],
      ok: 'As letras mais comuns em português são A, E e O, nessa ordem. O código que mais aparece quase sempre é uma delas.' }]
  ]) LESSONS.find(L => L.id === id).pages[p].try = t;
  CDL.register({ id: 'criptograma', answer: pz => [pz.text], name: 'Criptograma', tagline: 'Decifre o ditado letra por letra.', win: 'Você vence quando decifra todas as letras e o ditado aparece inteiro.', accent: 'cp', ver: 2, thumb, tiers: TIERS, lessons: LESSONS, generate, play, _test: { generate, PROVERBS, letters } });
})();
