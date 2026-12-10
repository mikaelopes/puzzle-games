// Accessibility: axe-core (WCAG 2.1 A/AA rules) on every kind of screen, in light and dark mode.
// Fails on any violation; known exceptions must be listed in ALLOW with a reason.
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { GAMES, unlock, watchErrors } from './helpers.mjs';

const ALLOW = []; // [{ id: 'rule-id', why: '...' }]
async function audit(page, where) {
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).disableRules(ALLOW.map(a => a.id)).analyze();
  const report = r.violations.map(v => `${v.id} (${v.impact}) on ${where}: ${v.help}\n    ${v.nodes.slice(0, 3).map(n => n.target.join(' ')).join('\n    ')}`);
  expect(report, report.join('\n')).toEqual([]);
}

for (const scheme of ['light', 'dark']) {
  test.describe(`${scheme} mode`, () => {
    test.use({ colorScheme: scheme });
    test('home screen', async ({ page }) => {
      await page.goto('./#inicio'); await page.waitForSelector('.gcard');
      await audit(page, 'home');
    });
    test('daily challenges and profile screens', async ({ page }) => {
      await page.goto('./#desafios'); await page.waitForSelector('.drows');
      await audit(page, 'daily challenges');
      await page.goto('./#perfil'); await page.waitForSelector('.prof');
      await audit(page, 'profile');
    });
    test('rules page, written from js/rules.js', async ({ page }) => {
      const errors = watchErrors(page);
      await page.goto('./#regras'); await page.waitForSelector('.rules-p h2');
      const R = await page.evaluate(() => CDL.RULES);
      await expect(page.locator('.rules-p')).toContainText(`até ${R.hints.cap}`);
      await expect(page.locator('.rules-p')).toContainText(`${R.journey.gate} das ${R.journey.ch * 3} estrelas`);
      await expect(page.locator('.rules-p')).not.toContainText(/undefined|NaN/);
      await audit(page, 'rules');
      expect(errors).toEqual([]);
    });
    for (const id of GAMES) {
      test(`${id}: game page, lesson and play screen`, async ({ page }) => {
        const errors = watchErrors(page);
        await unlock(page, id);
        await page.goto(`./#${id}/fases`); await page.reload(); await page.waitForSelector('.lv');
        await audit(page, `${id} page`);
        await page.goto(`./#${id}/escola`); await audit(page, `${id} school`);
        await page.click('.lcard[data-ls="0"]'); await page.waitForSelector('.lesson');
        await audit(page, `${id} lesson`);
        await page.goto(`./#${id}/fases`); await page.reload(); await page.click(`.lv[data-t="0"][data-l="0"]`); await page.waitForSelector('#hint');
        await page.waitForTimeout(200);
        await audit(page, `${id} play`);
        await page.click('#hint'); await page.waitForTimeout(100);
        await audit(page, `${id} hint`);
        expect(errors).toEqual([]);
      });
    }
  });
}
