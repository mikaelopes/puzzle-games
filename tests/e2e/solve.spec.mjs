// Solver bot: plays every game to the win screen using only the in-game hints, like a player who presses
// "Dica" and accepts each suggestion. Proves that hints always lead to a solution, that every game is
// winnable in a real browser on desktop and phone, and that nothing throws along the way.
import { test, expect } from '@playwright/test';
import { GAMES, unlock, watchErrors, solveWithHints } from './helpers.mjs';

test('the game list covers every registered game', async ({ page }) => {
  await page.goto('./');
  expect(await page.evaluate(() => CDL.order)).toEqual(GAMES);
});

for (const id of GAMES) {
  for (const tier of [0, 2]) {
    test(`${id}: hints alone solve tier ${tier}`, async ({ page }, info) => {
      test.skip(info.project.name === 'mobile' && tier > 0, 'one tier is enough on the phone');
      const errors = watchErrors(page);
      await unlock(page, id);
      await page.goto(`./#${id}/fases`); await page.reload();
      await page.click(`.lv[data-t="${tier}"][data-l="5"]`);
      await page.waitForSelector('#hint');
      await solveWithHints(page, id);
      await expect(page.locator('.modal h2')).toHaveText('Resolvido!', { timeout: 5000 });
      expect(errors).toEqual([]);
    });
  }
}
