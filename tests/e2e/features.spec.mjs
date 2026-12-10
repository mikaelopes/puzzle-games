// Engagement features end to end: daily streak, sharing a result, achievements, challenge links.
import { test, expect } from '@playwright/test';
import { watchErrors, solveWithHints, seedTut, unlock, solveDrill } from './helpers.mjs';

const dayKey = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const daysAgo = n => { const d = new Date(); d.setDate(d.getDate() - n); return dayKey(d); };

test.beforeEach(async ({ context }, info) => {
  test.skip(info.project.name !== 'desktop', 'desktop only: the phone uses the native share sheet');
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
});

test('daily streak: shown on the daily challenges screen, extended by today\'s challenge, shared without spoilers', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('./');
  await page.evaluate(([a, b]) => { localStorage.clear(); localStorage.setItem('cdl:p', JSON.stringify({ sudoku: { lv: {}, ls: {}, dy: { [a]: 1, [b]: 1 } }, rainhas: { lv: {}, ls: {}, dy: {}, tu: 1 } })); }, [daysAgo(1), daysAgo(2)]);
  await page.reload(); await page.goto('./#desafios');
  await expect(page.locator('.streak b')).toHaveText('2 dias seguidos');
  await expect(page.locator('.streak')).toContainText('Faça um desafio hoje');

  await page.goto('./#desafios'); await page.click('[data-daily="rainhas"]');
  await page.waitForSelector('#hint');
  await solveWithHints(page, 'rainhas');
  await expect(page.locator('.modal h2')).toHaveText('Resolvido!');
  await expect(page.locator('.modal .streak-won')).toContainText('3 dias seguidos');

  await page.getByRole('button', { name: 'Compartilhar' }).click();
  await expect(page.locator('#toast')).toContainText('copiado');
  const text = await page.evaluate(() => navigator.clipboard.readText());
  expect(text).toContain('Caderno de Lógica · Rainhas');
  expect(text).toContain('Desafio do dia');
  expect(text).toContain('🔥 3 dias seguidos');
  expect(text).toMatch(/★/);
  await expect(page.locator('.modal')).toBeVisible(); // sharing keeps the dialog open

  await page.getByRole('button', { name: 'Voltar' }).click();
  await expect(page.locator('.streak b')).toHaveText('3 dias seguidos');
  await expect(page.locator('.streak')).toContainText('garantida hoje');
  expect(errors).toEqual([]);
});

test('achievements: earned on the first win, announced once, listed on the profile', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('./');
  await page.evaluate(() => localStorage.clear());
  await page.reload(); await page.goto('./#perfil');
  await expect(page.locator('.ach-band h2')).toContainText('0 de');
  // a new player's first win is the practice game of the first-time tutorial
  await page.goto('./#rainhas/fases'); await page.click('.lv[data-t="0"][data-l="0"]');
  await solveDrill(page); await page.click('#next'); await page.click('#next');
  await page.waitForSelector('#hint');
  await solveWithHints(page, 'rainhas');
  await expect(page.locator('.modal .ach-new')).toContainText('Primeira página');
  // the next win does not announce it again
  await page.getByRole('button', { name: 'Jogar Iniciante 2' }).click(); await page.waitForSelector('#hint');
  await solveWithHints(page, 'rainhas');
  await expect(page.locator('.modal h2')).toHaveText('Resolvido!');
  await expect(page.locator('.modal .ach-new')).toHaveCount(0);
  await page.goto('./#perfil');
  await expect(page.locator('.ach.done')).toContainText('Primeira página');
  await expect(page.locator('.ach-band h2')).toContainText('1 de');
  expect(errors).toEqual([]);
});

test('players who already had progress are not flooded with old achievements', async ({ page }) => {
  await page.goto('./');
  await page.evaluate(() => { localStorage.clear(); localStorage.setItem('cdl:p', JSON.stringify({ rainhas: { lv: { '0-0': { s: 3, t: 40 } }, ls: {}, dy: {}, tu: 1 } })); });
  await page.reload();
  await page.goto('./#rainhas/fases'); await page.click('.lv[data-t="0"][data-l="1"]'); await page.waitForSelector('#hint');
  await solveWithHints(page, 'rainhas');
  await expect(page.locator('.modal h2')).toHaveText('Resolvido!');
  await expect(page.locator('.modal .ach-new')).toHaveCount(0);
});

test('challenge link: the shared result opens the same board for a friend and compares the results', async ({ page, browser }) => {
  const errors = watchErrors(page);
  await page.goto('./'); await page.evaluate(() => localStorage.clear()); await seedTut(page, ['caminho']); await page.reload();
  await page.goto('./#desafios'); await page.click('[data-daily="caminho"]'); await page.waitForSelector('#hint');
  const board = await page.locator('.board').innerHTML();
  await solveWithHints(page, 'caminho');
  await page.getByRole('button', { name: 'Compartilhar' }).click();
  const text = await page.evaluate(() => navigator.clipboard.readText());
  const link = text.match(/Consegue bater\? (\S+)/)[1];
  expect(link).toMatch(/#vs\/caminho\/2\/\d+\/\d+\/[1-3]$/);

  // the friend: another browser profile, nothing saved
  const friend = await (await browser.newContext({ viewport: { width: 1280, height: 860 } })).newPage();
  const fErrors = watchErrors(friend);
  await friend.goto('./'); await seedTut(friend, ['caminho']); await friend.reload(); // the friend already knows the game; onboarding.spec covers a newcomer
  await friend.goto(link.replace(/^https?:\/\/[^/]+\/(puzzle-games\/)?/, './'));
  await expect(friend.locator('.modal h2')).toHaveText('Desafio de um amigo');
  await friend.getByRole('button', { name: 'Aceitar' }).click();
  await friend.waitForSelector('#hint');
  await expect(friend.locator('.pt')).toContainText('Desafio de amigo');
  expect(await friend.locator('.board').innerHTML()).toBe(board); // exactly the same puzzle
  await expect(friend).toHaveURL(/#caminho$/);
  await solveWithHints(friend, 'caminho');
  await expect(friend.locator('.modal .vs-res')).toContainText('Amigo');
  await expect(friend.locator('.modal .vs-verdict')).toContainText(/venceu|Empate/);
  expect([...errors, ...fErrors]).toEqual([]);
});

test('a malformed challenge link just opens the home screen', async ({ page }) => {
  await page.goto('./#vs/naoexiste/9/abc/1/7');
  await expect(page.locator('.gcard').first()).toBeVisible();
  await expect(page.locator('.modal')).toHaveCount(0);
});

test('Sete Letras: a rare but real word counts like any other', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('./'); await page.evaluate(() => localStorage.clear()); await seedTut(page, ['letras']); await page.reload();
  await page.goto('./#desafios'); await page.click('[data-daily="letras"]'); await page.waitForSelector('.lt-k');
  await page.waitForFunction(() => window.LETRAS_OK);
  // a dictionary word these letters spell that is not one of the answers
  const rare = await page.evaluate(() => {
    const keys = [...document.querySelectorAll('.lt-hex .lt-k')], center = document.querySelector('.lt-k.mid').dataset.k, letters = keys.map(k => k.dataset.k);
    const answers = new Set(CDL.games.letras._test.wordsFor(letters, center)); let prev = '';
    for (const m of window.LETRAS_OK.matchAll(/([A-Z])([a-z]*)/g)) {
      prev = prev.slice(0, m[1].charCodeAt(0) - 65) + m[2];
      if (prev.includes(center) && [...prev].every(c => letters.includes(c)) && !answers.has(prev)) return prev;
    }
  });
  expect(rare).toBeTruthy();
  await page.keyboard.type(rare); await page.keyboard.press('Enter');
  await expect(page.locator('.lt-msg')).toContainText('é rara, mas vale');
  await expect(page.locator('.lt-found li.rare')).toHaveCount(1);
  await expect(page.locator('.lt-h')).toContainText('1 palavra');
  // the same word again does not count twice
  await page.keyboard.type(rare); await page.keyboard.press('Enter');
  await expect(page.locator('.lt-msg')).toContainText('já achou');
  expect(errors).toEqual([]);
});

test('Sete Letras: meet the goals with any words, keep going for bonus points, then finish and see every word', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('./'); await page.evaluate(() => localStorage.clear()); await seedTut(page, ['letras']); await page.reload();
  await page.goto('./#letras'); await page.click('[data-j="0"]'); await page.waitForSelector('.lt-k'); // journey phase 1: Iniciante
  const words = await page.evaluate(() => {
    const keys = [...document.querySelectorAll('.lt-hex .lt-k')], center = document.querySelector('.lt-k.mid').dataset.k;
    return CDL.games.letras._test.wordsFor(keys.map(k => k.dataset.k), center).sort((a, b) => b.length - a.length);
  });
  await expect(page.locator('.lt-goals li')).toHaveCount(3);
  await expect(page.locator('.lt-goals li.ok')).toHaveCount(0);
  await expect(page.locator('#hint')).toHaveText('Dica · 💡10'); // everyone starts with 10 hints
  await expect(page.locator('.lt-end')).toBeHidden(); // nothing to finish before the goals are met
  // the longest words first: they fill the hard goal, then the others
  let k = 0;
  while (!(await page.locator('#say').isVisible())) { await page.keyboard.type(words[k++]); await page.keyboard.press('Enter'); }
  await expect(page.locator('#say')).toContainText('Metas cumpridas');
  await expect(page.locator('.lt-goals li.ok')).toHaveCount(3);
  expect(k).toBe(6); // Iniciante: 1 + 2 + 3 words, whichever they are
  await expect(page.locator('.timer')).toHaveClass(/frozen/);
  await page.getByRole('button', { name: 'Continuar procurando' }).click();
  await expect(page.locator('#say')).toBeHidden();
  await page.keyboard.type(words[k]); await page.keyboard.press('Enter');
  await expect(page.locator('.lt-msg')).toContainText('bônus');
  const xp = await page.evaluate(() => JSON.parse(localStorage.getItem('cdl:p')).letras.xp['j-0']);
  expect(xp).toBeGreaterThan(0);
  await page.getByRole('button', { name: 'Finalizar fase' }).click();
  const modal = page.locator('.modal');
  await expect(modal).toContainText('Resolvido!');
  await expect(modal).toContainText(`${k + 1} palavras`);
  await expect(modal.locator('.lt-all li')).toHaveCount(words.length);
  await expect(modal.locator('.lt-all li.miss')).toHaveCount(words.length - k - 1);
  expect((await page.evaluate(() => JSON.parse(localStorage.getItem('cdl:p')).letras.lv['j-0'])).s).toBe(3);
  expect(errors).toEqual([]);
});

test('help costs 💡: a clue 1, showing its answer 1 more; extra points add hints; with none left the button explains how to earn more', async ({ page }) => {
  await page.goto('./');
  await page.evaluate(() => { localStorage.clear(); localStorage.setItem('cdl:p', JSON.stringify({ letras: { lv: {}, ls: {}, dy: {}, tu: 1, xp: { 'j-1': 100 } }, luzes: { lv: {}, ls: {}, dy: {}, tu: 1 } })); });
  await page.goto('./#luzes'); await page.reload();
  await page.click('[data-j="0"]'); await page.waitForSelector('#hint');
  await expect(page.locator('#hint')).toHaveText('Dica · 💡12'); // 10 to start + 100 extra points
  await page.click('#hint'); await expect(page.locator('#hint')).toHaveText('Dica · 💡11');
  await expect(page.locator('#say .btn').first()).toHaveText('Tocar · 💡1');
  await page.locator('#say .btn').first().click(); await expect(page.locator('#hint')).toHaveText('Dica · 💡10');
  await page.evaluate(() => { const p = CDL.Store.get('p'); p.luzes.fh = { ...p.luzes.fh, ...Object.fromEntries([...Array(10)].map((_, i) => ['x' + i, 1])) }; CDL.Store.set('p', p); CDL.refresh(); });
  await page.click('#hint');
  await expect(page.locator('.modal h2')).toHaveText('Sem dicas 💡');
  await page.locator('.modal .btn').click();
  await page.goto('./#inicio');
  const run = await page.evaluate(() => JSON.parse(localStorage.getItem(Object.keys(localStorage).find(k => k.includes('s:luzes:')))));
  expect(run.as).toBe(2); // the clue and its answer weigh on the stars
});

test('relax mode: hints as many as wanted, no stars, nothing counted', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('./'); await page.evaluate(() => localStorage.clear()); await seedTut(page, ['luzes']); await page.reload();
  await page.goto('./#luzes/fases'); await page.click('[data-free="0"]'); await page.waitForSelector('#hint');
  await expect(page.locator('#hint')).toHaveText('Dica');
  for (let k = 0; k < 12 && !(await page.isDisabled('#hint')); k++) { await page.click('#hint'); await page.locator('#say .btn').first().click().catch(() => { }); }
  await expect(page.locator('.modal')).toContainText('Modo relax');
  await expect(page.locator('.modal .stars')).toHaveCount(0);
  const P = await page.evaluate(() => JSON.parse(localStorage.getItem('cdl:p')).luzes);
  expect(Object.keys(P.fh || {})).toEqual([]); expect(P.wd || {}).toEqual({});
  expect(errors).toEqual([]);
});

test('daily goal and weekly event: wins fill the ring and pay 💡 once', async ({ page }) => {
  await page.goto('./'); await page.evaluate(() => {
    const d = new Date(), k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    localStorage.clear(); localStorage.setItem('cdl:p', JSON.stringify({ luzes: { lv: {}, ls: {}, dy: {}, tu: 1, wd: { [`${k}|j-7`]: 3, [`${k}|d-${k}`]: 2, [`${k}|0-3`]: 3 } } }));
  });
  await page.reload();
  await expect(page.locator('.ring-c')).toContainText('Vença 3 fases novas');
  await expect(page.locator('.ring text')).toHaveText('2/3');
  await expect(page.locator('.ev-c')).toBeVisible();
  await page.locator('[data-next="luzes"]').click(); await page.waitForSelector('#hint');
  await solveWithHints(page, 'luzes');
  await expect(page.locator('.modal')).toContainText('Meta do dia cumprida');
  const xp = await page.evaluate(() => JSON.parse(localStorage.getItem('cdl:p'))._.xp);
  expect(Object.keys(xp).filter(k => k.startsWith('ring-'))).toHaveLength(1);
  await page.goto('./#inicio');
  await expect(page.locator('.ring text')).toHaveText('3/3');
});

// stuck helper: a long pause or a run of mistakes brings the game's own hint, free (js/app.js, NUDGE)
const savedRun = (page, id) => page.evaluate(id => { const k = Object.keys(localStorage).find(k => k.includes(`s:${id}:`)); return k && JSON.parse(localStorage.getItem(k)); }, id);
test('a player who stops for a minute gets a free suggestion, twice at most', async ({ page }) => {
  const errors = watchErrors(page);
  await page.clock.install();
  await page.goto('./'); await page.evaluate(() => localStorage.clear()); await seedTut(page, ['luzes']); await page.reload();
  await page.goto('./#luzes/fases'); await page.click('.lv[data-t="0"][data-l="0"]'); await page.waitForSelector('#hint');
  await page.clock.runFor(50_000);
  await expect(page.locator('#say')).toBeHidden(); // not yet
  await page.clock.runFor(11_000);
  await expect(page.locator('#say .nudge-h')).toContainText('Sugestão grátis');
  await expect(page.locator('#say')).toContainText('parou para pensar');
  // the suggestion stays until the player moves on: no second one on top of it
  await page.clock.runFor(200_000);
  await expect(page.locator('#say .nudge-h')).toHaveCount(1);
  await page.goto('./#inicio'); // leaving saves the game
  expect((await savedRun(page, 'luzes')).as).toBe(0); // no hint counted: the stars are intact
  expect(errors).toEqual([]);
});

test('mistakes count for the stars; three in a row bring a warning that gives nothing away', async ({ page }) => {
  await page.goto('./'); await page.evaluate(() => localStorage.clear()); await seedTut(page, ['sudoku']); await page.reload();
  await page.goto('./#sudoku'); await page.click('[data-j="0"]'); await page.waitForSelector('#hint');
  const moves = await page.evaluate(() => {
    const pz = CDL.games.sudoku.generate(0, CDL.U.rng(CDL.U.hashStr('sudoku:j:0')));
    return pz.grid.map((v, i) => [v, i]).filter(([v]) => !v).slice(0, 3).map(([, i]) => [i, pz.sol[i] % 9 + 1]); // a digit that is not the answer
  });
  for (const [k, [i, d]] of moves.entries()) {
    await page.click(`.sd-grid [data-i="${i}"]`); await page.keyboard.press(String(d));
    if (k < 2) await expect(page.locator('#say')).toBeHidden();
  }
  await expect(page.locator('#say')).toContainText('Confira suas últimas jogadas');
  await expect(page.locator('#say .btn')).toHaveCount(0);
  await page.goto('./#inicio');
  const run = await savedRun(page, 'sudoku'); expect(run.as).toBe(0); expect(run.m).toBe(3);
});

test('Sudoku: when the last cells are forced, a free button fills them and the win keeps 3 stars', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('./'); await page.evaluate(() => localStorage.clear()); await seedTut(page, ['sudoku']); await page.reload();
  await page.goto('./#sudoku'); await page.click('[data-j="0"]'); await page.waitForSelector('#hint');
  const moves = await page.evaluate(() => {
    const pz = CDL.games.sudoku.generate(0, CDL.U.rng(CDL.U.hashStr('sudoku:j:0')));
    return pz.grid.map((v, i) => [v, i]).filter(([v]) => !v).map(([, i]) => [i, pz.sol[i]]);
  });
  // phase 1 is in the first tier: the offer waits until only 2 cells are left (not with 3)
  const first = await page.evaluate(() => CDL.RULES.auto.first);
  for (const [i, d] of moves.slice(0, -(first + 1))) { await page.click(`.sd-grid [data-i="${i}"]`); await page.keyboard.press(String(d)); }
  await page.waitForTimeout(300); await expect(page.locator('#say')).toBeHidden();
  const [i3, d3] = moves.at(-(first + 1)); await page.click(`.sd-grid [data-i="${i3}"]`); await page.keyboard.press(String(d3));
  await expect(page.locator('#say')).toContainText(`últimas ${first} casas`);
  await page.getByRole('button', { name: 'Completar' }).click();
  await expect(page.locator('.modal')).toContainText('Resolvido!');
  await expect(page.locator('.modal')).toContainText('Ajudas: 0');
  expect((await page.evaluate(() => JSON.parse(localStorage.getItem('cdl:p')).sudoku.lv['j-0'])).s).toBe(3);
  expect(errors).toEqual([]);
});

test('journey: endless phases on a map, the chapter chest gives a free hint, the home card plays the next phase', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('./'); await page.evaluate(() => {
    const lv = {}; for (let n = 0; n < 11; n++) lv['j-' + n] = { s: 3, t: 40, d: 0 };
    localStorage.clear(); localStorage.setItem('cdl:p', JSON.stringify({ luzes: { lv, ls: {}, dy: {}, tu: 1 } }));
  });
  await page.reload();
  await expect(page.locator('[data-next="luzes"]')).toHaveText('Jogar · Fase 12');
  await page.goto('./#luzes'); await page.waitForSelector('.jmap');
  await expect(page.locator('.jn.cur')).toHaveAttribute('aria-label', /Fase 12, .*com baú/);
  await expect(page.locator('.jn.lock').first()).toBeDisabled();
  await page.locator('.jn.cur').click(); await page.waitForSelector('#hint');
  await expect(page.locator('.play-top')).toContainText('Fase 12');
  await solveWithHints(page, 'luzes');
  await expect(page.locator('.modal')).toContainText('Baú do capítulo aberto');
  const P = await page.evaluate(() => JSON.parse(localStorage.getItem('cdl:p')).luzes);
  expect(P.lv['j-11'].d).toBeGreaterThanOrEqual(0); expect('cap-11' in P.xp).toBe(true); // paid once (the bot's huge balance leaves no room under the cap)
  await expect(page.locator('.modal .btn.pri')).toHaveText(/^Fase 13/);
  expect(errors).toEqual([]);
});

test('journey: two phases that cost hints make the next one easier', async ({ page }) => {
  await page.goto('./'); await page.evaluate(() => {
    const lv = {}; for (let n = 0; n < 26; n++) lv['j-' + n] = { s: n >= 24 ? 1 : 3, t: 40, d: 2 };
    localStorage.clear(); localStorage.setItem('cdl:p', JSON.stringify({ sudoku: { lv, ls: {}, dy: {}, tu: 1 } }));
  });
  await page.reload(); await page.goto('./#sudoku'); await page.waitForSelector('.jmap');
  await expect(page.locator('.jn.cur')).toHaveAttribute('aria-label', /Fase 27, Fácil, Ajustada/);
});

test('ranking without accounts says so and loads no Firebase', async ({ page }) => {
  const errors = watchErrors(page), urls = []; page.on('request', r => urls.push(r.url()));
  await page.goto('./#ranking'); await page.waitForSelector('.rank');
  await expect(page.locator('#rk-join')).toContainText('contas');
  expect(urls.filter(u => u.includes('firebasejs'))).toEqual([]);
  expect(errors).toEqual([]);
});

// a level lost earlier (no lives left) opens again with the way out, not as a dead board
test('Setas: a level lost earlier opens with "Recomeçar"', async ({ page }) => {
  await unlock(page, 'setas');
  const open = async () => { await page.goto('./#setas/fases'); await page.reload(); await page.click('.lv[data-t="1"][data-l="0"]'); await page.waitForSelector('.ar-st [data-k]'); };
  await open();
  await page.locator('.ar-st [data-k]').first().dispatchEvent('click'); await page.waitForTimeout(700);
  await page.goto('./#inicio'); await page.waitForSelector('.gcard'); // leaving saves the game: edit it after
  await page.evaluate(() => { const k = Object.keys(localStorage).find(k => k.startsWith('cdl:s:setas:')); const v = JSON.parse(localStorage.getItem(k)); v.st = { g: [], l: 0 }; localStorage.setItem(k, JSON.stringify(v)); });
  await open();
  await expect(page.locator('#say')).toContainText('Sem vidas');
  await page.click('#say .btn:has-text("Recomeçar")');
  await expect(page.locator('.ar-lives .heart:not(.off)')).toHaveCount(3);
});

// pressing the next arrow while another is still leaving: the redraw when that one finishes must not swallow the tap
test('Setas: a tap held while another arrow leaves still releases it', async ({ page }) => {
  await unlock(page, 'setas');
  await page.goto('./#setas/fases'); await page.reload(); await page.click('.lv[data-t="0"][data-l="0"]'); await page.waitForSelector('.ar-st [data-k]');
  const left = async () => +(await page.locator('.ar-lives').textContent()).match(/(\d+) setas/)[1];
  const n0 = await left();
  const freeArrow = async () => { await page.click('#hint'); const k = await page.locator('.ar-st .arw.hl').getAttribute('data-k'); await page.click('#say .btn:has-text("Soltar")'); return k; };
  await freeArrow(); // one arrow leaves
  await page.click('#hint'); const k2 = await page.locator('.ar-st .arw.hl').getAttribute('data-k');
  // the screen position of the arrow's tail cell (its bounding box centre can be off the line)
  const svg = await page.locator(`.ar-st [data-k="${k2}"] .hit`).evaluate(el => { const p = el.points[0], m = el.getScreenCTM(); return [m.a * p.x + m.c * p.y + m.e, m.b * p.x + m.d * p.y + m.f]; });
  // press now, lift after the first arrow has finished leaving (and the board was redrawn)
  await page.mouse.move(svg[0], svg[1]); await page.mouse.down(); await page.waitForTimeout(1000); await page.mouse.up();
  await expect.poll(left).toBe(n0 - 2);
});

// tapping through a wrong symbol on the way to another (sun → moon → empty) is not a mistake; a wrong symbol left on
// the board is
test('Sol e Lua: cycling through a cell is not a mistake, leaving a wrong symbol is', async ({ page }) => {
  await unlock(page, 'sollua');
  await page.goto('./#sollua/fases'); await page.reload(); await page.click('.lv[data-t="1"][data-l="0"]'); await page.waitForSelector('.sl-wrap [data-i]');
  const settle = await page.evaluate(() => CDL.RULES.mistakes.settle * 1000);
  const m = () => page.evaluate(() => { const k = Object.keys(localStorage).find(k => k.startsWith('cdl:s:sollua:')); return k ? JSON.parse(localStorage.getItem(k)).m : 0; });
  const cell = page.locator('.sl-wrap [data-i]:not(.giv)').first();
  for (let i = 0; i < 3; i++) await cell.click(); // sun, moon, empty: one of them was wrong for a moment
  await page.waitForTimeout(settle + 600); expect(await m()).toBe(0);
  await cell.click(); await page.waitForTimeout(settle + 600); // sun, left alone
  await cell.click(); await page.waitForTimeout(settle + 600); // moon, left alone: one of the two was wrong
  expect(await m()).toBe(1);
});

// rule breaks turn red only after the board settles, so the tap cycle (sun → moon) never flashes red
test('Sol e Lua: rule breaks turn red only after the pause, and fixed cells clear at once', async ({ page }) => {
  await unlock(page, 'sollua');
  await page.goto('./#sollua/fases'); await page.reload(); await page.click('.lv[data-t="1"][data-l="0"]'); await page.waitForSelector('.sl-wrap [data-i]');
  const settle = await page.evaluate(() => CDL.RULES.mistakes.settle * 1000);
  // the row where suns can certainly break the "at most half" rule: given suns plus empty cells
  const row = await page.evaluate(() => {
    const cells = [...document.querySelectorAll('.sl-wrap [data-i]')], n = Math.round(Math.sqrt(cells.length));
    let best = null;
    for (let r = 0; r < n; r++) {
      const c = cells.slice(r * n, r * n + n), empty = c.filter(b => /vazia$/.test(b.getAttribute('aria-label'))), suns = c.filter(b => /: sol$/.test(b.getAttribute('aria-label')));
      if (!best || empty.length + suns.length > best.score) best = { score: empty.length + suns.length, ids: empty.map(b => +b.dataset.i), n };
    }
    return best;
  });
  expect(row.score).toBeGreaterThan(row.n / 2);
  for (const i of row.ids) await page.click(`.sl-wrap [data-i="${i}"]`); // all suns, quickly
  await expect(page.locator('.sl-wrap .bad')).toHaveCount(0);
  await page.waitForTimeout(settle + 400);
  expect(await page.locator('.sl-wrap .bad').count()).toBeGreaterThan(0);
  // emptying the row again clears the red at once, without waiting
  for (const i of row.ids) { await page.click(`.sl-wrap [data-i="${i}"]`); await page.click(`.sl-wrap [data-i="${i}"]`); }
  expect(await page.locator('.sl-wrap .bad').count()).toBe(0);
});

// the same pause for Rainhas (queens that attack each other) and Barracas (a row with too many tents)
for (const [id, label] of [['rainhas', 'clashing queens'], ['barracas', 'a row over its number']]) {
  test(`${id}: ${label} turn red only after the pause`, async ({ page }) => {
    await unlock(page, id);
    await page.goto(`./#${id}/fases`); await page.reload(); await page.click('.lv[data-t="1"][data-l="0"]'); await page.waitForSelector('#hint');
    const settle = await page.evaluate(() => CDL.RULES.mistakes.settle * 1000);
    let cells, red;
    if (id === 'rainhas') {
      cells = ['.qc[data-i="0"]', '.qc[data-i="1"]']; red = '.qc.bad'; // two queens side by side
    } else {
      // the row with the fewest tents asked for, and one more tent than that
      const pick = await page.evaluate(() => {
        const keys = [...document.querySelectorAll('.bk-board .bk-k')], n = Math.round(Math.sqrt(document.querySelectorAll('.bk-board .bc').length));
        let best = null;
        for (let y = 0; y < n; y++) {
          const want = +keys[y].textContent, free = [...document.querySelectorAll('.bk-board button.bc')].map(b => +b.dataset.i).filter(i => (i / n | 0) === y);
          if (free.length > want && (!best || want < best.want)) best = { want, free };
        }
        return best.free.slice(0, best.want + 1);
      });
      cells = pick.map(i => `.bk-board [data-i="${i}"]`); red = '.bk-k.over';
    }
    for (const c of cells) { await page.click(c); await page.click(c); } // two taps: the piece
    await expect(page.locator(red)).toHaveCount(0);
    await page.waitForTimeout(settle + 400);
    expect(await page.locator(red).count()).toBeGreaterThan(0);
    // taking one away clears the red at once
    await page.click(cells[0]); await expect(page.locator(red)).toHaveCount(0);
  });
}

// crosswords: typing a word in the wrong order (or in the wrong boxes) and fixing it a moment later is not a mistake;
// a wrong letter counts once its word is complete and stays so (CDL.RULES.mistakes.word) or another word is completed
test('Palavras cruzadas: a word fixed right after typing it costs nothing; a wrong word left alone does', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('./'); await page.evaluate(() => localStorage.clear()); await seedTut(page, ['cruzadas']); await page.reload();
  await page.goto('./#cruzadas'); await page.click('[data-j="0"]'); await page.waitForSelector('.cw-grid .cc');
  const { settle, wait } = await page.evaluate(() => ({ settle: CDL.RULES.mistakes.settle * 1000, wait: CDL.RULES.mistakes.word * 1000 }));
  const words = await page.evaluate(() => CDL.games.cruzadas.generate(0, CDL.U.rng(CDL.U.hashStr('cruzadas:j:0'))).words.map(e => ({ d: e.dir, n: e.num, ans: e.ans })));
  // the board on screen is that puzzle
  expect(await page.locator('.cw-lists li').count()).toBe(words.length);
  const m = () => page.evaluate(() => { const k = Object.keys(localStorage).find(k => k.startsWith('cdl:s:cruzadas:')); return k ? JSON.parse(localStorage.getItem(k)).m || 0 : 0; });
  const typeWord = async (e, s) => { await page.click(`.cl[data-d="${e.d}"] li[data-n="${e.n}"]`); await page.keyboard.type(s); };
  const swap = s => s[1] + s[0] + s.slice(2);
  const [a, b] = [words[0], words.find(e => e.d !== words[0].d) || words[1]];
  await typeWord(a, swap(a.ans)); // first two letters swapped
  await page.waitForTimeout(1000);
  await typeWord(a, a.ans); // fixed a second later
  await page.waitForTimeout(wait + settle + 800);
  expect(await m()).toBe(0);
  await typeWord(b, 'Q'.repeat(b.ans.length)); // a wrong word, left alone
  await page.waitForTimeout(wait + settle + 800);
  expect(await m()).toBeGreaterThan(0);
  expect(errors).toEqual([]);
});

// crosswords: no "Verificar" button that could pass for a free answer check; a full grid with a wrong letter gets a
// free notice, with an optional (paid) button that marks the wrong letters
test('Palavras cruzadas: a full grid with a wrong letter is announced, and marking the wrong letters is optional', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('./'); await page.evaluate(() => localStorage.clear()); await seedTut(page, ['cruzadas']); await page.reload();
  await page.goto('./#cruzadas'); await page.click('[data-j="0"]'); await page.waitForSelector('.cw-grid .cc');
  await expect(page.locator('.side [data-a="check"]')).toHaveCount(0);
  await expect(page.locator('.side [data-a="word"]')).toContainText('Revelar esta palavra');
  // the words, with the one to spoil last: a word whose last cell no other word crosses
  const words = await page.evaluate(() => {
    const pz = CDL.games.cruzadas.generate(0, CDL.U.rng(CDL.U.hashStr('cruzadas:j:0')));
    const cells = e => e.ans.split('').map((_, k) => (e.r + (e.dir === 'D' ? k : 0)) * pz.w + e.c + (e.dir === 'A' ? k : 0));
    const last = pz.words.find(e => pz.words.filter(o => cells(o).includes(cells(e).at(-1))).length === 1);
    return [...pz.words.filter(e => e !== last), last].map(e => ({ d: e.dir, n: e.num, ans: e.ans }));
  });
  for (const [k, e] of words.entries()) {
    const wrong = e.ans.slice(0, -1) + (e.ans.at(-1) === 'Q' ? 'Z' : 'Q');
    await page.click(`.cl[data-d="${e.d}"] li[data-n="${e.n}"]`); await page.keyboard.type(k === words.length - 1 ? wrong : e.ans);
  }
  await expect(page.locator('#say')).toContainText('A grade está cheia, mas alguma letra não bate');
  await expect(page.locator('.cw-grid .bad')).toHaveCount(0); // nothing given away until asked
  await page.click('#say button:has-text("Marcar as letras erradas")');
  await expect(page.locator('.cw-grid .bad')).toHaveCount(1);
  await expect(page.locator('#say')).toContainText('A letra errada está marcada');
  expect(errors).toEqual([]);
});

// Sudoku: the same as crosswords, no "Verificar" button; a full grid with a wrong number is announced, marking is optional
test('Sudoku: a full grid with a wrong number is announced, and marking the wrong numbers is optional', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('./'); await page.evaluate(() => localStorage.clear()); await seedTut(page, ['sudoku']); await page.reload();
  await page.goto('./#sudoku'); await page.click('[data-j="0"]'); await page.waitForSelector('#hint');
  await expect(page.locator('.side [data-a="check"]')).toHaveCount(0);
  const moves = await page.evaluate(() => {
    const pz = CDL.games.sudoku.generate(0, CDL.U.rng(CDL.U.hashStr('sudoku:j:0')));
    return pz.grid.map((v, i) => [i, pz.sol[i], v]).filter(([, , v]) => !v).map(([i, d]) => [i, d]);
  });
  // two empty cells of the same row with different answers swap places: no repeated number, but both wrong
  const [a, b] = (() => { for (const x of moves) for (const y of moves) if (x !== y && (x[0] / 9 | 0) === (y[0] / 9 | 0) && x[1] !== y[1]) return [x, y]; })();
  for (const [i, d] of moves) {
    const put = i === a[0] ? b[1] : i === b[0] ? a[1] : d;
    await page.click(`.sd-grid [data-i="${i}"]`); await page.keyboard.press(String(put));
  }
  await expect(page.locator('#say')).toContainText('A grade está cheia, mas algum número não bate');
  await expect(page.locator('.sd-grid .wrong')).toHaveCount(0);
  await page.click('#say button:has-text("Marcar os números errados")');
  await expect(page.locator('.sd-grid .wrong')).toHaveCount(2);
  expect(errors).toEqual([]);
});

// word games do not bring back an answer the player has just met (js/app.js fresh()): the seed is drawn again, and
// the board keeps that seed when opened again
test('Quente ou Frio: a word played recently is not drawn again, and a board reopens the same', async ({ page }) => {
  const errors = watchErrors(page);
  const rw = () => page.evaluate(() => JSON.parse(localStorage.getItem('cdl:rw') || '{}').quentefrio);
  const open = async () => { await page.goto('./#inicio'); await page.waitForSelector('.gcard'); await page.goto('./#quentefrio'); await page.click('[data-j="0"]'); await page.waitForSelector('#hint'); };
  await page.goto('./'); await page.evaluate(() => localStorage.clear()); await seedTut(page, ['quentefrio']); await page.reload();
  await open();
  const first = await rw(); const A = first.h[0], key = Object.keys(first.u)[0]; // A: the answers of that board
  expect(first.h).toEqual([A]);
  await open(); // the same board again: same seed, nothing new in the history
  expect(await rw()).toEqual(first);
  // as if A had just been played elsewhere: a board not opened yet avoids it
  await page.evaluate(([A]) => { localStorage.setItem('cdl:rw', JSON.stringify({ quentefrio: { h: [A], u: {} } })); for (const k of Object.keys(localStorage)) if (k.startsWith('cdl:s:')) localStorage.removeItem(k); }, [A]);
  await open();
  const after = await rw();
  expect(after.h[0][0]).not.toBe(A[0]);
  expect(after.u[key]).not.toEqual(first.u[key]);
  // a corrupted history is ignored, not fatal
  for (const bad of ['5', '"x"', '[]', '{"quentefrio":5}', '{"quentefrio":{"h":"x","u":[]}}', '{"quentefrio":{"h":[1,null],"u":{"x":"y"}}}', '{"__proto__":{"polluted":1}}']) {
    await page.evaluate(b => { localStorage.setItem('cdl:rw', b); for (const k of Object.keys(localStorage)) if (k.startsWith('cdl:s:')) localStorage.removeItem(k); }, bad);
    await open();
    expect(await page.evaluate(() => ({}).polluted)).toBeUndefined();
  }
  expect(errors).toEqual([]);
});

// crosswords: no keyboard drawn on the page (the device's own is used, through a hidden field), and a finished word
// moves on to the first empty box of the next one
test('Palavras cruzadas: typing goes through the device keyboard, and a finished word moves on to the next', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('./'); await page.evaluate(() => localStorage.clear()); await seedTut(page, ['cruzadas']); await page.reload();
  await page.goto('./#cruzadas'); await page.click('[data-j="0"]'); await page.waitForSelector('.cw-grid .cc');
  await expect(page.locator('.board .kb')).toHaveCount(0);
  const words = await page.evaluate(() => CDL.games.cruzadas.generate(0, CDL.U.rng(CDL.U.hashStr('cruzadas:j:0'))).words.map(e => ({ d: e.dir, n: e.num, ans: e.ans })));
  const [a, b] = words;
  await page.click(`.cl[data-d="${a.d}"] li[data-n="${a.n}"]`);
  await expect(page.locator('.cw-in')).toBeFocused(); // a tap opens the keyboard
  // as a phone sends it: text only, no usable key events
  for (const ch of a.ans) await page.locator('.cw-in').evaluate((el, ch) => { el.value = ' ' + ch; el.dispatchEvent(new InputEvent('input', { inputType: 'insertText', data: ch })); }, ch.toLowerCase());
  await expect(page.locator('.cl li.on')).toHaveAttribute('data-n', String(b.n)); // on to the next word
  await expect(page.locator(`.cl[data-d="${a.d}"] li[data-n="${a.n}"]`)).toHaveClass(/full/);
  // a deletion from the phone keyboard
  await page.locator('.cw-in').evaluate(el => { el.dispatchEvent(new InputEvent('beforeinput', { inputType: 'deleteContentBackward', cancelable: true })); });
  expect(errors).toEqual([]);
});

// crosswords: the words of the last boards stay out of a new one, and a challenge link carries the board itself
test('Palavras cruzadas: recent words stay out of a new board, and a challenge link gives the same board', async ({ page }) => {
  const errors = watchErrors(page);
  const rw = () => page.evaluate(() => JSON.parse(localStorage.getItem('cdl:rw') || '{}').cruzadas);
  await page.goto('./'); await page.evaluate(() => localStorage.clear()); await seedTut(page, ['cruzadas']); await page.reload();
  const open = async () => { await page.goto('./#inicio'); await page.waitForSelector('.gcard'); await page.goto('./#cruzadas'); await page.click('[data-j="0"]'); await page.waitForSelector('.cw-grid .cc'); };
  // with no history, phase 1 is the seed's own board; its words then count as met in an earlier phase
  await open();
  const base = (await rw()).h[0];
  await page.evaluate(b => { localStorage.setItem('cdl:rw', JSON.stringify({ cruzadas: { h: [b], u: {} } })); for (const k of Object.keys(localStorage)) if (k.startsWith('cdl:s:')) localStorage.removeItem(k); }, base);
  await open();
  const R = await rw(), mine = R.h[0], code = Object.values(R.u)[0].c;
  expect(mine.filter(w => base.includes(w))).toEqual([]);
  // the board on screen is the one in the code
  const fromCode = await page.evaluate(c => CDL.games.cruzadas.decode(0, c).words.map(e => e.clue), code);
  expect(await page.locator('.cw-lists li').count()).toBe(fromCode.length);
  // a friend opening the link gets that board, not the seed's own
  const seed = await page.evaluate(() => CDL.U.hashStr('cruzadas:j:0'));
  await page.goto('./#inicio'); await page.evaluate(() => localStorage.removeItem('cdl:rw'));
  await page.goto(`./#vs/cruzadas/0/${seed}/60/2/${code}`); await page.click('.modal .btn:has-text("Aceitar")'); await page.waitForSelector('.cw-grid .cc');
  const shown = await page.locator('.cw-lists li').allInnerTexts();
  expect(fromCode.every(c => shown.some(t => t.includes(c)))).toBe(true);
  expect(errors).toEqual([]);
});

// the profile: a name that greets the player, an avatar colour shown in the menu bar, and a theme kept on this device
test('profile: name, avatar colour and theme are kept, and markup in a name is only text', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('./'); await page.evaluate(() => localStorage.clear()); await page.reload();
  await page.click('#nav .nb-i[href="#perfil"]'); await page.waitForSelector('.prof');
  await page.fill('#me-f input[name=name]', '  Ana   <b>Lógica</b>‮ ');
  await page.click('#me-f button[type=submit]');
  await expect(page.locator('.prof-h h1')).toHaveText('Ana <b>Lógica</b>');
  await page.locator('.sw').nth(2).click();
  await expect(page.locator('#nav .av')).toHaveAttribute('style', /#0a7f73/);
  await page.locator('.seg label', { hasText: 'Escuro' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.reload(); await page.waitForSelector('.prof');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark'); // before the app even runs (index.html)
  await page.goto('./#inicio');
  await expect(page.locator('.hero h1')).toHaveText('Olá, Ana <b>Lógica</b>!');
  await expect(page.locator('.hero h1 b')).toHaveCount(0);
  await page.goto('./#perfil'); await page.locator('.seg label', { hasText: 'Automático' }).click();
  await expect(page.locator('html')).not.toHaveAttribute('data-theme', /./);
  // a corrupted profile falls back to the defaults
  await page.evaluate(() => { localStorage.setItem('cdl:me', '{"name":5,"color":"red;background:url(x)"}'); localStorage.setItem('cdl:~theme', '"<x>"'); });
  await page.reload(); await page.waitForSelector('.prof');
  await expect(page.locator('.prof-h h1')).toHaveText('Seu perfil');
  await expect(page.locator('#nav .av')).toHaveAttribute('style', /#2453c9/);
  expect(errors).toEqual([]);
});

test('going back lands where the player came from: the category, the game page tab, the daily challenges', async ({ page }) => {
  const errors = watchErrors(page);
  await unlock(page, 'luzes');
  // home, Caminhos group, open a game and come back: the same group, the game's card on screen
  await page.goto('./#inicio'); await page.reload(); await page.click('.chip[data-cat="caminhos"]');
  await page.click('.gcard[data-id="luzes"] a.btn');
  await expect(page.locator('.htabs [aria-current]')).toHaveText('Jornada');
  await page.click('.htabs a:has-text("Fases clássicas")'); await expect(page).toHaveURL(/#luzes\/fases$/);
  await page.click('.hub-nav a:has-text("Início")');
  await expect(page.locator('.chip[data-cat="caminhos"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.gcard[data-id="luzes"]')).toBeInViewport();
  // a classic level goes back to the classic levels, from the arrow and from the win dialog
  await page.goto('./#luzes/fases'); await page.click('.lv[data-t="0"][data-l="0"]'); await page.waitForSelector('#hint');
  await expect(page.locator('.play-top .back')).toHaveAttribute('href', '#luzes/fases');
  await solveWithHints(page, 'luzes');
  await expect(page.locator('.modal h2')).toHaveText('Resolvido!');
  // the dialog's buttons: the main one first, on a line of its own; none breaks its label over two lines or leaves the sheet
  const sheet = await page.locator('.modal .sheet').boundingBox(), bs = page.locator('.modal .acts .btn');
  const boxes = await bs.evaluateAll(els => els.map(e => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, pri: e.classList.contains('pri') }; }));
  const pri = boxes.find(b => b.pri);
  for (const b of boxes) { expect(b.h).toBeLessThan(52); expect(b.x + b.w).toBeLessThanOrEqual(sheet.x + sheet.width); if (!b.pri) expect(b.y).toBeGreaterThan(pri.y); }
  await page.getByRole('button', { name: 'Voltar' }).click();
  await expect(page).toHaveURL(/#luzes\/fases$/); await expect(page.locator('.lv').first()).toBeVisible();
  // the daily challenge goes back to the daily challenges
  await page.goto('./#desafios'); await page.click('[data-daily="luzes"]'); await page.waitForSelector('#hint');
  await page.click('.play-top .back'); await expect(page).toHaveURL(/#desafios$/); await expect(page.locator('[data-daily="luzes"]')).toBeVisible();
  expect(errors).toEqual([]);
});
