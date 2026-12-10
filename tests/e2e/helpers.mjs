// Shared by the browser suites.

export const GAMES = ['sudoku', 'shikaku', 'detetive', 'cruzadas', 'caminho', 'setas', 'rainhas', 'sollua', 'nonograma', 'minado', 'kakuro', 'pontes', 'naval', 'barracas', 'contas', 'luzes', 'conexoes', 'criptograma', 'quentefrio', 'oculta', 'letras'];

// collect uncaught errors and console errors for the whole test
export function watchErrors(page) {
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  return errors;
}
// unlock the first tiers so the bot can open any level
export async function unlock(page, id) {
  await page.goto('./');
  await page.evaluate(id => {
    localStorage.clear();
    const P = { [id]: { lv: {}, ls: {}, dy: {}, tu: 1 } };
    for (let t = 0; t < 4; t++) for (let l = 0; l < 5; l++) P[id].lv[`${t}-${l}`] = { s: 3, t: 60 };
    localStorage.setItem('cdl:p', JSON.stringify(P));
  }, id);
}
// play the open puzzle to the end the way a player leaning on hints would: press "Dica", accept the suggestion
export async function solveWithHints(page, id) {
  // the bot leans on hints, which cost 💡 in the challenge modes: give it plenty (kept in a "bot" record, not a game;
  // the id must look like a game id, or the progress check drops it)
  await page.evaluate(() => { const p = CDL.Store.get('p', {}); p.bot = { lv: {}, ls: {}, dy: {}, ...(p.bot || {}), xp: { ...((p.bot || {}).xp || {}), bot: 1e6 } }; CDL.Store.set('p', p); if (CDL.refresh) CDL.refresh(); });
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
}
// mark games' first-time tutorial as done, keeping whatever progress is already saved
export async function seedTut(page, ids) {
  await page.evaluate(ids => {
    const P = JSON.parse(localStorage.getItem('cdl:p') || '{}');
    for (const id of ids) P[id] = { lv: {}, ls: {}, dy: {}, ...P[id], tu: 1 };
    localStorage.setItem('cdl:p', JSON.stringify(P));
  }, ids);
}
// do the exercise on the open lesson or tutorial page (CDL.drill) the way a player who knows the answer would
export async function solveDrill(page) {
  await page.waitForSelector('.drill');
  await page.evaluate(() => {
    const d = document.querySelector('.drill'), x = d.spec, tap = i => d.querySelector(`[data-i="${i}"]`).click();
    if (x.pick) x.pick.forEach(tap); else if (x.walk) x.walk.sol.slice(1).forEach(tap); else d.querySelector(`[data-o="${x.ans}"]`).click();
  });
}
