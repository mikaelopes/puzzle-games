// Shared by the browser suites.

export const GAMES = ['sudoku', 'shikaku', 'detetive', 'cruzadas', 'caminho', 'setas', 'rainhas', 'sollua', 'nonograma', 'minado', 'conexoes', 'criptograma', 'quentefrio', 'oculta'];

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
    const P = { [id]: { lv: {}, ls: {}, dy: {} } };
    for (let t = 0; t < 4; t++) for (let l = 0; l < 5; l++) P[id].lv[`${t}-${l}`] = { s: 3, t: 60 };
    localStorage.setItem('cdl:p', JSON.stringify(P));
  }, id);
}
