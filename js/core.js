// Utilitários compartilhados e registro de jogos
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

  // Tudo o que o app guarda passa por aqui. Cada mudança anota a hora (cdl:~t) para a sincronização com a conta saber
  // qual versão é a mais nova; a chave "~" (e o que começa com "~") é só do aparelho e não sobe para a nuvem.
  const stamp = k => { if (k[0] === '~') return; try { const t = JSON.parse(localStorage.getItem('cdl:~t') || '{}'); t[k] = Date.now(); localStorage.setItem('cdl:~t', JSON.stringify(t)); } catch (e) { } };
  const listeners = [];
  const Store = {
    get(k, d) { try { const v = localStorage.getItem('cdl:' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('cdl:' + k, JSON.stringify(v)); stamp(k); listeners.forEach(f => f(k)); } catch (e) { } },
    del(k) { try { const had = localStorage.getItem('cdl:' + k) != null; localStorage.removeItem('cdl:' + k); if (had) { stamp(k); listeners.forEach(f => f(k)); } } catch (e) { } },
    onChange(f) { listeners.push(f); }
  };

  const games = {}, order = [];
  window.CDL = {
    games, order, Store,
    register(g) { games[g.id] = g; order.push(g.id); },
    U: { esc, rng, hashStr, int, pick, shuffle, weighted, range }
  };
})();
