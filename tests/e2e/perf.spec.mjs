// Performance budgets. The site has no build step, so these guard against regressions as games and word lists grow:
// what the home screen downloads, what it must NOT download, and how long a puzzle of the hardest tier takes to appear.
// Every measurement is attached to the test (annotation "metric") so the QA dashboard can chart it.
import { test, expect } from '@playwright/test';
import { GAMES, unlock } from './helpers.mjs';

export const BUDGET = {
  homeKB: 290, // everything the home screen downloads (uncompressed; GitHub Pages serves it gzipped). Lowered from 600 when the games started loading on demand (js/catalog.js); raised from 250 for the Arcade redesign (Bungee + Chivo fonts, css/app.css with design tokens)
  homeReadyMs: 1500, // navigation start until the game cards are on screen
  levelReadyMs: 2500 // click on a hardest-tier level until the board is playable (puzzles are generated in the browser)
};
const metric = (name, value, unit, budget) => test.info().annotations.push({ type: 'metric', description: JSON.stringify({ name, value, unit, budget }) });

test.describe('performance budgets', () => {
  test.describe.configure({ mode: 'serial' }); // the 'perf' project runs alone, after the other suites (playwright.config.mjs)

  test('home screen: download size and time to first render', async ({ page }) => {
    const files = [];
    page.on('requestfinished', async r => { const s = await r.sizes().catch(() => null); files.push({ url: r.url(), bytes: s ? s.responseBodySize : 0 }); });
    await page.goto('./#inicio');
    await page.waitForSelector('.gcard');
    const ready = await page.evaluate(() => Math.round(performance.now()));
    await page.waitForLoadState('networkidle');
    const kb = Math.round(files.reduce((a, f) => a + f.bytes, 0) / 1024);
    metric('Home download', kb, 'KB', BUDGET.homeKB);
    metric('Home ready', ready, 'ms', BUDGET.homeReadyMs);
    expect(kb, files.map(f => `${f.url} ${f.bytes}`).join('\n')).toBeLessThanOrEqual(BUDGET.homeKB);
    expect(ready).toBeLessThanOrEqual(BUDGET.homeReadyMs);
    // the 63k-word guess list (~390 KB) only loads when Palavra Oculta opens
    expect(files.map(f => f.url).filter(u => u.includes('secret-word-ok'))).toEqual([]);
    // nor the ~210k-word dictionary of Sete Letras (~590 KB), which only loads when that game opens
    expect(files.map(f => f.url).filter(u => u.includes('letters-ok'))).toEqual([]);
    // nor the crossword bank (~50 KB), loaded when the crosswords open
    expect(files.map(f => f.url).filter(u => u.endsWith('/js/words.js'))).toEqual([]);
    // the handwriting font (Caveat) is only used inside the games, so the home screen never fetches it
    expect(files.map(f => f.url).filter(u => /fonts\.gstatic\.com\/s\/caveat/i.test(u))).toEqual([]);
    // nor the code of any game: the catalogue (js/catalog.js) is enough to draw the cards, a game loads when opened
    const code = await page.evaluate(() => [...new Set(CDL.order.flatMap(id => CDL.games[id].src))]);
    expect(code.length).toBeGreaterThan(20);
    expect(files.map(f => f.url).filter(u => code.some(src => u.endsWith('/' + src)))).toEqual([]);
    // signed out, the Firebase SDK is never downloaded
    expect(files.map(f => f.url).filter(u => u.includes('firebasejs'))).toEqual([]);
  });

  test('the guess list loads when Palavra Oculta opens', async ({ page }) => {
    await unlock(page, 'oculta');
    const req = page.waitForRequest(r => r.url().includes('secret-word-ok'));
    await page.goto('./#oculta/fases'); await page.reload();
    await page.click('.lv[data-t="0"][data-l="0"]');
    await req;
  });

  for (const id of GAMES) {
    test(`${id}: hardest tier is ready in time`, async ({ page }) => {
      await unlock(page, id);
      await page.goto(`./#${id}/fases`); await page.reload();
      const tier = await page.evaluate(id => CDL.games[id].tiers.length - 1, id);
      await page.evaluate(id => {
        // open the last tier for this test (it normally needs levels of the tier before it)
        const P = JSON.parse(localStorage.getItem('cdl:p'));
        for (let t = 0; t < CDL.games[id].tiers.length; t++) for (let l = 0; l < 12; l++) P[id].lv[`${t}-${l}`] ||= { s: 3, t: 60 };
        localStorage.setItem('cdl:p', JSON.stringify(P));
      }, id);
      await page.reload();
      const t0 = await page.evaluate(() => performance.now());
      await page.locator(`.lv[data-t="${tier}"]:not(.done)`).first().click(); // levels are endless: the first open one after the 12 seeded
      await page.waitForSelector('#hint:not([disabled])');
      const ms = Math.round(await page.evaluate(() => performance.now()) - t0);
      metric(`${id} ready`, ms, 'ms', BUDGET.levelReadyMs);
      expect(ms).toBeLessThanOrEqual(BUDGET.levelReadyMs);
    });
  }
});
