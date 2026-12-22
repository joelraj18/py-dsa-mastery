/* =========================================================================
   Saved values that several open tabs can change.

   Every tab keeps its own copy in memory. Before a tab saves, it takes over
   what other tabs wrote since, entry by entry: only the entries that *this*
   tab changed win. So a problem ticked in one tab never wipes a note that
   was written in another one.
   ========================================================================= */
(function () {
  "use strict";
  const plain = (v) => !!v && typeof v === "object" && !Array.isArray(v);
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const copy = (v) => JSON.parse(JSON.stringify(v));

  // live: this tab's values. base: what was stored when we last looked. theirs: what is stored now
  function merge(live, base, theirs) {
    new Set([...Object.keys(live), ...Object.keys(theirs)]).forEach((k) => {
      const b = plain(base) ? base[k] : undefined;
      if (plain(live[k]) && plain(theirs[k])) merge(live[k], b, theirs[k]);
      else if (same(live[k], b)) { if (k in theirs) live[k] = theirs[k]; else delete live[k]; }
    });
  }

  /* live     the object the page works with. It is filled now and stays the same object
     clean    makes a valid object of whatever was stored (called with a plain object)
     changed  called after another tab changed something */
  function shared(key, live, clean, changed) {
    const read = () => { try { return localStorage.getItem(key); } catch (e) { return null; } };
    const parse = (text) => { let v = null; try { v = JSON.parse(text); } catch (e) { /* broken: start again */ } return clean(plain(v) ? v : {}); };
    let raw = read(), base = parse(raw);
    Object.assign(live, copy(base));
    function take() {
      const now = read();
      if (now === raw) return false;
      const theirs = parse(now), was = JSON.stringify(live);
      merge(live, base, copy(theirs));
      raw = now; base = theirs;
      return JSON.stringify(live) !== was;
    }
    const news = () => { if (take() && changed) changed(); };
    window.addEventListener("storage", (e) => { if (e.key === key || e.key === null) news(); });
    document.addEventListener("visibilitychange", () => { if (!document.hidden) news(); });
    return {
      take: news,
      // false: the browser doesn't let us save (private window, full)
      save() {
        const more = take();
        const text = JSON.stringify(live);
        let ok = true;
        try { localStorage.setItem(key, text); raw = text; base = JSON.parse(text); } catch (e) { ok = false; }
        if (more && changed) changed();
        return ok;
      },
    };
  }

  window.PYDSA_STORE = { shared, merge, plain };
})();
