// Engagement features end to end: daily streak, sharing a result, achievements, challenge links.
import { test, expect } from '@playwright/test';
import { watchErrors, solveWithHints, seedTut } from './helpers.mjs';

const dayKey = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const daysAgo = n => { const d = new Date(); d.setDate(d.getDate() - n); return dayKey(d); };

test.beforeEach(async ({ context }, info) => {
  test.skip(info.project.name !== 'desktop', 'desktop only: the phone uses the native share sheet');
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
});

test('daily streak: shown on the home screen, extended by today\'s challenge, shared without spoilers', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('./');
  await page.evaluate(([a, b]) => { localStorage.clear(); localStorage.setItem('cdl:p', JSON.stringify({ sudoku: { lv: {}, ls: {}, dy: { [a]: 1, [b]: 1 } }, rainhas: { lv: {}, ls: {}, dy: {}, tu: 1 } })); }, [daysAgo(1), daysAgo(2)]);
  await page.reload();
  await expect(page.locator('.streak b')).toHaveText('2 dias seguidos');
  await expect(page.locator('.streak')).toContainText('Faça um desafio hoje');

  await page.click('[data-daily="rainhas"]');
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

test('achievements: earned on the first win, announced once, listed on the home screen', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('./');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await expect(page.locator('.ach-band h2')).toContainText('0 de');
  // a new player's first win is the practice game of the first-time tutorial
  await page.goto('./#rainhas'); await page.click('.lv[data-t="0"][data-l="0"]');
  await page.click('#next'); await page.click('#next');
  await page.waitForSelector('#hint');
  await solveWithHints(page, 'rainhas');
  await expect(page.locator('.modal .ach-new')).toContainText('Primeira página');
  // the next win does not announce it again
  await page.getByRole('button', { name: 'Jogar Iniciante 2' }).click(); await page.waitForSelector('#hint');
  await solveWithHints(page, 'rainhas');
  await expect(page.locator('.modal h2')).toHaveText('Resolvido!');
  await expect(page.locator('.modal .ach-new')).toHaveCount(0);
  await page.goto('./#inicio');
  await expect(page.locator('.ach.done')).toContainText('Primeira página');
  await expect(page.locator('.ach-band h2')).toContainText('1 de');
  expect(errors).toEqual([]);
});

test('players who already had progress are not flooded with old achievements', async ({ page }) => {
  await page.goto('./');
  await page.evaluate(() => { localStorage.clear(); localStorage.setItem('cdl:p', JSON.stringify({ rainhas: { lv: { '0-0': { s: 3, t: 40 } }, ls: {}, dy: {}, tu: 1 } })); });
  await page.reload();
  await page.goto('./#rainhas'); await page.click('.lv[data-t="0"][data-l="1"]'); await page.waitForSelector('#hint');
  await solveWithHints(page, 'rainhas');
  await expect(page.locator('.modal h2')).toHaveText('Resolvido!');
  await expect(page.locator('.modal .ach-new')).toHaveCount(0);
});

test('challenge link: the shared result opens the same board for a friend and compares the results', async ({ page, browser }) => {
  const errors = watchErrors(page);
  await page.goto('./'); await page.evaluate(() => localStorage.clear()); await seedTut(page, ['caminho']); await page.reload();
  await page.click('[data-daily="caminho"]'); await page.waitForSelector('#hint');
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
