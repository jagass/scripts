// FreeDrama: completari peste site-ul freedrama.ai (doar in aplicatia FreeDrama).
//  1) Inapoi te duce exact de unde ai plecat: pozitia din lista (lista lor se deruleaza intr-un panou, nu in pagina,
//     asa ca la intoarcere pornea de sus) e tinuta minte si pusa la loc, incarcand din nou filmele pana acolo.
//  2) Numarul de filme la fiecare sectiune: Populare / Noi, fiecare categorie, fiecare aplicatie, 18+ / AI / Gratis...
//     (cerut de la site cu aceeasi cerere pe care o foloseste si el, cu "total").
(function () {
  if (window.__fdTools || window.top !== window) return;
  if (!/(^|\.)freedrama\.ai$/i.test(location.hostname)) return;
  window.__fdTools = true;

  // ------------------------------------------------------------------ 1. pozitia in liste
  var KEY = 'fd:pos';
  function store() { try { return JSON.parse(sessionStorage.getItem(KEY) || '{}') || {}; } catch (e) { return {}; } }
  function save(m) { try { sessionStorage.setItem(KEY, JSON.stringify(m)); } catch (e) { } }
  function here() { return location.pathname + location.search; }
  function isEpisode(p) { return /\/show\/[^/]+\/\d+\/?$/.test(p) || /\/show\/[^/]+\/?$/.test(p); }
  // panoul care se deruleaza: cel mai inalt element derulabil (sau pagina)
  function scroller() {
    var best = null, bh = 0;
    var els = document.querySelectorAll('div,main,section');
    for (var i = 0; i < els.length && i < 3000; i++) {
      var e = els[i];
      if (e.scrollHeight <= e.clientHeight + 40 || e.clientHeight < innerHeight * 0.5) continue;
      var oy = getComputedStyle(e).overflowY;
      if (oy !== 'auto' && oy !== 'scroll') continue;
      if (e.scrollHeight > bh) { bh = e.scrollHeight; best = e; }
    }
    return best || document.scrollingElement || document.documentElement;
  }
  var lastPath = here(), saveT = null;
  function remember() {
    var p = here();
    if (isEpisode(p)) return;
    var s = scroller(), m = store();
    m[p] = Math.round(s.scrollTop || 0);
    save(m);
  }
  document.addEventListener('scroll', function () { clearTimeout(saveT); saveT = setTimeout(remember, 150); }, true);

  var restoring = 0;
  function restore(p) {
    var want = store()[p];
    if (!want || want < 50) return;
    var tok = ++restoring, start = Date.now();
    (function step() {
      if (tok !== restoring || here() !== p) return;
      var s = scroller();
      if (s.scrollHeight >= want + s.clientHeight - 5 || Date.now() - start > 9000) {
        s.scrollTop = want;
        if (Math.abs(s.scrollTop - want) < 30 || Date.now() - start > 9000) return;
      } else {
        // lista nu e inca incarcata pana acolo: mergem la capat, ca site-ul sa incarce urmatoarele filme
        s.scrollTop = s.scrollHeight;
      }
      setTimeout(step, 250);
    })();
  }
  // schimbarile de pagina ale site-ului (fara reincarcare)
  var back = false;
  window.addEventListener('popstate', function () { back = true; }, true);
  // ---- episodul urmator porneste de la 0 ----
  // Site-ul reia fiecare episod de la minutul salvat in cont; trecand la urmatorul (in jos / automat) vrei inceputul.
  var zeroUntil = 0;
  function epNum(p) { var m = String(p).match(/\/show\/([^/]+)\/(\d+)\/?$/); return m ? { s: m[1], n: +m[2] } : null; }
  function checkNextEp(from, to) {
    var a = epNum(from), b = epNum(to);
    if (a && b && a.s === b.s && b.n === a.n + 1) zeroUntil = Date.now() + 6000;
  }
  function toZero(e) {
    var v = e.target;
    if (!v || v.tagName !== 'VIDEO' || Date.now() > zeroUntil) return;
    if (v.currentTime > 2 && v.currentTime < 120) { try { v.currentTime = 0; } catch (x) { } }
    zeroUntil = 0;
  }
  document.addEventListener('playing', toZero, true);
  document.addEventListener('loadedmetadata', function (e) { if (Date.now() <= zeroUntil && e.target && e.target.currentTime > 2 && e.target.currentTime < 120) { try { e.target.currentTime = 0; } catch (x) { } } }, true);
  function onRoute() {
    var p = here();
    if (p === lastPath) return;
    checkNextEp(lastPath, p);
    lastPath = p;
    if (back) { back = false; setTimeout(function () { restore(p); }, 150); }
    setTimeout(counts, 600);
  }
  ['pushState', 'replaceState'].forEach(function (n) {
    var orig = history[n];
    history[n] = function () {
      if (n === 'pushState') remember(); // pleci de pe pagina: tinem minte unde erai
      var r = orig.apply(this, arguments);
      setTimeout(onRoute, 0);
      return r;
    };
  });
  window.addEventListener('popstate', function () { setTimeout(onRoute, 0); });
  // si la reincarcarea paginii (ex. intoarcere dupa ce aplicatia a fost inchisa)
  window.addEventListener('pagehide', remember);
  window.addEventListener('load', function () { setTimeout(function () { restore(here()); }, 800); });

  // ------------------------------------------------------------------ 2. numarul de filme
  var CACHE = 'fd:counts', TTL = 15 * 60 * 1000;
  function cacheGet() { try { var c = JSON.parse(sessionStorage.getItem(CACHE) || 'null'); return c && Date.now() - c.at < TTL ? c : null; } catch (e) { return null; } }
  function cacheSet(m) { try { sessionStorage.setItem(CACHE, JSON.stringify({ at: Date.now(), m: m })); } catch (e) { } }
  var counts_ = (cacheGet() || {}).m || {}, pending = {};

  function batch(queries) {
    if (!queries.length) return Promise.resolve({});
    return fetch('/api/catalogue/batch', {
      method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ queries: queries })
    }).then(function (r) { return r.ok ? r.json() : {}; }).then(function (d) { return (d && d.pages) || {}; }, function () { return {}; });
  }
  function q(key, extra) {
    var o = { key: key, sort: 'popular', limit: 1, total: true };
    for (var k in extra) o[k] = extra[k];
    return o;
  }
  // cheile: all, cat:<slug>, app:<furnizor>, sp:<special>
  function queryFor(key) {
    if (key === 'all') return [q('all', {})];
    var p = key.split(':'), v = p.slice(1).join(':');
    if (p[0] === 'cat') return [q(key, { categories: [v] })];
    if (p[0] === 'app') return [q(key, { providers: [v] })];
    if (p[0] === 'sp') {
      // sectiunile speciale: 18+ (in adresa "18-plus", pe site "porn"), ai, free, for-men, for-women, asian
      var alt = v === '18-plus' ? 'porn' : v === 'porn' ? '18-plus' : null;
      var l = [q(key, { marks: [v] })];
      if (alt) l.push(q(key + '#alt', { marks: [alt] }));
      return l;
    }
    return [];
  }
  function want(keys) {
    var need = keys.filter(function (k) { return counts_[k] === undefined && !pending[k]; });
    if (!need.length) return Promise.resolve();
    var qs = [];
    need.forEach(function (k) { pending[k] = 1; qs = qs.concat(queryFor(k)); });
    var chunks = [];
    for (var i = 0; i < qs.length; i += 25) chunks.push(qs.slice(i, i + 25));
    return Promise.all(chunks.map(batch)).then(function (res) {
      var pages = {};
      res.forEach(function (r) { for (var k in r) pages[k] = r[k]; });
      need.forEach(function (k) {
        delete pending[k];
        var a = pages[k] && pages[k].total, b = pages[k + '#alt'] && pages[k + '#alt'].total;
        var n = Math.max(+a || 0, +b || 0);
        if (pages[k] || pages[k + '#alt']) counts_[k] = n;
      });
      cacheSet(counts_);
    });
  }
  function keyOfPath(path) {
    var m = path.match(/^\/(?:[a-z]{2}(?:-[a-z]{2})?\/)?categories\/(app|special)\/([^/?#]+)/i);
    if (m) return (m[1] === 'app' ? 'app:' : 'sp:') + decodeURIComponent(m[2]).toLowerCase();
    m = path.match(/^\/(?:[a-z]{2}(?:-[a-z]{2})?\/)?categories\/([^/?#]+)\/?$/i);
    if (m) return 'cat:' + decodeURIComponent(m[1]).toLowerCase();
    if (/^\/(?:[a-z]{2}(?:-[a-z]{2})?)?\/?$/.test(path) || /^\/(?:[a-z]{2}(?:-[a-z]{2})?\/)?(new|discover)\/?$/.test(path)) return 'all';
    return null;
  }
  function fmt(n) { return Number(n).toLocaleString('ro-RO'); }
  function badge(el, n) {
    var b = el.classList.contains('fd-n') ? el : el.querySelector('.fd-n');
    if (!b) {
      b = document.createElement('span');
      b.className = 'fd-n';
      b.style.cssText = 'display:inline-block;margin-left:6px;padding:1px 7px;border-radius:9px;font-size:.78em;font-weight:600;background:rgba(124,77,255,.28);color:#d9ccff;vertical-align:middle;white-space:nowrap';
      // in elementul cu textul (nu peste poza)
      var t = el;
      var cands = el.querySelectorAll('span,div,p,h2,h3,h4');
      for (var i = cands.length - 1; i >= 0; i--) if (cands[i].children.length === 0 && (cands[i].textContent || '').trim().length > 1) { t = cands[i]; break; }
      t.appendChild(b);
    }
    var txt = fmt(n);
    if (b.textContent !== txt) b.textContent = txt;
  }
  // bara cu numarul de filme al paginii curente
  function pageBar(n) {
    var b = document.getElementById('fd-count');
    if (!b) {
      b = document.createElement('div');
      b.id = 'fd-count';
      b.style.cssText = 'position:fixed;right:10px;bottom:76px;z-index:2147483000;background:rgba(20,14,40,.9);color:#fff;border:1px solid rgba(160,130,255,.5);' +
        'border-radius:16px;padding:6px 12px;font:600 13px system-ui,sans-serif;pointer-events:none;box-shadow:0 2px 10px rgba(0,0,0,.5)';
      document.body.appendChild(b);
    }
    b.style.display = n === null ? 'none' : '';
    if (n !== null) b.textContent = '🎬 ' + fmt(n) + ' filme';
  }
  // in lista "Aplicatii" (filtrul): numele aplicatiei -> furnizorul (ex. "Alright! TV" -> "alrighttv")
  function provOfName(t) { return String(t || '').toLowerCase().replace(/[^a-z0-9]/g, ''); }

  var countsT = null;
  function counts() {
    clearTimeout(countsT);
    countsT = setTimeout(doCounts, 700);
  }
  function doCounts() {
    if (!document.body) return;
    var links = document.querySelectorAll('a[href]'), map = [], keys = {};
    for (var i = 0; i < links.length && i < 800; i++) {
      var a = links[i], k = keyOfPath(a.getAttribute('href') || '');
      if (!k || a.closest('#fd-count')) continue;
      // nu pe posterele filmelor: doar linkurile spre sectiuni (taburi, categorii, aplicatii, 18+)
      map.push([a, k]); keys[k] = 1;
    }
    // filtrul "Aplicatii": casute cu numele aplicatiei
    var labels = document.querySelectorAll('label, [role=checkbox], li');
    var appRows = [];
    for (var j = 0; j < labels.length && j < 400; j++) {
      var L = labels[j];
      if (!L.querySelector('input[type=checkbox],[role=checkbox]') && L.getAttribute('role') !== 'checkbox') continue;
      var name = (L.innerText || '').trim().split('\n')[0];
      if (!name || name.length > 30) continue;
      var pk = 'app:' + provOfName(name);
      appRows.push([L, pk]); keys[pk] = 1;
    }
    var cur = keyOfPath(location.pathname);
    if (cur) keys[cur] = 1;
    want(Object.keys(keys)).then(function () {
      map.forEach(function (x) { if (counts_[x[1]] !== undefined) badge(x[0], counts_[x[1]]); });
      appRows.forEach(function (x) { if (counts_[x[1]]) badge(x[0], counts_[x[1]]); });
      pageBar(cur && counts_[cur] !== undefined && !isEpisode(location.pathname) ? counts_[cur] : null);
    });
  }
  // ------------------------------------------------------------------ 3. numarul de episoade pe fiecare film
  // Din datele pe care site-ul le primeste oricum (episodeCount): fara cereri in plus.
  var EPK = 'fd:eps', eps = {};
  try { eps = JSON.parse(sessionStorage.getItem(EPK) || '{}') || {}; } catch (e) { eps = {}; }
  var epsDirty = false;
  // limba filmului: originala (ex. "en-US") + limbile dublate
  var LGK = 'fd:lang', langs = {};
  try { langs = JSON.parse(sessionStorage.getItem(LGK) || '{}') || {}; } catch (e) { langs = {}; }
  function setLang(id, orig, dub) {
    if (!id) return;
    var l = [];
    if (orig) l.push(String(orig).slice(0, 2).toLowerCase());
    (dub || []).forEach(function (x) { var c = typeof x === 'string' ? x : x && (x.code || x.lang || x.language || x.id); if (c) l.push(String(c).slice(0, 2).toLowerCase()); });
    if (!l.length) return;
    var v = l.filter(function (x, i) { return l.indexOf(x) === i; }).join(',');
    if (langs[id] !== v) { langs[id] = v; epsDirty = true; }
  }
  function idOf(path) { var m = String(path || '').match(/\/show\/([^/?#]+)/); return m ? m[1] : ''; }
  function learn(o, depth) {
    if (!o || typeof o !== 'object' || depth > 7) return;
    if (Array.isArray(o)) { for (var i = 0; i < o.length && i < 500; i++) learn(o[i], depth + 1); return; }
    var n = o.episodeCount;
    if (typeof n === 'number' && n > 0) {
      var id = idOf(o.path) || (o.slug && o.id ? o.slug + '-' + String(o.id).slice(0, 8) : '');
      if (id && eps[id] !== n) { eps[id] = n; epsDirty = true; }
      setLang(id, o.originalLang, Array.isArray(o.languages) ? o.languages : (Array.isArray(o.audio) ? o.audio : null));
    }
    for (var k in o) if (o[k] && typeof o[k] === 'object') learn(o[k], depth + 1);
  }
  function learned() {
    if (!epsDirty) return;
    epsDirty = false;
    try { sessionStorage.setItem(EPK, JSON.stringify(eps)); sessionStorage.setItem(LGK, JSON.stringify(langs)); } catch (e) { }
    paintEps();
  }
  // raspunsurile site-ului (lista, cautarea, clasamentul, "pentru tine"...)
  var ofetch = window.fetch;
  if (ofetch) window.fetch = function (input, init) {
    var url = typeof input === 'string' ? input : (input && input.url) || '';
    var pr = ofetch.apply(this, arguments);
    if (/\/api\//.test(url) && !/\/api\/(episode|casino|pay|push|auth|link)/.test(url)) {
      pr.then(function (r) {
        var ct = r.headers && r.headers.get && r.headers.get('content-type') || '';
        if (!/json/.test(ct)) return;
        r.clone().json().then(function (d) { learn(d, 0); learned(); }, function () { });
      }, function () { });
    }
    return pr;
  };
  // filmele puse direct in pagina la prima incarcare
  function learnFromHtml() {
    var sc = document.querySelectorAll('script:not([src])');
    for (var i = 0; i < sc.length; i++) {
      var t = sc[i].textContent || '';
      if (t.indexOf('episodeCount') < 0) continue;
      // JSON ("path":"…") sau datele site-ului scrise ca obiect JS (path:"…", episodeCount:51)
      var re = /"?path"?\s*:\s*"(\/show\/[^"]+)"[^{}]*?"?episodeCount"?\s*:\s*(\d+)/g, m;
      while ((m = re.exec(t))) { var id = idOf(m[1]); if (id && eps[id] !== +m[2]) { eps[id] = +m[2]; epsDirty = true; } }
      // limba originala: in bucata de date a fiecarui film (pana la urmatorul film)
      var parts = t.split(/"?path"?\s*:\s*"(?=\/show\/)/);
      for (var j = 1; j < parts.length; j++) {
        var pid = idOf(parts[j].slice(0, parts[j].indexOf('"')));
        var ol = parts[j].match(/"?originalLang"?\s*:\s*"([a-zA-Z-]{2,10})"/);
        if (pid && ol) setLang(pid, ol[1], null);
      }
    }
    learned();
  }
  // ---------------------------------------------------------- 4. doar filme vorbite in engleza / romana
  var LK = 'fd:onlyEnRo';
  function onlyEnRo() { try { return localStorage.getItem(LK) === '1'; } catch (e) { return false; } }
  function okLang(id) {
    var l = langs[id];
    if (!l) return true; // nu stim inca: il lasam
    return /(^|,)(en|ro)(,|$)/.test(l);
  }
  function langButton() {
    if (!document.body) return;
    var b = document.getElementById('fd-lang');
    if (!b) {
      b = document.createElement('button');
      b.id = 'fd-lang';
      b.style.cssText = 'position:fixed;right:10px;bottom:116px;z-index:2147483000;border-radius:16px;padding:6px 12px;font:600 13px system-ui,sans-serif;' +
        'border:1px solid rgba(160,130,255,.6);color:#fff;cursor:pointer;box-shadow:0 2px 10px rgba(0,0,0,.5)';
      b.onclick = function (e) {
        e.preventDefault(); e.stopPropagation();
        try { localStorage.setItem(LK, onlyEnRo() ? '0' : '1'); } catch (x) { }
        langButton(); paintEps();
      };
      document.body.appendChild(b);
    }
    var on = onlyEnRo();
    b.textContent = on ? '🗣 Doar EN / RO ✓' : '🗣 Toate limbile';
    b.style.background = on ? 'rgba(124,77,255,.95)' : 'rgba(20,14,40,.9)';
    b.style.display = isEpisode(location.pathname) ? 'none' : ''; // nu peste player
  }
  // ---------------------------------------------------------- 5. sortare dupa numarul de episoade
  // Doar ordinea de pe ecran (CSS "order" in grila site-ului): pagina lor ramane neatinsa, iar filmele noi
  // incarcate la derulare intra si ele la locul lor.
  var SK = 'fd:sortEps';
  function sortMode() { try { return localStorage.getItem(SK) || ''; } catch (e) { return ''; } }
  function sortButton() {
    if (!document.body) return;
    var b = document.getElementById('fd-sort');
    if (!b) {
      b = document.createElement('button');
      b.id = 'fd-sort';
      b.style.cssText = 'position:fixed;right:10px;bottom:156px;z-index:2147483000;border-radius:16px;padding:6px 12px;font:600 13px system-ui,sans-serif;' +
        'border:1px solid rgba(160,130,255,.6);color:#fff;cursor:pointer;box-shadow:0 2px 10px rgba(0,0,0,.5)';
      b.onclick = function (e) {
        e.preventDefault(); e.stopPropagation();
        var m = sortMode(), next = m === '' ? 'desc' : m === 'desc' ? 'asc' : '';
        try { localStorage.setItem(SK, next); } catch (x) { }
        sortButton(); paintEps();
        var sc = scroller(); if (sc) sc.scrollTop = 0;
      };
      document.body.appendChild(b);
    }
    var m = sortMode();
    b.textContent = m === 'desc' ? '↓ Episoade: multe → puține' : m === 'asc' ? '↑ Episoade: puține → multe' : '↕ Sortează după episoade';
    b.style.background = m ? 'rgba(124,77,255,.95)' : 'rgba(20,14,40,.9)';
    b.style.display = isEpisode(location.pathname) ? 'none' : '';
  }
  function sortCard(li, n) {
    var m = sortMode();
    if (!li || !li.parentElement) return;
    var disp = li.parentElement.__fdDisp || (li.parentElement.__fdDisp = getComputedStyle(li.parentElement).display);
    if (!/grid|flex/.test(disp)) return;
    var o = !m ? '' : m === 'desc' ? String(-(n || 0)) : String(n || 99999); // fara numar: la final
    if (li.style.order !== o) li.style.order = o;
  }
  // titlul complet pe poster (site-ul il taie cu "…")
  function fullTitles() {
    if (document.getElementById('fd-css')) return;
    var st = document.createElement('style');
    st.id = 'fd-css';
    st.textContent = 'a[href*="/show/"] [class*="_title_"], article [class*="_title_"]{-webkit-line-clamp:unset!important;line-clamp:unset!important;' +
      'max-height:none!important;overflow:visible!important;text-overflow:clip!important;white-space:normal!important;display:block!important}';
    (document.head || document.documentElement).appendChild(st);
  }
  // ---------------------------------------------------------- 6. filme vazute: buton pe fiecare poster
  var VK = 'fd:seen';
  function seenMap() { try { return JSON.parse(localStorage.getItem(VK) || '{}') || {}; } catch (e) { return {}; } }
  var seen = seenMap();
  function saveSeen() { try { localStorage.setItem(VK, JSON.stringify(seen)); } catch (e) { } }
  function showSeen() { try { return localStorage.getItem('fd:showSeen') === '1'; } catch (e) { return false; } }
  function seenButton() {
    if (!document.body) return;
    var n = Object.keys(seen).length, b = document.getElementById('fd-seenall');
    if (!n && !b) return;
    if (!b) {
      b = document.createElement('button');
      b.id = 'fd-seenall';
      b.style.cssText = 'position:fixed;right:10px;bottom:196px;z-index:2147483000;border-radius:16px;padding:6px 12px;font:600 13px system-ui,sans-serif;' +
        'border:1px solid rgba(160,130,255,.6);color:#fff;cursor:pointer;box-shadow:0 2px 10px rgba(0,0,0,.5)';
      b.onclick = function (e) {
        e.preventDefault(); e.stopPropagation();
        try { localStorage.setItem('fd:showSeen', showSeen() ? '0' : '1'); } catch (x) { }
        seenButton(); paintEps();
      };
      document.body.appendChild(b);
    }
    var on = showSeen();
    b.textContent = on ? '👁 Văzute: se văd (' + n + ')' : '👁 Văzute: ascunse (' + n + ')';
    b.style.background = on ? 'rgba(124,77,255,.95)' : 'rgba(20,14,40,.9)';
    b.style.display = isEpisode(location.pathname) || !n ? 'none' : '';
  }
  function toggleSeen(id) {
    if (seen[id]) delete seen[id]; else seen[id] = Date.now();
    saveSeen(); seenButton(); paintEps();
  }
  // un singur ascultator: butoanele "Vazut" stau peste linkul filmului, deci oprim deschiderea filmului
  document.addEventListener('click', function (e) {
    var b = e.target && e.target.closest && e.target.closest('.fd-seen');
    if (!b) return;
    e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
    toggleSeen(b.getAttribute('data-id'));
  }, true);
  ['pointerdown', 'mousedown', 'touchstart'].forEach(function (t) {
    document.addEventListener(t, function (e) { if (e.target && e.target.closest && e.target.closest('.fd-seen')) e.stopPropagation(); }, true);
  });

  function paintEps() {
    langButton();
    sortButton();
    seenButton();
    var as = document.querySelectorAll('a[href*="/show/"]'), only = onlyEnRo(), showS = showSeen();
    for (var i = 0; i < as.length && i < 1500; i++) {
      var a = as[i], id = idOf(a.getAttribute('href')), href = a.getAttribute('href') || '';
      var isList = !/\/show\/[^/]+\/\d+/.test(href); // link spre film (nu spre un episod)
      // ascunse: filmele in alte limbi ("Doar EN / RO") si cele marcate "Vazut" (daca nu le vrei vazute)
      var cardEl = a.closest('li') || a.closest('article') || a;
      var hide = isList && ((only && !okLang(id)) || (seen[id] && !showS));
      if (hide) { if (cardEl.style.display !== 'none') { cardEl.style.display = 'none'; cardEl.setAttribute('data-fd-hid', '1'); } }
      else if (cardEl.getAttribute('data-fd-hid')) { cardEl.style.display = ''; cardEl.removeAttribute('data-fd-hid'); }
      cardEl.style.opacity = isList && seen[id] && showS ? '.55' : '';
      // tot titlul si la atingere lunga / mouse deasupra
      var tEl = a.querySelector('[class*="_title_"]') || a;
      if (tEl.textContent && !a.title) a.title = tEl.textContent.trim();
      var n = eps[id];
      if (a.closest('li')) sortCard(a.closest('li'), n);
      if (!isList && a.querySelector('img') === null) continue;
      // poza poate fi in link sau langa el, in acelasi card (la freedrama linkul e un strat peste card)
      var img = a.querySelector('img') || a.querySelector('[style*="background"]'), card = a;
      for (var up = 0; !img && up < 3 && card.parentElement; up++) {
        card = card.parentElement;
        img = card.querySelector('img');
        if (card.querySelectorAll('a[href*="/show/"]').length > 1) { img = null; break; } // am iesit din card
      }
      if (!img) continue;
      var box = img.parentElement;
      if (getComputedStyle(box).position === 'static') box.style.position = 'relative';
      if (n) {
        var b = box.querySelector(':scope > .fd-ep');
        if (!b) {
          b = document.createElement('span');
          b.className = 'fd-ep';
          b.style.cssText = 'position:absolute;left:6px;bottom:6px;z-index:3;background:rgba(0,0,0,.78);color:#fff;font:700 11px system-ui,sans-serif;padding:2px 6px;border-radius:6px;pointer-events:none';
          box.appendChild(b);
        }
        var txt = n + ' EP';
        if (b.textContent !== txt) b.textContent = txt;
      }
      // butonul "Vazut" (dreapta sus pe poster)
      if (isList && id) {
        var sb = box.querySelector(':scope > .fd-seen');
        if (!sb) {
          sb = document.createElement('button');
          sb.className = 'fd-seen';
          sb.type = 'button';
          sb.style.cssText = 'position:absolute;right:6px;top:6px;z-index:30;width:32px;height:32px;padding:0;border-radius:50%;' +
            'border:2px solid rgba(255,255,255,.85);font-size:16px;line-height:1;cursor:pointer;box-shadow:0 1px 6px rgba(0,0,0,.6);pointer-events:auto';
          box.appendChild(sb);
        }
        sb.setAttribute('data-id', id);
        var on = !!seen[id];
        sb.textContent = on ? '✓' : '👁';
        sb.title = on ? 'Văzut — atinge ca să-l pui înapoi în listă' : 'Am văzut filmul: scoate-l din listă';
        sb.style.background = on ? 'rgba(46,160,90,.95)' : 'rgba(0,0,0,.62)';
        sb.style.color = '#fff';
      }
    }
  }


  var mo = null, epsT = null;
  function start() {
    fullTitles();
    langButton();
    learnFromHtml();
    setTimeout(learnFromHtml, 1500); // datele pot veni in pagina si mai tarziu
    paintEps();
    counts();
    mo = new MutationObserver(function () {
      // pe pagina episodului nu sunt liste: nu lucram (bara de timp a playerului schimba pagina continuu)
      if (isEpisode(location.pathname)) return;
      counts(); clearTimeout(epsT); epsT = setTimeout(paintEps, 250);
    });
    mo.observe(document.body, { childList: true, subtree: true });
    setTimeout(function () { restore(here()); }, 600);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
