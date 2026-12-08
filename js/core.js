// Shared utilities and the game registry
(() => {
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function rng(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function hashStr(s) {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  const int = (r, n) => Math.floor(r() * n);
  const pick = (r, a) => a[int(r, a.length)];
  function shuffle(r, a) {
    for (let i = a.length - 1; i > 0; i--) { const j = int(r, i + 1); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  function weighted(r, items, w) {
    let tot = 0; for (const it of items) tot += w(it);
    let x = r() * tot;
    for (const it of items) { x -= w(it); if (x <= 0) return it; }
    return items[items.length - 1];
  }
  const range = n => Array.from({ length: n }, (_, i) => i);

  // Everything the app stores goes through here. Each change records its time (cdl:~t) so account sync knows
  // which version is newest; keys starting with "~" are device-only and never go to the cloud.
  const stamp = k => { if (k[0] === '~') return; try { const t = JSON.parse(localStorage.getItem('cdl:~t') || '{}'); t[k] = Date.now(); localStorage.setItem('cdl:~t', JSON.stringify(t)); } catch (e) { } };
  const listeners = [];
  const Store = {
    get(k, d) { try { const v = localStorage.getItem('cdl:' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('cdl:' + k, JSON.stringify(v)); stamp(k); listeners.forEach(f => f(k)); } catch (e) { } },
    del(k) { try { const had = localStorage.getItem('cdl:' + k) != null; localStorage.removeItem('cdl:' + k); if (had) { stamp(k); listeners.forEach(f => f(k)); } } catch (e) { } },
    onChange(f) { listeners.push(f); }
  };

  // no prototype: an address such as #constructor or #__proto__ must not look like a game
  const games = Object.create(null), order = [];
  window.CDL = {
    games, order, Store,
    // the catalogue (js/catalog.js) lists every game up front, with just what the home screen shows; a game's own script
    // fills in the rest when it loads
    catalog(list) { for (const m of list) { games[m.id] = m; order.push(m.id); } },
    register(g) { if (!games[g.id]) order.push(g.id); games[g.id] = Object.assign(games[g.id] || {}, g, { nLessons: g.lessons.length }); },
    U: { esc, rng, hashStr, int, pick, shuffle, weighted, range },
    // Marks of broken rules (cells or lines in red) that wait for the board to settle: a new mark shows only after
    // RULES.mistakes.settle seconds without a move, so tapping through a symbol on the way to another never flashes
    // red, while a mark the player fixed clears at once. marks(bad) returns the set to draw now; redraw() is called
    // when the waiting marks are due. Used by Sol e Lua, Rainhas and Barracas.
    settled(redraw) {
      let shown = new Set(), t = 0;
      return {
        marks(bad, now = false) {
          clearTimeout(t); bad = new Set(bad);
          if (now) return (shown = bad);
          shown = new Set([...shown].filter(k => bad.has(k)));
          if ([...bad].some(k => !shown.has(k))) t = setTimeout(() => { shown = bad; redraw(); }, CDL.RULES.mistakes.settle * 1000);
          return shown;
        },
        stop() { clearTimeout(t); }
      };
    }
  };
})();
