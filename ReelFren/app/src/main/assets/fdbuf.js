// FreeDrama: filmul merge fara opriri (fara rotita de incarcare).
// Playerul site-ului isi aduce episodul pe bucati (HLS), cu doar cateva secunde inainte, asa ca la o scadere scurta
// a vitezei internetului se opreste si arata rotita. Aici aducem din timp bucatile urmatoare (cca 90 s inainte),
// iar cand playerul le cere le primeste pe loc din memorie. Nu schimbam nimic altceva: aceleasi adrese, acelasi player.
(function () {
  if (window.__fdBuf || window.__dfCrawl || !/(^|\.)freedrama\.ai$/.test(location.hostname)) return;
  window.__fdBuf = 1;
  var of = window.fetch;
  if (!of) return;
  var AHEAD = 90, PAR = 3, MAX_BYTES = 60 * 1024 * 1024, KEEP_MS = 6 * 60 * 1000;
  var lists = {};          // adresa listei (.m3u8) -> [{ u, d }] bucatile, in ordine
  var where = {};          // adresa bucatii -> { l: lista, i: pozitia }
  var cache = {};          // adresa bucatii -> { p: promisiune, at, size, done }
  var bytes = 0, inflight = 0, cur = null; // cur: { l, i } ultima bucata ceruta de player

  function abs(u, base) { try { return new URL(u, base || location.href).href; } catch (e) { return String(u); } }
  function urlOf(input) { return abs(typeof input === 'string' ? input : input && input.url); }

  function parse(txt, base) {
    if (!txt || txt.indexOf('#EXTINF') < 0) return null;
    var out = [], d = 0, ls = txt.split(/\r?\n/);
    for (var i = 0; i < ls.length; i++) {
      var l = ls[i].trim();
      if (!l) continue;
      if (l.indexOf('#EXTINF:') === 0) d = parseFloat(l.slice(8)) || 4;
      else if (l.charAt(0) !== '#') { out.push({ u: abs(l, base), d: d || 4 }); d = 0; }
    }
    return out.length ? out : null;
  }

  function evict() {
    var now = Date.now(), ks = Object.keys(cache);
    ks.sort(function (a, b) { return cache[a].at - cache[b].at; });
    for (var i = 0; i < ks.length; i++) {
      var e = cache[ks[i]];
      if (!e.done) continue;
      if (bytes > MAX_BYTES || now - e.at > KEEP_MS) { bytes -= e.size; delete cache[ks[i]]; }
    }
  }

  function get(u) {
    var e = { at: Date.now(), size: 0, done: false };
    inflight++;
    e.p = of(u).then(function (r) {
      if (!r.ok) throw new Error('http ' + r.status);
      var ct = r.headers.get('content-type') || 'video/mp2t';
      return r.arrayBuffer().then(function (b) { return { b: b, ct: ct }; });
    });
    e.p.then(function (x) { e.size = x.b.byteLength; bytes += e.size; e.done = true; },
      function () { delete cache[u]; }) // nereusit: playerul o cere singur de la site, ca de obicei
      .then(function () { inflight--; evict(); pump(); });
    cache[u] = e;
    return e;
  }

  // bucatile urmatoare celei pe care o reda playerul, pana la ~90 s inainte (cate 3 deodata)
  function metered() { var c = navigator.connection; return window.__rfMetered === true || !!(c && (c.type === 'cellular' || c.saveData)); }
  function pump() {
    if (!cur || metered()) return; // pe date mobile: playerul site-ului isi ia singur bucatile, ca pe site
    var segs = lists[cur.l];
    if (!segs) return;
    var t = 0;
    for (var i = cur.i + 1; i < segs.length && t < AHEAD && inflight < PAR; i++) {
      t += segs[i].d;
      if (!cache[segs[i].u]) get(segs[i].u);
    }
  }

  function serve(u, e) {
    return e.p.then(function (x) {
      delete cache[u]; bytes -= e.size; // folosita: nu o mai tinem
      var r = new Response(x.b.slice(0), { status: 200, headers: { 'content-type': x.ct } });
      try { Object.defineProperty(r, 'url', { value: u }); } catch (err) { }
      return r;
    });
  }

  window.fetch = function (input, init) {
    var u;
    try { u = urlOf(input); } catch (e) { return of.apply(this, arguments); }
    var self = this, args = arguments;
    // lista episodului: o citim (o copie) ca sa stim care sunt bucatile urmatoare
    if (/\.m3u8(\?|$)/i.test(u)) {
      return of.apply(self, args).then(function (r) {
        try {
          r.clone().text().then(function (txt) {
            var segs = parse(txt, u);
            if (!segs) return;
            lists[u] = segs;
            for (var i = 0; i < segs.length; i++) where[segs[i].u] = { l: u, i: i };
          }, function () { });
        } catch (e) { }
        return r;
      });
    }
    var w = where[u];
    if (!w || (init && init.method && init.method !== 'GET') || (init && init.headers && hasRange(init.headers))) return of.apply(self, args);
    cur = w;
    var e = cache[u];
    var res = e ? serve(u, e).catch(function () { return of.apply(self, args); }) : of.apply(self, args);
    setTimeout(pump, 0);
    return res;
  };

  function hasRange(h) {
    try {
      if (typeof h.get === 'function') return !!h.get('range');
      for (var k in h) if (/^range$/i.test(k)) return true;
    } catch (e) { }
    return false;
  }
})();
