// The rules of play in one place: stars, help and what it costs, rewards, the journey, the daily goal and the ranking.
// js/app.js and js/ranking.js read the numbers from here, and every explanation the player sees (tutorial, dialogs,
// the "Regras" page, game lessons) is written from them by CDL.ruleText, so changing a rule here changes its text
// everywhere. The README's rules section is generated from this file too (npm run catalog; a unit test checks it).
(() => {
  const R = {
    // hints (💡) are a ledger of extra points: every `per` of them is one hint
    hints: { start: 10, cap: 60, per: 50 },
    // what each kind of help costs in 💡 and weighs on the stars
    cost: { clue: 1, check: 1, reveal: 1, answer: 3 },
    // 3 stars: no help and at most `lim` mistakes (fewer at Mestre+); 2: at most `help2` help and `err2` mistakes
    stars: { lim: 2, help2: 2, err2: 5, swapMax: 2, loseMax: 1 },
    // a wrong cell counts as a mistake once the board has stayed still for `settle` seconds
    // in games typed word by word, a wrong letter counts once its word is complete and has stayed so for `word`
    // seconds, or another word was completed after it (CDL.wordMistakes)
    mistakes: { settle: 1.5, word: 3 },
    // rewards in extra points, paid only for new wins
    earn: { win: [0, 50, 50, 100], plus: 50, daily: 100, dailyCount: 3, chest: 250, perfect: 150, ring: 150, event: [150, 250, 500] },
    // the free clue after `idle` seconds without a move, at most `max[mode]` per puzzle; `streak` wrong moves in a row
    // bring a warning
    nudge: { idle: 60, streak: 3, max: { journey: 1, track: 1, daily: 0, free: 3 } },
    // the journey: chapters of `ch` phases, the wave of harder and lighter phases, stars that open the next chapter
    journey: { ch: 12, wave: [-1, 0, 0, 0, 1, 0, -1, 0, 0, 1, 0, 1], gate: 24, swapAfter: 240, swapRestarts: 2 },
    ring: 3,
    // levels by difficulty: the first tier is free practice
    practiceTier: 0,
    // free fill of the last cells when all of them are forced
    // the free "complete the obvious" button: only for the last `max` forced cells (`first` in the first tier, Iniciante,
    // whose boards are small), so it does not finish half the board
    auto: { max: 3, first: 2, games: ['Sudoku', 'Kakuro', 'Contas'] },
    // ranking points of a win
    rank: { star: 10, tier: 15, plus: 10, max: 100, weekGames: 300 }
  };
  const starsFor = (as, m, k = 0) => as === 0 && m <= Math.max(0, R.stars.lim - k) ? 3 : as <= R.stars.help2 && m <= R.stars.err2 ? 2 : 1;
  const rankPts = (s, t, k = 0) => Math.min(R.rank.max, R.rank.star * s + R.rank.tier * t + R.rank.plus * k);
  const h = x => x / R.hints.per; // extra points -> hints
  const pl = (n, one, many) => `${n} ${n === 1 ? one : many}`;

  // ---------- texts (pt-BR), written from the numbers above ----------
  const T = {
    stars: (k = 0) => `★★★ sem ajuda e com até ${pl(Math.max(0, R.stars.lim - k), 'erro', 'erros')} · ★★ com até ${R.stars.help2} de ajuda e ${R.stars.err2} erros · ★ venceu`,
    starsShort: () => `3 estrelas: sem ajuda e com até ${pl(R.stars.lim, 'erro', 'erros')}.`,
    mistakes: () => `Erro é toda jogada que o jogo sabe que está errada: um número ou uma marca que contradiz a solução, uma mina, um grupo errado, uma seta que bate, palpites além da conta. Uma casa só conta quando fica errada por ${String(R.mistakes.settle).replace('.', ',')} segundo${R.mistakes.settle === 1 ? '' : 's'}: passar por um símbolo errado a caminho do certo não conta. Nos jogos de palavras e de somas (cruzadas, criptograma, kakuro), uma letra ou número errado só conta quando a palavra ou faixa está completa e fica assim por ${R.mistakes.word} segundos, ou quando você completa outra depois dela: trocar a ordem e corrigir logo não conta.`,
    lose: () => `Perder ou desistir mostra a resposta: aquele quebra-cabeça passa a valer no máximo ${pl(R.stars.loseMax, 'estrela', 'estrelas')}, mesmo recomeçando.`,
    help: () => `Uma pista custa ${R.cost.clue} 💡 e uma verificação, ${R.cost.check} 💡; mostrar a resposta da pista custa mais ${R.cost.reveal}; uma resposta inteira (uma palavra, a palavra secreta), ${R.cost.answer}. Cada 💡 gasto também pesa nas estrelas.`,
    wallet: () => `Você começa com ${R.hints.start} 💡 e pode guardar até ${R.hints.cap}.`,
    earn: () => `Ganha mais 💡 só com vitórias novas: fase nova da jornada ou nível novo (${h(R.earn.win[1])}, ou ${h(R.earn.win[3])} com ★★★; +${h(R.earn.plus)} no Mestre+), os ${R.earn.dailyCount} primeiros desafios do dia (+${h(R.earn.daily)}), o baú de cada capítulo (+${h(R.earn.chest)}; +${h(R.earn.perfect)} se o capítulo tiver todas as estrelas), a meta do dia (+${h(R.earn.ring)}), as etapas do evento da semana (+${R.earn.event.map(h).join(', +')}) e as palavras bônus do Sete Letras (1 💡 a cada ${R.hints.per} pontos extras). Repetições e o modo relax não rendem nada.`,
    nudge: () => `Parou por ${R.nudge.idle} segundos? Uma pista grátis aparece sozinha (no máximo ${pl(R.nudge.max.journey, 'vez', 'vezes')} por fase; nunca no desafio do dia nem no Mestre+). Mostrar a resposta dela custa normalmente. ${R.nudge.streak} erros seguidos trazem só um aviso para conferir as jogadas.`,
    swap: () => `Sem dicas e travado numa fase da jornada (${R.journey.swapAfter / 60} minutos, ${R.journey.swapRestarts} recomeços ou a resposta já vista), dá para trocar por uma versão mais leve, que vale até ${R.stars.swapMax}★.`,
    replay: () => 'Repetir uma fase ou nível traz um quebra-cabeça novo do mesmo tamanho: saber a resposta nunca vale estrelas.',
    auto: () => `No ${R.auto.games.join(', ').replace(/, ([^,]*)$/, ' e $1')}, quando só faltam ${R.auto.max} casas ou menos (${R.auto.first} no primeiro nível) e cada uma tem uma única possibilidade, um botão completa tudo de graça.`,
    journey: () => `Fases sem fim. A dificuldade sobe a cada capítulo de ${R.journey.ch} fases, com 🔥 desafios e 🍃 respiros, e passa do Mestre (Mestre+1, +2…, com estrelas mais exigentes). Se uma fase pesar, a próxima vem mais leve 🤝. Cada capítulo fecha com um baú 🎁 de ${h(R.earn.chest)} 💡, e o próximo abre com ${R.journey.gate} das ${R.journey.ch * 3} estrelas.`,
    practice: tier => `No ${tier}, as dicas são grátis e não há prêmios; nos outros, a primeira vitória de cada nível rende 💡.`,
    relax: () => 'Um quebra-cabeça novo a cada vez, na dificuldade que quiser, com dicas à vontade. Sem estrelas, 💡, metas ou ranking: só para relaxar ou treinar.',
    ring: () => `Vença ${R.ring} fases novas da jornada ou desafios do dia. Prêmio: ${h(R.earn.ring)} 💡.`,
    rank: () => `Só conta a primeira vitória de cada fase da jornada e o primeiro desafio do dia de cada jogo: <b>${R.rank.star} pontos por estrela</b>, <b>${R.rank.tier} por nível de dificuldade</b> e ${R.rank.plus} por nível de Mestre+ (até ${R.rank.max} por partida, ${R.rank.weekGames} partidas por semana).`,
    // the whole rule book, for the "Regras" page
    all: () => [
      ['Estrelas', `${T.stars()}. ${T.mistakes()} ${T.lose()}`],
      ['Dicas 💡', `${T.help()} ${T.wallet()}`],
      ['Como ganhar 💡', T.earn()],
      ['Quando travar', `${T.nudge()} ${T.swap()}`],
      ['Jornada', T.journey()],
      ['Repetições', T.replay()],
      ['Autocompletar', T.auto()],
      ['Meta do dia', T.ring()],
      ['Modo relax', T.relax()],
      ['Ranking', T.rank()]
    ]
  };
  CDL.RULES = R; CDL.starsFor = starsFor; CDL.rankPts = rankPts; CDL.ruleText = T;
})();
