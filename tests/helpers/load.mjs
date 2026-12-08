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
  // each game's own scripts (listed in the catalogue, loaded when the game opens) and the data files it `need`s
  const done = new Set();
  const run = src => { if (done.has(src)) return; done.add(src); vm.runInContext(fs.readFileSync(root + src, 'utf8'), ctx, { filename: src }); };
  for (const id of ctx.CDL.order) for (const src of ctx.CDL.games[id].src || []) run(src);
  for (const g of Object.values(ctx.CDL.games)) for (const src of g.need || []) run(src);
  // the VM's globals (its in-memory localStorage, for instance), for tests that need to reach them
  Object.defineProperty(ctx.CDL, '_env', { value: ctx });
  return ctx.CDL;
}

// JSON with sorted object keys, so two equal structures always serialise the same way
export const canon = v => JSON.stringify(v, (k, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))) : x));
