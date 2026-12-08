// Loads the site's scripts (everything index.html includes except the UI, plus the data files games `need`) into a Node VM, with an in-memory localStorage.
import fs from 'node:fs';
import vm from 'node:vm';

const root = new URL('../../', import.meta.url).pathname;

export function loadCDL() {
  const mem = {};
  const ctx = {
    console, performance, setTimeout, clearTimeout,
    localStorage: {
      get length() { return Object.keys(mem).length; }, key: i => Object.keys(mem)[i],
      getItem: k => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = String(v); }, removeItem: k => { delete mem[k]; }
    }
  };
  ctx.window = ctx; vm.createContext(ctx);
  const html = fs.readFileSync(root + 'index.html', 'utf8');
  for (const [, src] of html.matchAll(/<script src="(js\/[^"]+)"><\/script>/g)) {
    if (src === 'js/app.js') continue; // UI: needs a DOM
    vm.runInContext(fs.readFileSync(root + src, 'utf8'), ctx, { filename: src });
  }
  // data files games load on demand (the app fetches them before the first puzzle)
  for (const g of Object.values(ctx.CDL.games)) for (const src of g.need || []) vm.runInContext(fs.readFileSync(root + src, 'utf8'), ctx, { filename: src });
  return ctx.CDL;
}

// JSON with sorted object keys, so two equal structures always serialise the same way
export const canon = v => JSON.stringify(v, (k, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))) : x));
