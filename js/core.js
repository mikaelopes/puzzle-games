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
  const popcnt = m => { let c = 0; while (m) { m &= m - 1; c++; } return c; }; // set bits of a candidate mask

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
    U: { esc, rng, hashStr, int, pick, shuffle, weighted, range, popcnt },
    // Marks of broken rules (cells or lines in red) that wait for the board to settle: a new mark shows only after
    // RULES.mistakes.settle seconds without a move, so tapping through a symbol on the way to another never flashes
    // red, while a mark the player fixed clears at once. marks(bad) returns the set to draw now; redraw() is called
    // when the waiting marks are due. Used by Sol e Lua, Rainhas and Barracas.
    // Mistakes in games played word by word (crosswords, cryptogram, kakuro runs). Typing a word, a player often
    // puts a letter in the wrong box or in the wrong order and fixes it a moment later; that is not a mistake. A
    // wrong letter counts only once a word holding it is complete and either has stayed as it is for
    // RULES.mistakes.word seconds or the player has completed another word since. Letters in a word still being
    // filled never count. `groups` lists each word's keys; count(val, good) is the game's wrong(): val(k) is what
    // is in k ('' or 0 when empty), good(k) whether it matches the solution. onDue runs when a wait ends, so the app
    // counts again (games pass ctx.recount). Words complete when the game opens count as already settled.
    wordMistakes(groups, onDue) {
      let seen = null, seq = 0, t = 0;
      return {
        count(val, good) {
          const now = Date.now(), wait = CDL.RULES.mistakes.word * 1000, first = !seen;
          if (first) seen = new Map();
          let fresh = false;
          groups.forEach((g, j) => {
            if (!g.every(k => val(k))) return void seen.delete(j);
            const sig = g.map(k => val(k)).join('|'), o = seen.get(j);
            if (!o || o.sig !== sig) { if (!fresh) { fresh = true; seq++; } seen.set(j, { sig, at: first ? -Infinity : now, n: first ? 0 : seq }); }
          });
          const due = new Set(); let next = Infinity;
          for (const [j, o] of seen) {
            if (now - o.at >= wait || o.n < seq) groups[j].forEach(k => { if (!good(k)) due.add(k); });
            else next = Math.min(next, o.at + wait - now);
          }
          clearTimeout(t); if (next < Infinity) t = setTimeout(onDue, next + 20);
          return due.size;
        },
        // after restart: forget what was settled (the next count sees an empty board)
        reset() { clearTimeout(t); seen = new Map(); },
        stop() { clearTimeout(t); }
      };
    },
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
