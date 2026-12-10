// Quente ou Frio (hot or cold): guess the secret word of a theme. Each guess gets a rank: the closer to 1, the hotter.
(() => {
  const { U } = CDL;
  // theme > subgroup > words/tags. Words in each subgroup go from most to least common.
  const BANK = {
    'Roupa': {
      'parte de cima': 'CAMISA/tronco,botao,tecido,manga CAMISETA/tronco,tecido,verao,manga BLUSA/tronco,tecido,feminino REGATA/tronco,verao,praia,esporte SUETER/tronco,frio,inverno,la MOLETOM/tronco,frio,esporte,inverno JAQUETA/tronco,frio,ziper,couro CASACO/tronco,frio,inverno,botao COLETE/tronco,formal,botao BLAZER/tronco,formal,trabalho',
      'parte de baixo': 'CALCA/pernas,tecido,ziper,botao BERMUDA/pernas,verao,tecido SHORT/pernas,verao,esporte,praia SAIA/pernas,feminino,tecido LEGGING/pernas,esporte,feminino',
      'pés': 'SAPATO/pes,couro,formal,trabalho TENIS/pes,esporte,cadarco SANDALIA/pes,verao,feminino CHINELO/pes,praia,verao,casa BOTA/pes,couro,frio,chuva MEIA/pes,tecido,frio',
      'acessório': 'CHAPEU/cabeca,sol,praia BONE/cabeca,sol,esporte CINTO/couro,cintura,fivela GRAVATA/pescoco,formal,trabalho CACHECOL/pescoco,frio,inverno,la LUVA/mao,frio,inverno OCULOS/rosto,sol,vidro BOLSA/feminino,couro,carregar',
      'roupa de baixo e de dormir': 'PIJAMA/dormir,noite,casa,tecido CUECA/intimo,masculino SUTIA/intimo,feminino CALCINHA/intimo,feminino ROUPAO/banho,casa,tecido',
      'peça inteira': 'VESTIDO/feminino,festa,tecido MACACAO/trabalho,pernas,tronco TERNO/formal,trabalho,festa,masculino BIQUINI/praia,verao,agua,feminino MAIO/praia,agua,natacao,feminino UNIFORME/escola,trabalho,tecido'
    },
    'Animal': {
      'doméstico': 'CACHORRO/casa,pelo,latir,patas GATO/casa,pelo,miar,patas HAMSTER/casa,pelo,pequeno,roedor COELHO/pelo,pulo,orelha,roedor PAPAGAIO/ave,voar,falar,penas PEIXINHO/agua,aquario,pequeno,nadar',
      'fazenda': 'VACA/leite,fazenda,chifre,pasto BOI/fazenda,chifre,pasto,carne PORCO/fazenda,lama,carne GALINHA/ave,ovo,fazenda,penas CAVALO/fazenda,correr,montar,pasto OVELHA/la,fazenda,pasto CABRA/fazenda,chifre,leite PATO/ave,agua,lago,penas',
      'selvagem': 'LEAO/selva,juba,carnivoro,felino TIGRE/selva,listras,carnivoro,felino ONCA/selva,pintas,carnivoro,felino ELEFANTE/selva,tromba,grande GIRAFA/savana,pescoco,grande MACACO/selva,arvore,banana URSO/frio,floresta,pelo,grande LOBO/floresta,uivar,carnivoro,noite ZEBRA/savana,listras,pasto',
      'água': 'TUBARAO/mar,dentes,carnivoro,nadar BALEIA/mar,grande,nadar GOLFINHO/mar,nadar,inteligente POLVO/mar,tentaculos,nadar TARTARUGA/mar,casco,lento CARANGUEJO/mar,praia,patas JACARE/rio,dentes,lagoa',
      'aves': 'POMBO/ave,voar,cidade,penas CORUJA/ave,voar,noite,penas AGUIA/ave,voar,carnivoro,penas TUCANO/ave,bico,selva,penas PINGUIM/ave,frio,gelo,nadar BEIJAFLOR/ave,voar,flor,pequeno',
      'pequenos bichos': 'FORMIGA/inseto,pequeno,terra ABELHA/inseto,voar,mel,flor BORBOLETA/inseto,voar,flor,asas MOSQUITO/inseto,voar,noite,picada ARANHA/teia,patas,pequeno BARATA/inseto,casa,nojo COBRA/veneno,rastejar,selva SAPO/agua,pulo,lagoa,chuva MINHOCA/terra,rastejar,chuva'
    },
    'Cozinha': {
      'eletrodoméstico': 'GELADEIRA/frio,eletrico,guardar FOGAO/fogo,quente,cozinhar,gas MICROONDAS/eletrico,quente,esquentar LIQUIDIFICADOR/eletrico,suco,bater BATEDEIRA/eletrico,bolo,bater TORRADEIRA/eletrico,pao,quente CAFETEIRA/eletrico,cafe,quente,beber FORNO/quente,bolo,assar,fogo',
      'utensílio': 'PANELA/cozinhar,metal,fogo FRIGIDEIRA/fritar,metal,fogo,oleo CONCHA/sopa,servir,metal ESPATULA/fritar,virar COLHER/comer,metal,sopa GARFO/comer,metal,espetar FACA/cortar,metal,comer TABUA/cortar,madeira RALADOR/queijo,metal,ralar PENEIRA/farinha,coar ABRIDOR/lata,metal,abrir',
      'louça': 'PRATO/comer,servir,mesa COPO/beber,vidro,mesa XICARA/cafe,beber,quente TIGELA/sopa,servir JARRA/beber,suco,vidro,agua TRAVESSA/servir,mesa,assar BULE/cafe,cha,quente',
      'outras coisas': 'PIA/agua,lavar,torneira ESPONJA/lavar,limpar DETERGENTE/lavar,limpar,liquido PANO/limpar,secar,tecido AVENTAL/cozinhar,tecido,proteger LIXEIRA/lixo,guardar ARMARIO/guardar,madeira,porta'
    },
    'Comida': {
      'fruta': 'BANANA/doce,amarelo,descascar MACA/doce,vermelho,arvore LARANJA/suco,citrico,descascar UVA/doce,cacho,vinho MORANGO/doce,vermelho,sobremesa ABACAXI/citrico,espinho,suco MANGA/doce,amarelo,arvore,suco MELANCIA/agua,verao,vermelho,grande LIMAO/citrico,azedo,suco',
      'prato salgado': 'ARROZ/salgado,grao,almoco FEIJAO/salgado,grao,almoco,feijoada MACARRAO/salgado,massa,molho PIZZA/salgado,massa,queijo,forno HAMBURGUER/salgado,carne,pao,lanche LASANHA/salgado,massa,queijo,forno,molho SOPA/salgado,quente,liquido,inverno SALADA/verde,saudavel,folha OMELETE/ovo,salgado,fritar',
      'lanche': 'PAO/trigo,forno,cafe,lanche BISCOITO/doce,lanche,crocante SANDUICHE/pao,lanche,queijo COXINHA/salgado,fritar,frango,lanche PASTEL/salgado,fritar,feira,lanche PIPOCA/milho,cinema,lanche PAODEQUEIJO/queijo,forno,cafe,lanche',
      'doce': 'BOLO/doce,forno,festa,sobremesa CHOCOLATE/doce,cacau,sobremesa SORVETE/doce,gelado,verao,sobremesa BRIGADEIRO/doce,chocolate,festa PUDIM/doce,leite,sobremesa,ovo PACOCA/doce,amendoim,festa BALA/doce,crianca,pequeno',
      'carne e outros': 'FRANGO/carne,ave,assar CARNE/churrasco,boi,assar PEIXE/mar,agua,fritar LINGUICA/churrasco,porco,assar OVO/galinha,fritar,cafe QUEIJO/leite,amarelo,lanche MANTEIGA/leite,pao,cafe IOGURTE/leite,gelado,cafe',
      'bebida': 'AGUA/beber,liquido,gelado SUCO/beber,fruta,liquido,gelado CAFE/beber,quente,manha LEITE/beber,branco,vaca,manha REFRIGERANTE/beber,gelado,gas,doce CHA/beber,quente,folha CERVEJA/beber,gelado,alcool,festa VINHO/beber,uva,alcool'
    },
    'Esporte': {
      'com bola': 'FUTEBOL/bola,campo,time,gol,chute BASQUETE/bola,quadra,time,cesta VOLEI/bola,quadra,time,rede,praia HANDEBOL/bola,quadra,time,gol,mao TENIS/bola,quadra,raquete,rede GOLFE/bola,campo,taco,buraco BEISEBOL/bola,campo,taco,time',
      'na água': 'NATACAO/agua,piscina,nadar SURFE/agua,mar,prancha,onda REMO/agua,barco,rio MERGULHO/agua,mar,fundo POLO/agua,piscina,bola,time',
      'luta': 'JUDO/luta,faixa,kimono KARATE/luta,faixa,kimono,chute BOXE/luta,luva,soco,ringue CAPOEIRA/luta,danca,musica,brasil ESGRIMA/luta,espada',
      'individual': 'CORRIDA/correr,pista,rapido,atletismo CICLISMO/bicicleta,rapido,estrada GINASTICA/salto,acrobacia,colchao XADREZ/tabuleiro,mente,pecas SKATE/prancha,rua,manobra MARATONA/correr,longo,rua,atletismo ESCALADA/montanha,corda,subir',
      'coisas do esporte': 'BOLA/redonda,chute,time GOL/futebol,rede,ponto MEDALHA/ouro,premio,podio TROFEU/premio,campeao,ouro JUIZ/apito,regra,campo TORCIDA/time,grito,estadio ESTADIO/campo,torcida,grande APITO/juiz,som'
    },
    'Profissão': {
      'saúde': 'MEDICO/saude,hospital,doenca,jaleco ENFERMEIRO/saude,hospital,cuidar,jaleco DENTISTA/saude,dentes,consultorio VETERINARIO/saude,animal,cuidar PSICOLOGO/saude,mente,conversa FARMACEUTICO/saude,remedio,farmacia',
      'escola e escritório': 'PROFESSOR/escola,ensinar,aula,quadro ADVOGADO/lei,justica,tribunal,terno JUIZ/lei,justica,tribunal CONTADOR/numeros,dinheiro,escritorio SECRETARIO/escritorio,agenda,telefone ENGENHEIRO/obra,projeto,calculo PROGRAMADOR/computador,codigo,escritorio',
      'mãos à obra': 'PEDREIRO/obra,tijolo,cimento,construir ELETRICISTA/eletrico,fio,conserto ENCANADOR/agua,cano,conserto MARCENEIRO/madeira,movel,serrote PINTOR/tinta,parede,pincel MECANICO/carro,conserto,oficina JARDINEIRO/planta,flor,terra',
      'serviço': 'COZINHEIRO/comida,cozinha,panela GARCOM/restaurante,servir,mesa MOTORISTA/carro,dirigir,rua CARTEIRO/carta,entregar,rua CABELEIREIRO/cabelo,tesoura,salao VENDEDOR/loja,vender,dinheiro PADEIRO/pao,forno,trigo',
      'proteção': 'BOMBEIRO/fogo,resgate,uniforme,agua POLICIAL/lei,rua,uniforme,proteger SOLDADO/exercito,uniforme,guerra SALVAVIDAS/praia,agua,resgate,mar SEGURANCA/proteger,porta,uniforme',
      'arte': 'CANTOR/musica,voz,palco ATOR/teatro,palco,filme PINTORA/tinta,quadro,arte FOTOGRAFO/camera,foto,arte ESCRITOR/livro,palavra,arte DANCARINO/danca,palco,musica'
    },
    'Natureza': {
      'clima': 'CHUVA/agua,nuvem,molhado,ceu SOL/quente,luz,ceu,verao VENTO/ar,frio,ceu NEVE/frio,gelo,inverno,branco NUVEM/ceu,branco,chuva RAIO/luz,tempestade,ceu,eletrico TROVAO/som,tempestade,ceu ARCOIRIS/cores,chuva,sol,ceu NEBLINA/agua,manha,frio',
      'paisagem': 'MONTANHA/alto,pedra,neve PRAIA/areia,mar,verao,sol DESERTO/areia,seco,quente,sol FLORESTA/arvore,verde,bicho ILHA/mar,agua,isolado VULCAO/fogo,lava,montanha,quente CAVERNA/escuro,pedra,montanha CACHOEIRA/agua,rio,pedra,queda VALE/montanha,verde,baixo',
      'água': 'MAR/agua,sal,onda,praia RIO/agua,doce,correr LAGO/agua,doce,parado ONDA/mar,agua,surfe OCEANO/agua,sal,grande,mar',
      'plantas': 'ARVORE/madeira,folha,verde,tronco FLOR/petala,perfume,cor,jardim FOLHA/verde,arvore,outono GRAMA/verde,chao,jardim CACTO/espinho,deserto,seco SEMENTE/plantar,terra,pequeno RAIZ/terra,arvore,baixo',
      'céu e terra': 'LUA/noite,ceu,brilho ESTRELA/noite,ceu,brilho TERRA/chao,planeta,plantar PEDRA/dura,chao,montanha AREIA/praia,deserto,grao LAMA/terra,agua,chuva FOGO/quente,chama,luz'
    },
    'Casa': {
      'cômodo': 'SALA/sofa,tv,visita QUARTO/cama,dormir,noite BANHEIRO/banho,agua,chuveiro COZINHA/comida,fogao,panela VARANDA/ar,vista,fora GARAGEM/carro,porta,guardar QUINTAL/fora,grama,cachorro',
      'móvel': 'CAMA/dormir,quarto,colchao,noite SOFA/sala,sentar,almofada,tv MESA/comer,madeira,sentar CADEIRA/sentar,madeira,mesa ARMARIO/guardar,madeira,porta ESTANTE/livro,guardar,madeira POLTRONA/sentar,sala,almofada GUARDAROUPA/roupa,quarto,guardar',
      'objeto': 'TELEVISAO/sala,eletrico,tela TAPETE/chao,tecido,sala CORTINA/janela,tecido,luz TRAVESSEIRO/cama,dormir,macio LENCOL/cama,tecido,dormir ESPELHO/vidro,banheiro,reflexo RELOGIO/hora,parede,tempo LAMPADA/luz,eletrico,teto VASO/flor,planta,enfeite TOALHA/banho,secar,tecido',
      'partes da casa': 'PORTA/entrar,madeira,chave JANELA/vidro,luz,ar PAREDE/tijolo,tinta TELHADO/teto,chuva,alto ESCADA/subir,degrau CHAO/piso,pes,baixo CHAVE/porta,metal,abrir CHUVEIRO/banho,agua,banheiro'
    }
  };
  const norm = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/[^A-Z]/g, '');
  // vocabulary: word -> {theme, sub, tags}. A word can be in more than one theme (e.g. JUIZ): the first one wins.
  const V = {};
  for (const [th, subs] of Object.entries(BANK)) for (const [sb, str] of Object.entries(subs)) str.split(' ').forEach((it, k) => {
    const [w, t] = it.split('/'); if (V[w]) return; V[w] = { w, th, sb, tags: new Set(t.split(',')), k };
  });
  const WORDS = Object.keys(V);
  // how to show the word (with accents) when the player gets it or receives a hint
  const SHOW = { CALCA: 'CALÇA', SUETER: 'SUÉTER', TENIS: 'TÊNIS', SANDALIA: 'SANDÁLIA', CHAPEU: 'CHAPÉU', BONE: 'BONÉ', OCULOS: 'ÓCULOS', SUTIA: 'SUTIÃ', ROUPAO: 'ROUPÃO', MACACAO: 'MACACÃO', BIQUINI: 'BIQUÍNI', MAIO: 'MAIÔ', LEAO: 'LEÃO', ONCA: 'ONÇA', TUBARAO: 'TUBARÃO', JACARE: 'JACARÉ', AGUIA: 'ÁGUIA', BEIJAFLOR: 'BEIJA-FLOR', FOGAO: 'FOGÃO', MICROONDAS: 'MICRO-ONDAS', ESPATULA: 'ESPÁTULA', TABUA: 'TÁBUA', XICARA: 'XÍCARA', ARMARIO: 'ARMÁRIO', MACA: 'MAÇÃ', LIMAO: 'LIMÃO', FEIJAO: 'FEIJÃO', MACARRAO: 'MACARRÃO', HAMBURGUER: 'HAMBÚRGUER', PAO: 'PÃO', SANDUICHE: 'SANDUÍCHE', PAODEQUEIJO: 'PÃO DE QUEIJO', PACOCA: 'PAÇOCA', LINGUICA: 'LINGUIÇA', AGUA: 'ÁGUA', CAFE: 'CAFÉ', CHA: 'CHÁ', VOLEI: 'VÔLEI', NATACAO: 'NATAÇÃO', JUDO: 'JUDÔ', KARATE: 'CARATÊ', GINASTICA: 'GINÁSTICA', TROFEU: 'TROFÉU', ESTADIO: 'ESTÁDIO', MEDICO: 'MÉDICO', VETERINARIO: 'VETERINÁRIO', PSICOLOGO: 'PSICÓLOGO', FARMACEUTICO: 'FARMACÊUTICO', SECRETARIO: 'SECRETÁRIO', MECANICO: 'MECÂNICO', GARCOM: 'GARÇOM', SALVAVIDAS: 'SALVA-VIDAS', SEGURANCA: 'SEGURANÇA', DANCARINO: 'DANÇARINO', FOTOGRAFO: 'FOTÓGRAFO', TROVAO: 'TROVÃO', ARCOIRIS: 'ARCO-ÍRIS', VULCAO: 'VULCÃO', ARVORE: 'ÁRVORE', SOFA: 'SOFÁ', GUARDAROUPA: 'GUARDA-ROUPA', TELEVISAO: 'TELEVISÃO', LENCOL: 'LENÇOL', RELOGIO: 'RELÓGIO', LAMPADA: 'LÂMPADA', CHAO: 'CHÃO', ONDA: 'ONDA' };
  const show = w => SHOW[w] || w;
  // accepted aliases and plurals
  const ALIAS = { TV: 'TELEVISAO', TELEVISOR: 'TELEVISAO', CAO: 'CACHORRO', CACHORRA: 'CACHORRO', GATA: 'GATO', SHORTS: 'SHORT', CALCAS: 'CALCA', OCULO: 'OCULOS', MICROONDA: 'MICROONDAS', FUT: 'FUTEBOL', BOLACHA: 'BISCOITO', REFRI: 'REFRIGERANTE', SAPATENIS: 'TENIS', CAMISETE: 'CAMISETA', JAQUETAS: 'JAQUETA', DOUTOR: 'MEDICO', PROFESSORA: 'PROFESSOR', MEDICA: 'MEDICO', ENFERMEIRA: 'ENFERMEIRO', COZINHEIRA: 'COZINHEIRO', GARCONETE: 'GARCOM', ADVOGADA: 'ADVOGADO', DENTISTAS: 'DENTISTA', MOTO: null };
  function lookup(raw) {
    let w = norm(raw); if (!w) return null;
    if (w in ALIAS) return ALIAS[w];
    if (V[w]) return w;
    for (const t of [w.replace(/S$/, ''), w.replace(/ES$/, ''), w.replace(/OES$/, 'AO'), w.replace(/AES$/, 'AO'), w.replace(/IS$/, 'L'), w.replace(/A$/, 'O'), w.replace(/INHO$|INHA$/, 'O'), w.replace(/ZINHO$/, '')]) if (V[t]) return t;
    return null;
  }
  // similarity between two vocabulary words
  function sim(a, b) {
    if (a === b) return 1000;
    const A = V[a], B = V[b]; let s = 0;
    if (A.th === B.th) s += 6; if (A.sb === B.sb && A.th === B.th) s += 6;
    let inter = 0; for (const t of A.tags) if (B.tags.has(t)) inter++;
    s += inter * 5 / Math.sqrt(A.tags.size * B.tags.size) * 2;
    // one word named in the other's tags (TRAVESSEIRO has "cama")
    if (A.tags.has(b.toLowerCase()) || B.tags.has(a.toLowerCase())) s += 6;
    return s + (U.hashStr(a < b ? a + b : b + a) % 97) / 1000;
  }
  const rankCache = {};
  function ranks(secret) {
    if (rankCache[secret]) return rankCache[secret];
    const order = WORDS.slice().sort((x, y) => sim(secret, y) - sim(secret, x)); const R = {}; order.forEach((w, i) => R[w] = i + 1);
    return (rankCache[secret] = { R, order });
  }
  const TIERS = [
    { name: 'Iniciante', desc: 'Tema, número de letras e primeira letra.', lesson: 'regras', maxK: 3, len: true, first: true, theme: true },
    { name: 'Fácil', desc: 'Tema e número de letras.', lesson: 'regras', maxK: 4, len: true, theme: true },
    { name: 'Médio', desc: 'Só o tema.', lesson: 'estrategia', maxK: 5, theme: true },
    { name: 'Difícil', desc: 'Só o tema, palavras menos óbvias.', lesson: 'estrategia', maxK: 99, theme: true },
    { name: 'Mestre', desc: 'Sem tema: só o termômetro.', lesson: 'mestre', maxK: 99 }
  ];
  function generate(t, r) {
    const T = TIERS[t];
    const opts = WORDS.filter(w => V[w].k < T.maxK && (t < 3 || V[w].k >= 1) && V[w].tags.size >= 3);
    const secret = U.pick(r, opts);
    return { secret, theme: V[secret].th, t };
  }
  const heat = rk => rk === 1 ? { c: 'win', txt: 'Achou!' } : rk <= 8 ? { c: 'hot', txt: 'Fervendo' } : rk <= 25 ? { c: 'warm', txt: 'Quente' } : rk <= 70 ? { c: 'mild', txt: 'Morno' } : { c: 'cold', txt: 'Frio' };
  const LESSONS = [
    { id: 'regras', title: 'As regras', tier: 0, pages: [
      { html: '<p>Existe uma palavra secreta dentro de um <b>tema</b> (por exemplo, "Roupa"). Digite palpites. Cada palpite ganha uma <b>posição</b>: a palavra secreta é a número 1, e quanto mais parecida com ela, mais perto do 1.</p><p>A barra mostra a temperatura: <b>frio</b>, <b>morno</b>, <b>quente</b>, <b>fervendo</b>.</p><p>"Parecida" quer dizer de sentido próximo: se a secreta é <b>CACHECOL</b>, então LUVA e SUÉTER ficam quentes (frio, inverno), CAMISA fica morna e PRAIA fica fria.</p><p>Palavras que o jogo não conhece não contam como tentativa.</p>' }
    ] },
    { id: 'estrategia', title: 'Do geral para o específico', tier: 2, pages: [
      { html: '<p>Comece com palavras de <b>partes diferentes</b> do tema. Em "Roupa": uma de cima (CAMISA), uma de baixo (CALÇA), uma de pé (SAPATO), um acessório (CHAPÉU).</p><p>A que der mais quente diz onde procurar. Depois pense nas <b>características</b>: é de frio ou de calor? De festa ou de esporte? Cada palpite quente diz algo sobre a palavra secreta.</p><p>A lista fica ordenada da mais quente para a mais fria, então olhe sempre o topo.</p>' }
    ] },
    { id: 'mestre', title: 'Sem tema', tier: 4, pages: [
      { html: '<p>No Mestre o tema não aparece. Os temas possíveis são: Roupa, Animal, Cozinha, Comida, Esporte, Profissão, Natureza e Casa.</p><p>Gaste os primeiros palpites com uma palavra bem típica de cada tema (CAMISA, CACHORRO, PANELA, ARROZ, FUTEBOL, MÉDICO, CHUVA, SOFÁ). A mais quente aponta o tema.</p>' }
    ] }
  ];
  function play(el, pz, ctx) {
    const T = TIERS[pz.t], { R, order } = ranks(pz.secret); let guesses = [], last = null, over = false, gaveUp = false;
    const sec = show(pz.secret);
    const clue = [T.theme ? `Tema: <b>${pz.theme}</b>` : 'Tema: <b>?</b>', T.len ? `${norm(sec).length} letras` : '', T.first ? `começa com <b>${sec[0]}</b>` : ''].filter(Boolean).join(' · ');
    el.board.innerHTML = `<div class="qf-wrap"><p class="qf-clue">${clue}</p><form class="qf-form" autocomplete="off"><input class="qf-in" type="text" placeholder="Digite um palpite" aria-label="Palpite" autocapitalize="characters" spellcheck="false"><button class="btn pri" type="submit">Chutar</button></form><div class="qf-last" aria-live="polite"></div><ol class="qf-list"></ol></div>`;
    el.side.innerHTML = `<p class="muted small">A palavra secreta é a posição 1. Quanto menor o número, mais perto você está. O jogo conhece ${WORDS.length} palavras.</p><p class="qf-n"></p><button type="button" class="btn" data-a="giveup">Desistir e ver a palavra (vale ${CDL.RULES.stars.loseMax}★)</button>`;
    const form = el.board.querySelector('form'), inp = el.board.querySelector('.qf-in'), list = el.board.querySelector('.qf-list'), lastEl = el.board.querySelector('.qf-last'), nEl = el.side.querySelector('.qf-n');
    const row = (w, cls = '') => { const rk = R[w], h = heat(rk), pct = Math.max(4, 100 - (rk - 1) / WORDS.length * 100); return `<li class="qf-r ${h.c}${cls}"><span class="qf-w">${show(w)}</span><span class="qf-bar"><i style="width:${pct}%"></i></span><span class="qf-k">${rk}</span></li>`; };
    function render() {
      const sorted = guesses.slice().sort((a, b) => R[a] - R[b]);
      lastEl.innerHTML = last ? `<ol class="qf-list">${row(last, ' last')}</ol>` : '';
      list.innerHTML = sorted.map(w => row(w, w === last ? ' cur' : '')).join('');
      nEl.textContent = `${guesses.length} palpite${guesses.length === 1 ? '' : 's'}`;
      inp.disabled = over;
    }
    form.addEventListener('submit', e => {
      e.preventDefault(); if (over) return; const raw = inp.value.trim(); if (!raw) return;
      const w = lookup(raw); inp.value = '';
      if (!w) return ctx.say(`Não conheço "${U.esc(raw)}". Tente outra palavra (não contou como tentativa).`);
      if (guesses.includes(w)) { last = w; render(); return ctx.say(`Você já tentou ${show(w)}.`); }
      guesses.push(w); last = w; ctx.say(''); render(); ctx.save();
      // par: 20 guesses; every 8 beyond it count as a mistake
      if (w === pz.secret) { over = true; render(); const late = Math.floor((guesses.length - 20) / 8) + 1; if (guesses.length > 20) ctx.mistake(late); ctx.solved(); }
    });
    el.side.querySelector('[data-a=giveup]').onclick = () => {
      if (over) return; over = true; gaveUp = true; if (ctx.spoil) ctx.spoil(); if (!guesses.includes(pz.secret)) guesses.push(pz.secret); last = pz.secret; render(); ctx.save();
      ctx.say(`<p>A palavra era <b>${sec}</b>.</p>`, [{ label: 'Recomeçar', fn: () => ctx.restart() }]);
    };
    function hint() {
      if (over) return; ctx.assist();
      const best = guesses.length ? Math.min(...guesses.map(w => R[w])) : WORDS.length;
      if (best <= 2) { return ctx.say(`<p>Você está do lado: a palavra secreta é muito parecida com <b>${show(order[1])}</b>, a número 2.</p>`, [{ label: 'Mostrar a palavra', kind: 'answer', fn: () => { inp.value = sec; form.requestSubmit(); } }]); }
      // a word halfway between the best guess and the answer
      const target = Math.max(2, Math.floor(best / 2)); const w = order.slice(1, target + 1).reverse().find(x => !guesses.includes(x)) || order[1];
      const sub = V[pz.secret].sb;
      ctx.say(`<p>${guesses.length < 2 && T.theme ? `A palavra é do grupo <b>${sub}</b>. ` : ''}Tente <b>${show(w)}</b>: ela fica na posição ${R[w]}.</p>`, [{ label: 'Chutar', fn: () => { inp.value = show(w); form.requestSubmit(); } }]);
    }
    function restart() { guesses = []; last = null; over = false; gaveUp = false; render(); inp.focus(); }
    render(); setTimeout(() => { if (!matchMedia('(pointer:coarse)').matches) inp.focus(); }, 50);
    return {
      hint, restart, undo() { ctx.say('Palpites não podem ser desfeitos, mas não há penalidade por chutar.'); },
      getState: () => ({ g: guesses, o: over, x: gaveUp }), setState(s) { if (s && s.g) { guesses = s.g; over = s.o; gaveUp = s.x; last = guesses[guesses.length - 1] || null; render(); } }, destroy() { }
    };
  }
  const thumb = '<svg viewBox="0 0 90 90" aria-hidden="true"><rect x="38" y="8" width="14" height="56" rx="7" fill="none" stroke="currentColor" stroke-width="4"/><circle cx="45" cy="70" r="13" fill="currentColor"/><rect x="42" y="30" width="6" height="36" fill="currentColor"/><g stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M58 20h8M58 32h8M58 44h8"/></g></svg>';
  // exercises (CDL.drill): on these lesson pages the player does the step instead of reading it
  for (const [id, p, t] of [
    ['regras', 0, { ask: 'A palavra secreta é <b>CACHECOL</b>. Qual palpite fica mais quente (mais perto do 1)?', opts: ['LUVA', 'CAMISA', 'PRAIA', 'SANDÁLIA'], ans: 0,
      why: ['', 'CAMISA é roupa, mas não é de frio: fica morna.', 'PRAIA lembra calor, o contrário de cachecol: fica fria.', 'SANDÁLIA é de calor: fica fria.'],
      ok: 'Quente quer dizer sentido parecido. CACHECOL e LUVA são de frio e se usam no corpo: ficam bem perto.' }],
    ['estrategia', 0, { ask: 'Tema Roupa. Seus palpites ficaram assim: SAPATO na posição 25, CAMISA na 340, CHAPÉU na 410. Onde procurar agora?', opts: ['Coisas de pé, como BOTA e MEIA', 'Coisas de cabeça, como BONÉ', 'Coisas de cima, como REGATA'], ans: 0,
      why: ['', 'CHAPÉU (cabeça) ficou na 410: bem longe.', 'CAMISA (parte de cima) ficou na 340: longe.'],
      ok: 'Quanto menor a posição, mais perto. 25 está muito mais perto do 1 que 340 e 410: a palavra secreta deve ser de pé (BOTA, MEIA, TÊNIS…).' }]
  ]) LESSONS.find(L => L.id === id).pages[p].try = t;
  CDL.register({ id: 'quentefrio', answer: pz => [pz.secret], name: 'Quente ou Frio', tagline: 'Ache a palavra secreta pelo termômetro.', win: 'Você vence quando acerta a palavra secreta, a número 1 do termômetro.', accent: 'qf', thumb, tiers: TIERS, lessons: LESSONS, generate, play, _test: { generate, ranks, lookup, WORDS, V, sim } });
})();
