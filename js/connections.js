// Conexões (connections): 16 words, 4 hidden groups of 4. Find what links each group.
(() => {
  const { U } = CDL;
  // d: difficulty 1 (obvious) to 4 (wordplay). w: words that can be dealt. x: other words that also belong (never dealt, only used to avoid ambiguity)
  const CATS = [
    { n: 'Frutas', d: 1, w: 'BANANA MAÇÃ UVA MANGA PERA ABACAXI GOIABA CAJU', x: 'LARANJA LIMÃO MELANCIA MAMÃO AMORA LIMA FIGO SAPOTI' },
    { n: 'Cores', d: 1, w: 'AZUL VERDE AMARELO ROXO VERMELHO CINZA MARROM', x: 'ROSA LARANJA PRETO BRANCO VIOLETA TURQUESA PRATA' },
    { n: 'Animais da fazenda', d: 1, w: 'VACA PORCO GALINHA CABRA OVELHA CAVALO PATO', x: 'BOI GALO BURRO PERU CÃO GATO' },
    { n: 'Instrumentos musicais', d: 1, w: 'VIOLÃO FLAUTA BATERIA SAXOFONE CAVAQUINHO PANDEIRO PIANO', x: 'ACORDEÃO SINO TECLADO' },
    { n: 'Partes do corpo', d: 1, w: 'BRAÇO PERNA JOELHO OMBRO COTOVELO PESCOÇO TORNOZELO', x: 'CABEÇA BARRIGA DENTE GARGANTA OUVIDO BOCA COSTAS PÉ' },
    { n: 'Meses do ano', d: 1, w: 'JANEIRO MARÇO ABRIL MAIO JUNHO AGOSTO OUTUBRO', x: 'FEVEREIRO JULHO SETEMBRO NOVEMBRO DEZEMBRO' },
    { n: 'Móveis', d: 1, w: 'SOFÁ CADEIRA ARMÁRIO ESTANTE CÔMODA POLTRONA', x: 'MESA CAMA' },
    { n: 'Profissões', d: 1, w: 'MÉDICO PEDREIRO PROFESSOR BOMBEIRO ADVOGADO ENFERMEIRO CARTEIRO', x: 'SOLDADO' },
    { n: 'Esportes', d: 1, w: 'FUTEBOL VÔLEI TÊNIS BASQUETE HANDEBOL NATAÇÃO JUDÔ', x: '' },
    { n: 'Roupas', d: 1, w: 'CAMISA CALÇA SAIA BERMUDA VESTIDO CASACO', x: 'MEIA LUVA CHINELO GALOCHA' },
    { n: 'Legumes e verduras', d: 1, w: 'CENOURA ALFACE BETERRABA CHUCHU ABOBRINHA COUVE PEPINO', x: 'MILHO' },
    { n: 'Planetas', d: 1, w: 'MERCÚRIO VÊNUS MARTE JÚPITER SATURNO NETUNO URANO', x: '' },
    { n: 'Utensílios de cozinha', d: 1, w: 'PANELA ESPÁTULA FRIGIDEIRA ESCUMADEIRA RALADOR PENEIRA', x: 'CONCHA PRATO TACHO' },
    { n: 'Meios de transporte', d: 1, w: 'ÔNIBUS METRÔ BICICLETA TREM BARCO MOTO', x: 'AVIÃO SKATE PATINETE CARROÇA' },
    { n: 'Capitais brasileiras', d: 1, w: 'RECIFE SALVADOR MANAUS CURITIBA BELÉM FORTALEZA GOIÂNIA', x: '' },
    { n: 'Bebidas', d: 1, w: 'SUCO CAFÉ CHÁ REFRIGERANTE VINHO CERVEJA LEITE', x: 'QUENTÃO' },
    { n: 'Comidas de festa junina', d: 2, w: 'PAMONHA CANJICA QUENTÃO PAÇOCA CURAU MUNGUNZÁ', x: 'PÉ-DE-MOLEQUE MILHO' },
    { n: 'Peças de xadrez', d: 2, w: 'REI RAINHA TORRE BISPO PEÃO CAVALO', x: '' },
    { n: 'Signos do zodíaco', d: 2, w: 'ÁRIES TOURO LEÃO VIRGEM ESCORPIÃO PEIXES CÂNCER LIBRA', x: '' },
    { n: 'Moedas', d: 2, w: 'REAL DÓLAR EURO PESO IENE RUPIA LIBRA', x: '' },
    { n: 'Ferramentas', d: 2, w: 'MARTELO ALICATE SERROTE FURADEIRA TRENA CHAVE', x: '' },
    { n: 'Aves brasileiras', d: 2, w: 'TUCANO BEIJA-FLOR CORUJA PAPAGAIO SABIÁ GAVIÃO ARARA', x: 'GALINHA PATO GALO' },
    { n: 'Peixes', d: 2, w: 'TILÁPIA SARDINHA ATUM BACALHAU SALMÃO TAMBAQUI', x: 'PEIXE' },
    { n: 'Ritmos brasileiros', d: 2, w: 'SAMBA FORRÓ FREVO AXÉ XAXADO CARIMBÓ MARACATU', x: 'VALSA BAIÃO' },
    { n: 'Árvores brasileiras', d: 2, w: 'IPÊ JEQUITIBÁ PAU-BRASIL ARAUCÁRIA AROEIRA MOGNO', x: '' },
    { n: 'Cômodos da casa', d: 2, w: 'SALA COZINHA QUARTO BANHEIRO VARANDA SÓTÃO PORÃO', x: '' },
    { n: 'Pratos típicos brasileiros', d: 2, w: 'FEIJOADA MOQUECA ACARAJÉ VATAPÁ TACACÁ BAIÃO', x: 'PAMONHA CANJICA' },
    { n: 'Gêneros de filme', d: 2, w: 'TERROR COMÉDIA DRAMA FAROESTE SUSPENSE MUSICAL', x: 'ROMANCE' },
    { n: 'Pedras preciosas', d: 2, w: 'DIAMANTE ESMERALDA RUBI SAFIRA TOPÁZIO AMETISTA TURMALINA', x: '' },
    { n: 'Coisas do baralho', d: 2, w: 'COPAS ESPADAS OUROS PAUS CORINGA VALETE', x: 'REI RAINHA DAMA' },
    { n: 'Biomas brasileiros', d: 2, w: 'CERRADO CAATINGA PAMPA PANTANAL AMAZÔNIA', x: '' },
    { n: 'Unidades de medida', d: 2, w: 'METRO LITRO GRAMA QUILO PALMO POLEGADA', x: 'SEGUNDO' },
    { n: 'Formas geométricas', d: 2, w: 'CÍRCULO TRIÂNGULO QUADRADO LOSANGO TRAPÉZIO HEXÁGONO', x: '' },
    { n: 'Insetos', d: 2, w: 'FORMIGA ABELHA BARATA GRILO CIGARRA BESOURO MOSQUITO', x: 'BORBOLETA' },
    { n: 'Doces brasileiros', d: 3, w: 'BRIGADEIRO BEIJINHO QUINDIM COCADA PUDIM CAJUZINHO', x: 'PAÇOCA PÉ-DE-MOLEQUE CANJICA CURAU' },
    { n: 'Coisas com teclas', d: 3, w: 'COMPUTADOR CALCULADORA ACORDEÃO PIANO TECLADO', x: 'CELULAR' },
    { n: 'Coisas que têm asas', d: 3, w: 'AVIÃO ANJO MORCEGO BORBOLETA PINGUIM', x: 'GALINHA PATO TUCANO CORUJA PAPAGAIO ABELHA GRILO CIGARRA BESOURO MOSQUITO GAVIÃO ARARA SABIÁ BEIJA-FLOR BARATA FORMIGA' },
    { n: 'Coisas com rodas', d: 3, w: 'SKATE PATINETE PATINS CARROÇA CARRINHO', x: 'ÔNIBUS METRÔ BICICLETA TREM MOTO AVIÃO' },
    { n: 'Tipos de pão', d: 3, w: 'FRANCÊS BAGUETE CIABATTA BRIOCHE BISNAGA FOCACCIA SÍRIO', x: '' },
    { n: 'Azul ___', d: 3, w: 'MARINHO CELESTE TURQUESA PETRÓLEO BEBÊ ANIL', x: '' },
    { n: 'Bater ___', d: 3, w: 'PAPO PERNA PONTO CARTÃO ASAS BOCA', x: 'BOLA' },
    { n: 'Pé de ___', d: 3, w: 'VALSA CHINELO VENTO MOLEQUE PATO GALINHA MEIA', x: '' },
    { n: 'Dor de ___', d: 3, w: 'CABEÇA COTOVELO BARRIGA DENTE GARGANTA OUVIDO', x: 'COSTAS' },
    { n: 'Cara de ___', d: 3, w: 'PAU TACHO PAISAGEM ANJO', x: '' },
    { n: 'Apelidos de times', d: 3, w: 'TIMÃO VERDÃO MENGÃO FOGÃO GALO PEIXE TRICOLOR', x: '' },
    { n: 'Folclore brasileiro', d: 3, w: 'SACI CURUPIRA IARA BOITATÁ CUCA BOTO', x: '' },
    { n: 'Idiomas', d: 3, w: 'INGLÊS ESPANHOL ALEMÃO JAPONÊS ITALIANO RUSSO TUPI', x: 'FRANCÊS' },
    { n: 'Coisas de praia', d: 3, w: 'CANGA GUARDA-SOL PRANCHA BOIA PROTETOR CONCHA', x: '' },
    { n: 'Gírias para "legal"', d: 3, w: 'MASSA IRADO DAORA SINISTRO BACANA SHOW', x: '' },
    { n: 'Gírias para dinheiro', d: 3, w: 'GRANA BUFUNFA TUTU DINDIM PILA CASCALHO', x: 'PRATA' },
    { n: 'Começam com um animal', d: 4, w: 'GALOPE PATOLOGIA RATOEIRA BOIADEIRO SAPOTI LOBOTOMIA PATOTA', x: '', f: w => /^(GALO|PATO|RATO|BOI|SAPO|GATO|VACA|URSO|LEÃO|CABRA|PORCO|BODE|CÃO|PEIXE|PERU|BURRO|ONÇA|LOBO|MICO|CORVO|POMBO|GRILO|ARARA)/.test(w) },
    { n: 'Palíndromos (iguais de trás para frente)', d: 4, w: 'OVO RADAR SOMOS ASA REVIVER OSSO ARARA', x: '', f: w => w.length > 2 && [...w].reverse().join('') === w },
    { n: 'Começam com nota musical', d: 4, w: 'DOMINÓ REMO MILHO FAROL SOLDADO LAREIRA SINO DOMINGO MIRANTE LATA', x: '', f: w => /^(DO|DÓ|RE|RÉ|MI|FA|FÁ|SOL|LA|LÁ|SI|SÍ)/.test(w) },
    { n: 'Sem a 1ª letra viram outra palavra', d: 4, w: 'PRATO LUVA CASA SALTO MALHO FALTA VELA GRALHA', x: 'PERA SALA BOCA PRATA MARTE TACHO CHÁ TOURO GALO MEIA IARA MASSA SAIA TRENA BARCO OVO REMO PATO GALINHA DENTE DRAMA CABRA OVELHA CALÇA COUVE GAVIÃO CERRADO GRAMA LATA SOLA AMOR AMORA' },
    { n: 'Terminam com um animal', d: 4, w: 'SAPATO CARRAPATO BARATO RETRATO CONTRATO REGALO REGATO', x: '', f: w => { const m = w.match(/(PATO|RATO|GATO|GALO|SAPO|BOI|VACA|URSO|LOBO|MICO|PERU|CÃO|BODE|LEÃO|ASNO)$/); return !!m && w.length > m[1].length; } },
    { n: 'Guarda-___', d: 4, w: 'CHUVA ROUPA SOL COSTAS VOLUMES NOTURNO', x: '' },
    { n: 'Escondem um número (fora o "um")', d: 4, w: 'CENTOPEIA NOVELA TRESLOUCADO SETEMBRO DEZEMBRO MILAGRE CEMITÉRIO NOVELO', x: '', f: w => /DOIS|TRES|TRÊS|QUATRO|CINCO|SEIS|SETE|OITO|NOVE|DEZ|ONZE|CEM|CENTO|MIL/.test(w) },
    // more groups, so the endless journey repeats them less
    { n: 'Dias da semana', d: 1, w: 'SEGUNDA TERÇA QUARTA QUINTA SEXTA SÁBADO DOMINGO', x: '' },
    { n: 'Animais selvagens', d: 1, w: 'LEÃO TIGRE ELEFANTE GIRAFA ZEBRA HIPOPÓTAMO RINOCERONTE', x: 'ONÇA LOBO URSO MACACO JACARÉ' },
    { n: 'Material escolar', d: 1, w: 'LÁPIS BORRACHA CADERNO RÉGUA APONTADOR ESTOJO MOCHILA', x: 'CANETA COLA TESOURA' },
    { n: 'Eletrodomésticos', d: 1, w: 'GELADEIRA LIQUIDIFICADOR BATEDEIRA ASPIRADOR VENTILADOR TORRADEIRA', x: 'FOGÃO FERRO FREEZER LAVADORA' },
    { n: 'Países da América do Sul', d: 2, w: 'BRASIL ARGENTINA CHILE URUGUAI PARAGUAI BOLÍVIA COLÔMBIA', x: 'PERU EQUADOR VENEZUELA GUIANA SURINAME' },
    { n: 'Notas musicais', d: 2, w: 'DÓ RÉ MI FÁ LÁ SI', x: 'SOL' },
    { n: 'Partes de uma planta', d: 2, w: 'RAIZ TRONCO GALHO FOLHA SEMENTE CAULE', x: 'FLOR FRUTO' },
    { n: 'Ossos', d: 2, w: 'FÊMUR TÍBIA ÚMERO PATELA CRÂNIO ULNA', x: 'COSTELA RÁDIO' },
    { n: 'Deuses gregos', d: 3, w: 'ZEUS HERA ATENA APOLO ARES POSEIDON HERMES', x: '' },
    { n: 'Ponto de ___', d: 3, w: 'ÔNIBUS VISTA EXCLAMAÇÃO INTERROGAÇÃO ENCONTRO PARTIDA EQUILÍBRIO', x: '' },
    { n: 'Mão de ___', d: 3, w: 'OBRA TINTA FERRO VACA', x: '' },
    { n: 'Fora de ___', d: 3, w: 'SÉRIE ÓRBITA MODA HORA CONTROLE', x: '' },
    { n: 'Coisas que têm dentes', d: 3, w: 'PENTE ENGRENAGEM ZÍPER ALHO TUBARÃO SERROTE', x: 'GARFO SERRA' },
  ].map(c => ({ ...c, w: c.w.split(' ').filter(Boolean), x: c.x.split(' ').filter(s => s && !s.includes('?')) }));
  const POOL = CATS;
  const MIX = [[1, 1, 1, 2], [1, 1, 2, 2], [1, 2, 2, 3], [1, 2, 3, 4], [2, 3, 4, 4]];
  const TIERS = [
    { name: 'Iniciante', desc: 'Grupos diretos, tipo "frutas" e "cores".', lesson: 'regras' },
    { name: 'Fácil', desc: 'Grupos um pouco mais específicos.', lesson: 'regras' },
    { name: 'Médio', desc: 'Entram as expressões ("dor de ___").', lesson: 'iscas' },
    { name: 'Difícil', desc: 'Um grupo de jogo de palavras.', lesson: 'palavras' },
    { name: 'Mestre', desc: 'Dois grupos de jogo de palavras.', lesson: 'palavras' }
  ];
  const belongs = (c, w) => c.w.includes(w) || c.x.includes(w) || (c.f && c.f(w));
  function generate(t, r) {
    for (let att = 0; att < 500; att++) {
      const cats = [];
      for (const d of MIX[t]) { const opts = POOL.filter(c => c.d === d && !cats.includes(c)); cats.push(U.pick(r, opts)); }
      const groups = []; let ok = true;
      for (const c of cats) {
        const free = c.w.filter(w => cats.every(o => o === c || !belongs(o, w)));
        if (free.length < 4) { ok = false; break; }
        groups.push({ n: c.n, d: c.d, w: U.shuffle(r, free.slice()).slice(0, 4) });
      }
      if (!ok) continue;
      const all = groups.flatMap(g => g.w); if (new Set(all).size !== 16) continue;
      groups.sort((a, b) => a.d - b.d);
      return { groups, order: U.shuffle(r, all.slice()), lives: 4 };
    }
    throw new Error('falhou');
  }
  const LESSONS = [
    { id: 'regras', title: 'As regras', tier: 0, pages: [
      { html: '<p>São 16 palavras. Elas formam <b>4 grupos de 4</b>, cada grupo ligado por alguma coisa em comum.</p><p>Toque em 4 palavras e em <b>Enviar</b>. Acertando, o grupo sai do tabuleiro com o nome da ligação. Errando, você perde uma das 4 tentativas.</p><p>Se aparecer "quase", 3 das 4 estavam certas.</p><p>Cada tentativa errada conta como erro. ' + CDL.ruleText.starsShort() + '</p>' }
    ] },
    { id: 'iscas', title: 'Cuidado com as iscas', tier: 2, pages: [
      { html: '<p>O jogo quase sempre coloca uma palavra que <b>parece</b> de um grupo mas é de outro. Se você achou 5 frutas, uma delas está em outro grupo.</p><p>Antes de enviar, pergunte: alguma dessas palavras serve num grupo que ainda não sei? Comece pelo grupo em que você tem <b>exatamente</b> 4 candidatas.</p><p>Expressões também contam: "pé de ___" junta VALSA, VENTO e CHINELO, que não têm nada a ver uma com a outra.</p>' }
    ] },
    { id: 'palavras', title: 'Jogos de palavras', tier: 3, pages: [
      { html: '<p>Nos níveis altos, o grupo mais difícil olha para as <b>letras</b>, não para o significado:</p><p>• palavras que começam com uma nota musical (DOMINÓ, FAROL);<br>• palíndromos (RADAR, OSSO);<br>• palavras que escondem um animal ou um número (GALOPE, NOVELA).</p><p>Quando sobrar um grupo que "não faz sentido", soletre as palavras devagar e procure o padrão.</p>' }
    ] }
  ];
  const COL = ['y', 'g', 'b', 'p'];
  function play(el, pz, ctx) {
    let solved = [], sel = new Set(), lives = pz.lives, hist = [], tips = {}, shake = false, over = false;
    const tried = new Set();
    el.board.innerHTML = '<div class="cx-wrap"><div class="cx-done"></div><div class="cx-grid"></div><div class="cx-bar"><span class="cx-lives" aria-live="polite"></span><button type="button" class="btn" data-a="mix">Embaralhar</button><button type="button" class="btn" data-a="clr">Limpar</button><button type="button" class="btn pri" data-a="go">Enviar</button></div></div>';
    el.side.innerHTML = '<p class="muted small">Escolha 4 palavras que têm algo em comum e toque em Enviar. Você tem 4 tentativas.</p>';
    const W = el.board.firstChild, grid = W.querySelector('.cx-grid'), done = W.querySelector('.cx-done'), livesEl = W.querySelector('.cx-lives'), go = W.querySelector('[data-a=go]');
    let order = pz.order.slice();
    const gi = w => pz.groups.findIndex(g => g.w.includes(w));
    function render() {
      done.innerHTML = solved.map(k => { const g = pz.groups[k]; return `<div class="cx-g ${COL[k]}"><b>${U.esc(g.n)}</b><span>${g.w.map(U.esc).join(', ')}</span></div>`; }).join('');
      const left = order.filter(w => !solved.includes(gi(w)));
      grid.innerHTML = left.map(w => { const t = Object.entries(tips).find(([k, v]) => v.includes(w)); return `<button type="button" class="cx-t${sel.has(w) ? ' on' : ''}${t ? ' tip ' + COL[t[0]] : ''}${w.length > 9 ? ' lg' : ''}${shake && sel.has(w) ? ' shk' : ''}" data-w="${U.esc(w)}" aria-pressed="${sel.has(w)}">${U.esc(w)}</button>`; }).join('');
      livesEl.innerHTML = 'Tentativas: ' + '<i class="dot on"></i>'.repeat(lives) + '<i class="dot"></i>'.repeat(pz.lives - lives);
      go.disabled = sel.size !== 4 || over;
    }
    grid.addEventListener('click', e => {
      const b = e.target.closest('[data-w]'); if (!b || over) return; const w = b.dataset.w;
      if (sel.has(w)) sel.delete(w); else if (sel.size < 4) sel.add(w); shake = false; render();
    });
    W.querySelector('.cx-bar').addEventListener('click', e => {
      const a = e.target.closest('[data-a]'); if (!a) return;
      if (a.dataset.a === 'mix') { order = U.shuffle(Math.random, order); render(); }
      if (a.dataset.a === 'clr') { sel.clear(); render(); }
      if (a.dataset.a === 'go') submit();
    });
    function submit() {
      if (sel.size !== 4 || over) return;
      const key = [...sel].sort().join('|');
      if (tried.has(key)) return ctx.say('Você já tentou essa combinação.');
      tried.add(key);
      const ks = [...sel].map(gi), cnt = {}; ks.forEach(k => cnt[k] = (cnt[k] || 0) + 1);
      const best = Math.max(...Object.values(cnt));
      hist.push({ solved: solved.slice(), lives });
      if (best === 4) {
        solved.push(ks[0]); sel.clear(); ctx.say(''); render(); ctx.save();
        if (solved.length === 4) { over = true; ctx.solved(); }
        else if (solved.length === 3) { const k = [0, 1, 2, 3].find(x => !solved.includes(x)); setTimeout(() => { solved.push(k); render(); over = true; ctx.save(); ctx.solved(); }, 600); }
        return;
      }
      lives--; ctx.mistake(); shake = true; render(); ctx.save();
      if (lives <= 0) {
        over = true; ctx.spoil(); solved = [0, 1, 2, 3]; sel.clear(); render();
        return ctx.say('<p><b>Acabaram as tentativas.</b> Os grupos estão revelados acima.</p>', [{ label: 'Recomeçar', fn: () => ctx.restart() }]);
      }
      ctx.say(best === 3 ? '<b>Quase!</b> 3 dessas 4 são do mesmo grupo.' : 'Não é um grupo. −1 tentativa.');
    }
    function hint() {
      if (over) return; ctx.assist();
      const k = [0, 1, 2, 3].find(x => !solved.includes(x)); const g = pz.groups[k];
      const have = tips[k] || []; const nx = g.w.find(w => !have.includes(w));
      if (nx && have.length < 3) {
        tips[k] = [...have, nx]; render();
        return ctx.say(`<p>Um dos grupos é <b>${U.esc(g.n)}</b>. ${tips[k].length === 1 ? 'A palavra marcada é dele.' : `As ${tips[k].length} palavras marcadas são dele.`}</p>`);
      }
      ctx.say(`<p>Um dos grupos é <b>${U.esc(g.n)}</b>, e três palavras dele já estão marcadas. Qual é a quarta?</p>`, [{ label: 'Revelar o grupo', fn: () => { sel = new Set(g.w); ctx.say(''); submit(); } }]);
    }
    function restart() { solved = []; sel.clear(); lives = pz.lives; hist = []; tips = {}; over = false; tried.clear(); shake = false; order = pz.order.slice(); render(); }
    render();
    return {
      hint, restart,
      undo() { ctx.say('Em Conexões não dá para desfazer um envio. Use "Limpar" para tirar a seleção.'); },
      getState: () => ({ s: solved, l: lives, t: tips, o: order }),
      setState(s) { if (s && s.s) { solved = s.s; lives = s.l; tips = s.t || {}; order = s.o || order; over = lives <= 0 || solved.length === 4; render(); } }, destroy() { }
    };
  }
  const thumb = '<svg viewBox="0 0 90 90" aria-hidden="true"><g fill="currentColor"><rect x="6" y="6" width="36" height="16" rx="4"/><rect x="48" y="6" width="36" height="16" rx="4"/></g><g fill="none" stroke="currentColor" stroke-width="3"><rect x="6" y="28" width="36" height="16" rx="4"/><rect x="48" y="28" width="36" height="16" rx="4"/><rect x="6" y="50" width="36" height="16" rx="4"/><rect x="48" y="50" width="36" height="16" rx="4"/><rect x="6" y="72" width="36" height="12" rx="4"/><rect x="48" y="72" width="36" height="12" rx="4"/></g></svg>';
  // exercises (CDL.drill): on these lesson pages the player does the step instead of reading it
  for (const [id, p, t] of [
    ['regras', 0, { ask: 'Ache as 4 partes de uma camisa e toque nelas. Cuidado: uma palavra é isca.', cols: 4, wide: true, cells: ['GOLA', 'BANANA', 'BOTÃO', 'PERA', 'MANGA', 'BOLSO', 'UVA', 'PUNHO'], pick: [0, 2, 5, 7],
      no: i => i === 4 ? 'MANGA é parte da camisa, mas também é fruta. Sem ela, as frutas seriam só 3 (BANANA, PERA, UVA). Ela é do grupo das frutas: é a isca.' : 'Isso é uma fruta.',
      ok: 'GOLA, BOTÃO, BOLSO e PUNHO. MANGA servia nos dois grupos, mas as frutas só fecham 4 com ela.' }],
    ['iscas', 0, { ask: 'Para o grupo "Animais" você tem 5 candidatas: GATO, PATO, ZEBRA, TOURO e CAVALO. Outro grupo é "Signos": ÁRIES, LIBRA, PEIXES e mais um. Qual palavra sai dos animais?', opts: ['TOURO', 'GATO', 'ZEBRA', 'CAVALO'], ans: 0,
      why: ['', 'GATO não é signo: só serve nos animais.', 'ZEBRA não é signo: só serve nos animais.', 'CAVALO não é signo: só serve nos animais.'],
      ok: 'TOURO é animal e também signo. Os signos só chegam a 4 com ele (ÁRIES, LIBRA, PEIXES, TOURO); os animais continuam com 4 sem ele (GATO, PATO, ZEBRA, CAVALO).' }]
  ]) LESSONS.find(L => L.id === id).pages[p].try = t;
  CDL.register({ id: 'conexoes', answer: pz => pz.groups.map(g => g.n), recent: 6, name: 'Conexões', tagline: '16 palavras, 4 grupos escondidos.', win: 'Você vence quando forma os 4 grupos de 4 palavras antes de gastar as 4 tentativas.', accent: 'cx', ver: 2, thumb, tiers: TIERS, lessons: LESSONS, generate, play, _test: { generate, CATS } });
})();
