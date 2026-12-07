// Solver bot: plays every game to the win screen using only the in-game hints, like a player who presses
// "Dica" and accepts each suggestion. Proves that hints always lead to a solution, that every game is
// winnable in a real browser on desktop and phone, and that nothing throws along the way.
import { test, expect } from '@playwright/test';
import { GAMES, unlock, watchErrors } from './helpers.mjs';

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
      await page.goto(`./#${id}`); await page.reload();
      await page.click(`.lv[data-t="${tier}"][data-l="5"]`);
      await page.waitForSelector('#hint');
      // the toolbar is disabled the moment the puzzle is solved; the win dialog follows shortly after
      for (let step = 0; step < 400 && !(await page.isDisabled('#hint')); step++) {
        const choices = await page.$$eval('#say .btn', bs => bs.map(b => b.textContent));
        if (id === 'detetive' && choices.length > 2) {
          // the accusation: the last hint highlights the victim and the culprit on the plan
          const who = await page.$$eval('.dc.hl .tok:not(.vic)', t => t.map(x => x.textContent));
          await page.locator('#say .btn').nth(choices.findIndex(c => c[0] === who[0])).click();
          continue;
        }
        await page.click('#hint', { timeout: 2000 }).catch(() => { });
        const accept = page.locator('#say .btn').first();
        if (await accept.count() && !(await page.isDisabled('#hint'))) await accept.click({ timeout: 2000 }).catch(() => { });
      }
      await expect(page.locator('.modal h2')).toHaveText('Resolvido!', { timeout: 5000 });
      expect(errors).toEqual([]);
    });
  }
}
