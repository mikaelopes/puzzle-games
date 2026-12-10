// Anti-tampering in the browser: hostile addresses, storage edited by hand or corrupted, and forged challenge links.
// The app must not crash, must not run injected markup, and must not hand out what the link or the storage claims.
import { test, expect } from '@playwright/test';
import { watchErrors, GAMES } from './helpers.mjs';

// a flag any injected markup would set: if it ever runs, the test fails
const XSS = `<img src=x onerror="window.__pwned=1">`;
const pwned = page => page.evaluate(() => window.__pwned);

test('hostile addresses: no crash, no injected markup, and the app lands on a real screen', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('./');
  const hashes = ['#constructor', '#__proto__', '#toString', '#hasOwnProperty', '#prototype', '#ranking/constructor', '#ranking/__proto__',
    `#${encodeURIComponent(XSS)}`, `#ranking/${encodeURIComponent(XSS)}`, '#vs/constructor/0/1/1/3', '#vs/__proto__/0/1/1/3',
    '#vs/sudoku/9/1/60/3', '#vs/sudoku/0/1/60/9', '#vs/sudoku/0/99999999999/60/3', '#vs/sudoku/-1/1/60/3', '#vs/sudoku/0/1/1234567/3',
    `#vs/sudoku/0/1/60/3${encodeURIComponent(XSS)}`, '#regras/../../etc', '#' + 'a'.repeat(5000), '#%E0%A4%A', '#vs/', '#////'];
  for (const h of hashes) {
    await page.evaluate(h => { location.hash = h; }, h);
    await page.waitForTimeout(80);
    await expect(page.locator('#app')).not.toBeEmpty();
    // a modal for a refused link is fine; a game board for a forged one is not
    expect(await page.locator('.board').count(), h).toBe(0);
  }
  expect(await pwned(page)).toBeUndefined();
  expect(errors).toEqual([]);
});

// storage values a player could type in the browser's tools, or a broken device could leave behind
const CORRUPT = {
  p: ['{', 'null', '5', '"x"', '[]', '{"sudoku":5}', '{"sudoku":{"lv":5,"ls":null,"dy":"x"}}', '{"sudoku":{"lv":{"0-0":null,"0-1":{"s":"3"}}}}',
    '{"__proto__":{"polluted":1},"constructor":{"lv":{}}}', '{"sudoku":{"xp":{"a":-1e12,"b":"9e9"},"fh":{"x":-999}}}'],
  ach: ['5', '{"a":1}', 'null', '"x"'], last: ['5', '{"g":"constructor"}', '{"g":"sudoku","t":99,"l":-5}', `{"g":"sudoku","label":"${XSS.replace(/"/g, '\\"')}"}`],
  rank: ['5', `{"nick":"${XSS.replace(/"/g, '\\"')}"}`, '[]'], rkw: ['5', '{"a":1}', '"rk/x"'], 'ar:grid': ['"x"', '{}']
};
for (const [key, values] of Object.entries(CORRUPT)) {
  test(`corrupted storage "${key}": the app opens, plays and keeps working`, async ({ page }) => {
    const errors = watchErrors(page);
    for (const v of values) {
      await page.goto('./#inicio');
      await page.evaluate(([k, v]) => { localStorage.clear(); localStorage.setItem('cdl:' + k, v); }, [key, v]);
      await page.reload(); await page.waitForSelector('.gcard');
      await page.goto('./#sudoku/fases'); await page.waitForSelector('.hub-h, .learn-c, .lv', { timeout: 10000 });
      await page.goto('./#ranking'); await page.waitForSelector('.rank');
      expect(await pwned(page), `${key} = ${v}`).toBeUndefined();
      expect(await page.evaluate(() => ({}).polluted), 'Object.prototype untouched').toBeUndefined();
    }
    expect(errors).toEqual([]);
  });
}

test('a corrupted saved game is dropped, not fatal: the level opens on a fresh board', async ({ page }) => {
  const errors = watchErrors(page);
  for (const id of GAMES) {
    await page.goto('./#inicio');
    await page.evaluate(id => {
      localStorage.clear();
      localStorage.setItem('cdl:p', JSON.stringify({ [id]: { lv: {}, ls: {}, dy: {}, tu: 1 } }));
    }, id);
    await page.goto(`./#${id}/fases`); await page.reload(); await page.click('.lv[data-t="0"][data-l="0"]'); await page.waitForSelector('#hint');
    await page.goto('./#inicio'); await page.waitForSelector('.gcard');
    // every saved game of this level gets garbage in each field the app and the game read
    await page.evaluate(() => { for (const k of Object.keys(localStorage)) if (k.startsWith('cdl:s:')) localStorage.setItem(k, JSON.stringify({ st: { g: 5, h: 'x', l: -9, s: null, at: 'x', xs: 7, cur: {}, grid: 'abc' }, time: 'x', as: -5, m: 'y' })); });
    await page.goto(`./#${id}/fases`); await page.reload(); await page.click('.lv[data-t="0"][data-l="0"]'); await page.waitForSelector('#hint');
    expect(await page.locator('.board *').count(), id).toBeGreaterThan(0); // some boards are pure SVG, with no text
    expect(await page.locator('#timer, .timer').first().textContent(), id).toMatch(/^\d+:\d\d$/);
  }
  expect(errors).toEqual([]);
});

test('editing the hint balance by hand does not create hints out of nothing', async ({ page }) => {
  await page.goto('./#inicio');
  // hints spent edited to negative costs: they still count as spent
  await page.evaluate(() => { localStorage.clear(); localStorage.setItem('cdl:p', JSON.stringify({ sudoku: { lv: {}, ls: {}, dy: {}, tu: 1, fh: { a: -1000, b: -1000 } } })); });
  await page.goto('./#sudoku'); await page.reload(); await page.click('[data-j="0"]'); await page.waitForSelector('#hint');
  const start = await page.evaluate(() => CDL.RULES.hints.start);
  await expect(page.locator('#hint')).toHaveText(`Dica · 💡${start - 2}`);
});

test('forged challenge links: refused or harmless', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('./#inicio');
  await page.evaluate(() => { localStorage.clear(); localStorage.setItem('cdl:p', JSON.stringify({ sudoku: { lv: {}, ls: {}, dy: {}, tu: 1 } })); });
  // tomorrow's daily challenge, found by its seed: refused, so nobody can practise it in advance
  const future = await page.evaluate(() => { const d = new Date(); d.setDate(d.getDate() + 1); return CDL.U.hashStr(`sudoku:dia:${CDL.dayKey(d)}`); });
  await page.goto(`./#vs/sudoku/0/${future}/60/3`); await page.reload();
  await expect(page.locator('.modal')).toContainText('Link inválido');
  await page.click('.modal .btn'); await expect(page.locator('.board')).toHaveCount(0);
  // a valid link claims a result: it is shown as the friend's, never credited to the player
  await page.goto('./#vs/sudoku/0/12345/1/3'); await page.reload();
  await expect(page.locator('.modal')).toContainText('Desafio de um amigo');
  await page.click('.modal .btn:has-text("Agora não")');
  expect(await page.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('cdl:p')).sudoku.lv))).toEqual([]);
  // stars and tiers out of range never open a game
  for (const h of ['#vs/sudoku/0/12345/1/4', '#vs/sudoku/0/12345/1/0', '#vs/sudoku/7/12345/1/3', '#vs/nojogo/0/12345/1/3']) {
    await page.goto('./' + h); await page.reload(); await page.waitForTimeout(150);
    await expect(page.locator('.board')).toHaveCount(0);
  }
  expect(errors).toEqual([]);
});

test('a forged "Continuar" cannot skip past the locks', async ({ page }) => {
  const errors = watchErrors(page);
  const base = { sudoku: { lv: { 'j-0': { s: 3, t: 50, d: 0 } }, ls: {}, dy: {}, tu: 1 } };
  for (const last of [{ g: 'sudoku', mode: 'journey', t: 0, l: 50, label: 'Fase 51' }, { g: 'sudoku', mode: 'track', t: 4, l: 0, label: 'Mestre 1' },
    { g: 'sudoku', mode: 'track', t: 0, l: 7, label: 'Iniciante 8' }, { g: 'sudoku', mode: 'admin', t: 0, l: 0, label: 'x' }, { g: 'sudoku', mode: 'journey', l: -1, label: 'x' },
    { g: 'sudoku', mode: 'journey', l: 1.5, label: 'x' }, { g: 'sudoku', mode: 'free', t: 99, label: 'x' }]) {
    await page.goto('./#inicio');
    await page.evaluate(([p, last]) => { localStorage.clear(); localStorage.setItem('cdl:p', JSON.stringify(p)); localStorage.setItem('cdl:last', JSON.stringify(last)); }, [base, last]);
    await page.reload(); await page.click('#cont');
    await page.waitForTimeout(250);
    await expect(page.locator('.board'), JSON.stringify(last)).toHaveCount(0);
    await expect(page.locator('.lv').first()).toBeVisible(); // the game's page, where the open levels are
  }
  // the next journey phase (the first not played) is a fair continue
  await page.goto('./#inicio');
  await page.evaluate(([p]) => { localStorage.clear(); localStorage.setItem('cdl:p', JSON.stringify(p)); localStorage.setItem('cdl:last', JSON.stringify({ g: 'sudoku', mode: 'journey', t: 0, l: 1, label: 'Fase 2' })); }, [base]);
  await page.reload(); await page.click('#cont'); await page.waitForSelector('#hint');
  expect(errors).toEqual([]);
});
