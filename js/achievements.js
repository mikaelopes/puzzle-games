// Daily streak and achievements. Both are derived from the progress record (cdl:p), so they sync with the account
// through the existing progress merge and need no storage of their own. Pure functions, unit-tested in Node.
(() => {
  const DAY = 864e5;
  const key = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const parse = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d, 12); }; // noon: safe across DST
  const shift = (k, n) => key(new Date(parse(k).getTime() + n * DAY));
  const weekOf = k => { const d = parse(k); return shift(k, -((d.getDay() + 6) % 7)); }; // Monday of that week

  // Days with at least one daily challenge solved, in any game.
  const playedDays = P => new Set(Object.values(P || {}).flatMap(g => Object.keys((g && g.dy) || {})));

  // Consecutive days with a daily challenge. One missed day per week is forgiven (a "freeze") as long as the days
  // on both sides of it were played. Today does not break the streak until it is over.
  function streak(P, today) {
    const days = playedDays(P);
    const run = end => {
      let n = 0, k = end; const used = new Set();
      for (; ;) {
        if (days.has(k)) { n++; k = shift(k, -1); continue; }
        const w = weekOf(k), before = shift(k, -1);
        if (!used.has(w) && days.has(before)) { used.add(w); k = before; continue; }
        return { n, freezes: used.size };
      }
    };
    const doneToday = days.has(today);
    const cur = run(doneToday ? today : shift(today, -1));
    // the longest run ever: try every played day as the end of a run
    let best = cur.n; for (const d of days) if (!days.has(shift(d, 1))) best = Math.max(best, run(d).n);
    return { current: cur.n, best, doneToday, freezes: cur.freezes };
  }

  // ---------- achievements ----------
  // levels by difficulty are keyed tier-level; journey phases (j-n) keep their tier in d
  const lvs = (P, id) => Object.entries((P[id] && P[id].lv) || {}).map(([k, r]) => ({ t: k.startsWith('j-') ? r.d : +k.split('-')[0], s: r.s, time: r.t, k }));
  // stars count outside the first tier's practice levels, where hints are free
  const starLv = (P, order) => allLv(P, order).filter(x => !x.k.startsWith('0-'));
  // journey phases in order: the longest run of 3-star phases, and whether a whole chapter has 3 stars
  const jRun = (P, id) => { const lv = (P[id] && P[id].lv) || {}; let best = 0, cur = 0; for (let n = 0; lv[`j-${n}`]; n++) { cur = lv[`j-${n}`].s === 3 ? cur + 1 : 0; best = Math.max(best, cur); } return best; };
  const jPerfect = (P, id) => { const lv = (P[id] && P[id].lv) || {}; for (let c = 0; lv[`j-${c * 12 + 11}`]; c++) if ([...Array(12)].every((_, i) => (lv[`j-${c * 12 + i}`] || {}).s === 3)) return true; return false; };
  const allLv = (P, order) => order.flatMap(id => lvs(P, id).map(x => ({ ...x, id })));
  const sum = a => a.reduce((x, y) => x + y, 0);
  // each test returns [progress, goal]
  const LIST = [
    { id: 'primeiro', icon: '✏️', name: 'Primeira página', desc: 'Resolva um nível de qualquer jogo.', test: (P, o) => [Math.min(1, allLv(P, o).length), 1] },
    { id: 'explorador', icon: '🧭', name: 'Explorador', desc: 'Resolva pelo menos um nível em 7 jogos diferentes.', test: (P, o) => [o.filter(id => lvs(P, id).length).length, 7] },
    { id: 'colecionador', icon: '🗂️', name: 'Caderno completo', desc: 'Resolva pelo menos um nível em todos os jogos.', test: (P, o) => [o.filter(id => lvs(P, id).length).length, o.length] },
    { id: 'estudioso', icon: '📚', name: 'Estudioso', desc: 'Conclua 10 lições.', test: (P, o) => [sum(o.map(id => Object.keys((P[id] && P[id].ls) || {}).length)), 10] },
    { id: 'professor', icon: '🎓', name: 'Professor', desc: 'Conclua todas as lições de todos os jogos.', test: (P, o, G) => [sum(o.map(id => Object.keys((P[id] && P[id].ls) || {}).length)), sum(o.map(id => G[id].nLessons))] },
    { id: 'estrelas100', icon: '⭐', name: 'Cem estrelas', desc: 'Junte 100 estrelas.', test: (P, o) => [sum(starLv(P, o).map(x => x.s)), 100] },
    { id: 'estrelas500', icon: '🌟', name: 'Constelação', desc: 'Junte 500 estrelas.', test: (P, o) => [sum(starLv(P, o).map(x => x.s)), 500] },
    { id: 'semajuda', icon: '🧠', name: 'Sem ajuda', desc: 'Resolva 25 fases ou níveis com 3 estrelas (fora do primeiro nível).', test: (P, o) => [starLv(P, o).filter(x => x.s === 3).length, 25] },
    { id: 'relampago', icon: '⚡', name: 'Relâmpago', desc: 'Resolva um nível Difícil em menos de 2 minutos, com 3 estrelas.', test: (P, o) => [allLv(P, o).some(x => x.t === 3 && x.s === 3 && x.time < 120) ? 1 : 0, 1] },
    { id: 'mestre', icon: '🏆', name: 'Mestre', desc: 'Resolva 10 níveis Mestre com 3 estrelas.', test: (P, o) => [allLv(P, o).filter(x => x.t === 4 && x.s === 3).length, 10] },
    { id: 'serie', icon: '🎯', name: 'Em série', desc: 'Vença 10 fases seguidas da jornada com 3 estrelas.', test: (P, o) => [Math.min(10, Math.max(0, ...o.map(id => jRun(P, id)))), 10] },
    { id: 'perfeito', icon: '💯', name: 'Capítulo perfeito', desc: 'Feche um capítulo da jornada com todas as 36 estrelas.', test: (P, o) => [o.some(id => jPerfect(P, id)) ? 1 : 0, 1] },
    { id: 'trilha', icon: '🗺️', name: 'Desbravador', desc: 'Resolva 60 fases ou níveis de um mesmo jogo.', test: (P, o) => [Math.max(0, ...o.map(id => lvs(P, id).length)), 60] },
    { id: 'diario', icon: '📅', name: 'Hábito', desc: 'Faça desafios do dia em 7 dias seguidos.', test: (P, o, G, today) => [Math.min(7, streak(P, today).best), 7] },
    { id: 'diario30', icon: '🔥', name: 'Chama acesa', desc: 'Faça desafios do dia em 30 dias seguidos.', test: (P, o, G, today) => [Math.min(30, streak(P, today).best), 30] },
    { id: 'maratona', icon: '🏃', name: 'Maratona', desc: 'Faça o desafio do dia de todos os jogos no mesmo dia.', test: (P, o) => {
      const days = {}; for (const id of o) for (const d of Object.keys((P[id] && P[id].dy) || {})) days[d] = (days[d] || 0) + 1;
      return [Math.max(0, ...Object.values(days)), o.length];
    } }
  ];
  function achievements(P, order, games, today) {
    return LIST.map(a => { const [cur, goal] = a.test(P || {}, order, games, today); return { id: a.id, icon: a.icon, name: a.name, desc: a.desc, cur: Math.min(cur, goal), goal, done: cur >= goal }; });
  }
  CDL.streak = streak;
  CDL.achievements = achievements;
  CDL.dayKey = key;
})();
