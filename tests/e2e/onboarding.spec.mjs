// First-time players: the home screen lists the games before the daily challenges, and every way into a game a player
// has not seen the tutorial of yet (new and existing players alike) goes through a short tutorial (rules, how to win, a guided practice game) first.
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { watchErrors, solveWithHints, seedTut, unlock, solveDrill } from './helpers.mjs';

const fresh = async page => { await page.goto('./'); await page.evaluate(() => localStorage.clear()); await page.reload(); await page.waitForSelector('.gcard'); };
const prog = page => page.evaluate(() => JSON.parse(localStorage.getItem('cdl:p') || '{}'));

test('home: the games come first, grouped by kind; the daily challenges and the profile have their own screens', async ({ page }) => {
  await fresh(page);
  // every game once, in its group, and a menu bar to the other screens
  const groups = await page.$$eval('.cat', els => els.map(e => e.querySelectorAll('.gcard').length));
  expect(groups.reduce((a, b) => a + b, 0)).toBe(await page.evaluate(() => CDL.order.length));
  for (const h of ['#inicio', '#desafios', '#ranking', '#regras', '#perfil']) await expect(page.locator(`#nav .nb-i[href="${h}"]`)).toBeVisible();
  await expect(page.locator('.daily, .ach-band')).toHaveCount(0);
  // the first game card is on the first screen, on the phone too
  const box = await page.locator('.gcard').first().boundingBox();
  expect(box.y).toBeLessThan(page.viewportSize().height);
  await expect(page.locator('.gcard .meter')).toHaveCount(0);
  await expect(page.locator('.gcard').first()).toContainText('Novo');
  await expect(page.locator('.gcard').first().getByRole('button', { name: 'Aprender a jogar' })).toBeVisible();
  // a kind of game on its own
  await page.click('.chip:has-text("Palavras")');
  await expect(page.locator('.cat')).toHaveCount(1);
  await expect(page.locator('.cat .gcard')).toHaveCount(6);
  await page.click('.chip:has-text("Todos")');
  await expect(page.locator('.cat')).toHaveCount(4);
  await page.click('#nav a[href="#desafios"]');
  await expect(page.locator('[data-daily="sudoku"]')).toContainText('Aprender + jogar');
  // no streak box before the first daily challenge
  await expect(page.locator('.streak')).toHaveCount(0);
  // the bar is hidden while playing
  await page.click('[data-daily="sudoku"]');
  await expect(page.locator('#nav')).toBeHidden();
});

test('a daily challenge in a new game goes through the tutorial, then into the challenge', async ({ page }) => {
  const errors = watchErrors(page);
  await fresh(page);
  await page.goto('./#desafios'); await page.click('[data-daily="rainhas"]');
  await expect(page.locator('.tut .brand')).toContainText('passo 1 de 3');
  await expect(page.locator('.tut h1')).toHaveText('Como jogar Rainhas');
  await expect(page.locator('.tut .lbody')).toContainText('rainha');
  // the first step asks the player to do something before going on
  await expect(page.locator('#next')).toBeDisabled();
  await page.locator('.drill [data-i="6"]').click(); await expect(page.locator('.dr-f')).toContainText('mesma coluna');
  await solveDrill(page); await expect(page.locator('.dr-f')).toContainText('colunas 4 e 5');
  await page.click('#next');
  await expect(page.locator('.tut h1')).toHaveText('Como vencer');
  await expect(page.locator('.win-box')).toContainText('Você vence quando');
  await expect(page.locator('.tut')).toContainText('Depois do treino, vamos para o Desafio do dia');
  await page.click('#next');
  await expect(page.locator('.pt')).toHaveText('Treino · Iniciante 1');
  await expect(page.locator('#coach')).toBeVisible();
  await expect(page.locator('#hint')).toHaveClass(/pulse/);
  await page.click('#hint');
  await expect(page.locator('#coach')).toBeHidden();
  await solveWithHints(page, 'rainhas');
  await expect(page.locator('.modal h2')).toHaveText('Pronto!');
  await expect(page.locator('.modal')).toContainText('Você já sabe jogar Rainhas');
  expect((await prog(page)).rainhas.tu).toBe(1);
  expect((await prog(page)).rainhas.lv['0-0']).toBeTruthy(); // the practice counts as the first level
  await page.getByRole('button', { name: 'Ir para o Desafio do dia' }).click();
  await expect(page.locator('.pt')).toHaveText('Desafio do dia');
  // the tutorial does not come back
  await page.goto('./#inicio'); await page.goto('./#desafios'); await page.click('[data-daily="rainhas"]');
  await expect(page.locator('.pt')).toHaveText('Desafio do dia');
  expect(errors).toEqual([]);
});

test('"Já sei jogar" skips straight to where the player was going, once and for all', async ({ page }) => {
  await fresh(page);
  await page.goto('./#sudoku/fases');
  await expect(page.locator('.learn-c')).toBeVisible();
  await expect(page.locator('.stats')).toHaveCount(0);
  await page.click('.lv[data-t="0"][data-l="0"]');
  await expect(page.locator('.tut h1')).toHaveText('Como jogar Sudoku');
  await page.getByRole('button', { name: 'Já sei jogar' }).click();
  await expect(page.locator('.pt')).toHaveText('Iniciante · Nível 1');
  expect((await prog(page)).sudoku.tu).toBe(2);
  await page.goto('./#inicio'); await page.goto('./#desafios'); await page.click('[data-daily="sudoku"]');
  await expect(page.locator('.pt')).toHaveText('Desafio do dia');
});

test('"Pular treino" leaves the practice game for the destination', async ({ page }) => {
  await fresh(page);
  await page.goto('./#desafios'); await page.click('[data-daily="naval"]'); await solveDrill(page); await page.click('#next'); await page.click('#next');
  await expect(page.locator('.pt')).toHaveText('Treino · Iniciante 1');
  await page.getByRole('button', { name: 'Pular treino' }).click();
  await expect(page.locator('.pt')).toHaveText('Desafio do dia');
  expect((await prog(page)).naval.tu).toBe(2);
});

test('"Aprender a jogar" on the home screen ends on the game page', async ({ page }) => {
  await fresh(page);
  await page.locator('[data-learn="luzes"]').click();
  await expect(page).toHaveURL(/#luzes$/);
  await solveDrill(page); await page.click('#next'); await page.click('#next');
  await solveWithHints(page, 'luzes');
  await page.getByRole('button', { name: 'Ir para Interruptores' }).click();
  await expect(page.locator('.stats')).toContainText('Baú em 12 fases'); // the practice game does not count as a journey phase
  await page.goto('./#inicio');
  // games in progress come first in their group
  const first = page.locator('.cat', { has: page.locator('[data-id="luzes"]') }).locator('.gcard').first();
  await expect(first).toContainText('Interruptores'); await expect(first).not.toContainText('Novo');
});

test('a friend\'s challenge link teaches a newcomer first, then plays the same board', async ({ page }) => {
  await page.goto('./'); await page.evaluate(() => localStorage.clear()); await seedTut(page, ['caminho']); await page.reload();
  await page.goto('./#caminho/fases'); await page.click('[data-free="0"]'); await page.waitForSelector('#hint');
  const url = await page.evaluate(() => { const l = JSON.parse(localStorage.getItem('cdl:last')); return `#vs/caminho/0/${l.seed}/90/2`; });
  const board = await page.locator('.board').innerHTML();
  const friend = await (await page.context().browser().newContext({ viewport: page.viewportSize() })).newPage();
  await friend.goto('./' + url);
  await friend.getByRole('button', { name: 'Aceitar' }).click();
  await expect(friend.locator('.tut .brand')).toContainText('passo 1 de 3');
  await solveDrill(friend); await friend.click('#next');
  await expect(friend.locator('.tut')).toContainText('o desafio do seu amigo');
  await friend.click('#next');
  await solveWithHints(friend, 'caminho');
  await friend.getByRole('button', { name: 'Aceitar o desafio do amigo' }).click();
  await expect(friend.locator('.pt')).toContainText('Desafio de amigo');
  expect(await friend.locator('.board').innerHTML()).toBe(board);
});

test('players who already played see the tutorial once too, then carry on where they were', async ({ page }) => {
  await page.goto('./');
  for (const P of [{ lv: { '0-0': { s: 3, t: 40 } }, ls: {}, dy: {} }, { lv: {}, ls: { regras: 1 }, dy: {} }, { lv: {}, ls: {}, dy: { '2026-01-01': 1 } }]) {
    await page.evaluate(P => { localStorage.clear(); localStorage.setItem('cdl:p', JSON.stringify({ rainhas: P })); }, P);
    await page.goto('./#inicio'); await page.reload();
    const card = page.locator('.gcard', { hasText: 'Rainhas' });
    await expect(card).toContainText('Fazer o tutorial');
    await page.goto('./#rainhas');
    await expect(page.locator('.learn-c')).toContainText('Falta o tutorial');
    await page.goto('./#desafios'); await page.click('[data-daily="rainhas"]');
    await expect(page.locator('.tut h1')).toHaveText('Como jogar Rainhas');
  }
  // once done, it never comes back, and the earlier results are still there
  await page.evaluate(() => { localStorage.clear(); localStorage.setItem('cdl:p', JSON.stringify({ rainhas: { lv: { '0-0': { s: 3, t: 40 } }, ls: {}, dy: {} } })); });
  await page.goto('./#rainhas'); await page.reload();
  await page.goto('./#desafios'); await page.click('[data-daily="rainhas"]'); await solveDrill(page); await page.click('#next'); await page.click('#next');
  await solveWithHints(page, 'rainhas');
  await page.getByRole('button', { name: 'Ir para o Desafio do dia' }).click();
  await expect(page.locator('.pt')).toHaveText('Desafio do dia');
  const P = (await prog(page)).rainhas;
  expect(P.tu).toBe(1);
  expect(P.lv['0-0'].s).toBe(3); // the practice did not overwrite a better result
  await page.goto('./#inicio'); await page.goto('./#desafios'); await page.click('[data-daily="rainhas"]');
  await expect(page.locator('.pt')).toHaveText('Desafio do dia');
});

test('the game page shows the player\'s numbers', async ({ page }) => {
  await page.goto('./');
  await page.evaluate(() => { localStorage.clear(); localStorage.setItem('cdl:p', JSON.stringify({ kakuro: { lv: { '0-0': { s: 3, t: 75 }, '0-1': { s: 2, t: 50 }, '1-0': { s: 1, t: 200 } }, ls: {}, dy: {}, tu: 1 } })); });
  await page.goto('./#kakuro'); await page.reload();
  const stats = page.locator('.stats');
  await expect(stats).toContainText(/0\s*fases/);
  await expect(stats).toContainText(/6\s*estrelas/);
  await expect(stats.locator('.best')).toContainText('Iniciante0:50');
  await expect(stats.locator('.best')).toContainText('Fácil3:20');
  await expect(stats).toContainText('Hoje: pendente');
});

for (const scheme of ['light', 'dark']) {
  test(`tutorial screens pass axe (${scheme})`, async ({ browser }, info) => {
    const ctx = await browser.newContext({ ...info.project.use, colorScheme: scheme }), page = await ctx.newPage();
    const audit = async where => {
      const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
      expect(r.violations.map(v => `${v.id} on ${where}: ${v.nodes.slice(0, 3).map(n => n.target.join(' ')).join(', ')}`)).toEqual([]);
    };
    await fresh(page); await audit('home');
    await page.goto('./#desafios'); await page.click('[data-daily="kakuro"]'); await audit('step 1');
    await solveDrill(page); await audit('exercise solved'); await page.click('#next'); await audit('step 2');
    await page.click('#next'); await page.waitForSelector('#coach'); await audit('practice with the coach mark');
    await ctx.close();
  });
}

// progress arriving from the account (a sync after the lesson is marked done) must not throw the player out of the
// lesson they moved on to, nor out of the tutorial
test('a lesson stays open when the account brings progress', async ({ page }) => {
  await unlock(page, 'sudoku');
  await page.goto('./#sudoku/escola'); await page.reload(); await page.click('.lcard[data-ls="0"]'); await page.waitForSelector('.lesson');
  while (await page.locator('#next').count()) { if (await page.locator('#next').isDisabled()) await solveDrill(page); await page.click('#next'); }
  await page.click('#nextL'); await expect(page.locator('.lesson .brand')).toContainText('Lição 2');
  await page.evaluate(() => CDL.refresh());
  await expect(page.locator('.lesson .brand')).toContainText('Lição 2');
  await page.click('.lesson .back'); await page.waitForSelector('.lcard');
  await page.evaluate(() => CDL.refresh()); await expect(page.locator('.lcard').first()).toBeVisible();
});
