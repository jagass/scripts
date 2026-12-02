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
    if (/\/new\/?$/.test(p)) setTimeout(function () { if (/\/new\/?$/.test(location.pathname) && typeof markNewKnown === 'function') markNewKnown(); }, 12000);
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
  var curCount = null;
  function pageBar(n) { curCount = n; panelRefresh(); }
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
  function langButton() { panelRefresh(); }
  // ---------------------------------------------------------- 5. sortare dupa numarul de episoade
  // Doar ordinea de pe ecran (CSS "order" in grila site-ului): pagina lor ramane neatinsa, iar filmele noi
  // incarcate la derulare intra si ele la locul lor.
  var SK = 'fd:sortEps';
  function sortMode() { try { return localStorage.getItem(SK) || ''; } catch (e) { return ''; } }
  function sortButton() { panelRefresh(); }
  // sortarea "Noi": ordinea "cele mai noi" a site-ului, pentru sectiunea curenta (o cerere, tinuta minte 10 min)
  var newRank = {}, newRankKey = '', newRankBusy = false;
  function sectionQuery(key) {
    if (!key || key === 'all') return '';
    var p = key.split(':'), v = encodeURIComponent(p.slice(1).join(':'));
    if (p[0] === 'cat') return '&category=' + v;
    if (p[0] === 'app') return '&provider=' + v;
    if (p[0] === 'sp') return '&mark=' + (v === '18-plus' ? 'porn' : v);
    return '';
  }
  function loadNewRank() {
    var key = keyOfPath(location.pathname) || 'all';
    if ((newRankKey === key && Object.keys(newRank).length) || newRankBusy) return;
    newRankBusy = true;
    ofetch.call(window, '/api/catalogue?sort=new&limit=500' + sectionQuery(key), { credentials: 'include', headers: { Accept: 'application/json' } })
      .then(function (r) { return r.ok ? r.json() : {}; })
      .then(function (d) {
        newRank = {}; newRankKey = key;
        ((d && d.results) || []).forEach(function (x, i) { var id = idOf(x.path); if (id) newRank[id] = i + 1; });
        learn(d, 0); learned();
      }, function () { })
      .then(function () { newRankBusy = false; paintEps(); });
  }
  var azRank = {};
  function sortCard(li, n, id) {
    var m = sortMode();
    if (!li || !li.parentElement) return;
    var disp = li.parentElement.__fdDisp || (li.parentElement.__fdDisp = getComputedStyle(li.parentElement).display);
    if (!/grid|flex/.test(disp)) return;
    var o = '';
    if (m === 'desc') o = String(-(n || 0));
    else if (m === 'asc') o = String(n || 99999);              // fara numar: la final
    else if (m === 'new') o = String(newRank[id] || 99999);
    else if (m === 'az') o = String(azRank[id] || 99999);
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
  function seenButton() { panelRefresh(); }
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
    if (sortMode() === 'az') {
      var tl = [];
      for (var k = 0; k < as.length && k < 1500; k++) { var t0 = (as[k].querySelector('[class*="_title_"]') || as[k]).textContent.trim(); tl.push([idOf(as[k].getAttribute('href')), t0]); }
      tl.sort(function (x, y) { return x[1].localeCompare(y[1], 'ro', { sensitivity: 'base' }); });
      azRank = {}; tl.forEach(function (x, i) { if (!azRank[x[0]]) azRank[x[0]] = i + 1; });
    }
    if (sortMode() === 'new') loadNewRank();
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
      if (a.closest('li')) sortCard(a.closest('li'), n, id);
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
      // eticheta NOU: aparut de la ultima ta vizita
      var nb = box.querySelector(':scope > .fd-new');
      if (isList && newIds[id]) {
        if (!nb) {
          nb = document.createElement('span');
          nb.className = 'fd-new';
          nb.textContent = 'NOU';
          nb.style.cssText = 'position:absolute;left:6px;top:6px;z-index:3;background:#2bb36b;color:#fff;font:800 10px system-ui,sans-serif;padding:2px 6px;border-radius:6px;pointer-events:none';
          box.appendChild(nb);
        }
      } else if (nb) nb.remove();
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


  // ---------------------------------------------------------- 7. filme noi de la ultima vizita
  // Filmele noi apar direct pe site (la "Noi"); aici le numaram si le marcam cu NOU.
  var NK = 'fd:knownNew', newIds = {}, newCount = 0, newAt = 0;
  function known() { try { return JSON.parse(localStorage.getItem(NK) || 'null'); } catch (e) { return null; } }
  function checkNew(force) {
    if (!force && Date.now() - newAt < 30 * 60 * 1000) return;
    newAt = Date.now();
    ofetch.call(window, '/api/catalogue?sort=new&limit=80', { credentials: 'include', headers: { Accept: 'application/json' } })
      .then(function (r) { return r.ok ? r.json() : {}; })
      .then(function (d) {
        var ids = ((d && d.results) || []).map(function (x) { return idOf(x.path); }).filter(Boolean);
        learn(d, 0); learned();
        if (!ids.length) return;
        var k = known();
        if (!k) { try { localStorage.setItem(NK, JSON.stringify(ids)); } catch (e) { } k = ids; } // prima data: nimic nou
        var set = {}; k.forEach(function (x) { set[x] = 1; });
        newIds = {}; newCount = 0;
        ids.forEach(function (x) { if (!set[x] && (!onlyEnRo() || okLang(x))) { newIds[x] = 1; newCount++; } });
        panelRefresh(); paintEps();
      }, function () { });
  }
  // le-ai vazut: devin "cunoscute"
  function markNewKnown() {
    var k = known() || [];
    Object.keys(newIds).forEach(function (x) { if (k.indexOf(x) < 0) k.unshift(x); });
    try { localStorage.setItem(NK, JSON.stringify(k.slice(0, 1500))); } catch (e) { }
    newIds = {}; newCount = 0; panelRefresh(); paintEps();
  }

  // ---------------------------------------------------------- 8. notificari pentru filme noi (aplicatia le trimite)
  function notifOn() { try { return localStorage.getItem('fd:notif') !== '0'; } catch (e) { return true; } }
  function sendBridge(m) { try { if (window.RFBridge) window.RFBridge.postMessage(m); } catch (e) { } }

  // ---------------------------------------------------------- 9. panoul FreeDrama (un singur buton, pe margine)
  var panelOpen = false;
  function el(tag, css, html) { var e = document.createElement(tag); if (css) e.style.cssText = css; if (html !== undefined) e.innerHTML = html; return e; }
  function panelTab() {
    if (!document.body) return null;
    var t = document.getElementById('fd-tab');
    if (!t) {
      t = el('button', 'position:fixed;left:0;top:42%;z-index:2147483000;writing-mode:vertical-rl;transform:rotate(180deg);border:1px solid rgba(160,130,255,.7);border-left:0;' +
        'border-radius:10px 0 0 10px;background:rgba(40,24,90,.92);color:#fff;font:700 12px system-ui,sans-serif;padding:10px 5px;cursor:pointer;box-shadow:0 2px 10px rgba(0,0,0,.5);letter-spacing:.5px');
      t.id = 'fd-tab';
      t.onclick = function (e) { e.preventDefault(); e.stopPropagation(); panelOpen = !panelOpen; panelRefresh(); };
      document.body.appendChild(t);
    }
    return t;
  }
  function chip(label, on, act) {
    return '<button data-fd="' + act + '" style="border:1px solid ' + (on ? '#9b7bff' : 'rgba(255,255,255,.25)') + ';background:' + (on ? '#7c4dff' : 'rgba(255,255,255,.06)') +
      ';color:#fff;border-radius:16px;padding:7px 12px;font:600 13px system-ui,sans-serif;margin:3px 4px 3px 0;cursor:pointer">' + label + '</button>';
  }
  function panelRefresh() {
    var t = panelTab();
    if (!t) return;
    t.style.display = isEpisode(location.pathname) ? 'none' : '';
    var tt = '⚙ ' + (newCount ? newCount + ' NOI · ' : '') + (curCount !== null ? fmt(curCount) + ' filme' : 'FreeDrama');
    if (t.textContent !== tt) t.textContent = tt;
    var pn = document.getElementById('fd-panel');
    if (!panelOpen || isEpisode(location.pathname)) { if (pn) pn.style.display = 'none'; return; }
    if (!pn) {
      pn = el('div', 'position:fixed;left:0;right:0;bottom:0;z-index:2147483001;max-height:75vh;overflow:auto;background:#17122b;color:#fff;border-top:1px solid #6f55c8;' +
        'border-radius:16px 16px 0 0;padding:14px 14px 18px;font:14px system-ui,sans-serif;box-shadow:0 -6px 24px rgba(0,0,0,.6)');
      pn.id = 'fd-panel';
      pn.addEventListener('click', panelClick, true);
      document.body.appendChild(pn);
    }
    pn.style.display = '';
    var m = sortMode(), nSeen = Object.keys(seen).length;
    var html = '<div style="display:flex;align-items:center;margin-bottom:8px"><b style="flex:1;font-size:16px">FreeDrama</b>' +
      '<button data-fd="close" style="background:none;border:0;color:#fff;font-size:20px;cursor:pointer">✕</button></div>' +
      (curCount !== null ? '<div style="margin-bottom:10px;color:#cfc3ff">🎬 Pe pagina asta: <b>' + fmt(curCount) + '</b> filme</div>' : '') +
      '<div style="color:#9f95c9;font-size:12px;margin:6px 0 2px">SORTARE</div>' +
      chip('Ordinea site-ului', !m, 'sort:') + chip('Episoade ↓', m === 'desc', 'sort:desc') + chip('Episoade ↑', m === 'asc', 'sort:asc') +
      chip('Cele mai noi', m === 'new', 'sort:new') + chip('Alfabetic A–Z', m === 'az', 'sort:az') +
      '<div style="color:#9f95c9;font-size:12px;margin:10px 0 2px">LIMBĂ</div>' +
      chip('Toate limbile', !onlyEnRo(), 'lang:0') + chip('Doar engleză / română', onlyEnRo(), 'lang:1') +
      '<div style="color:#9f95c9;font-size:12px;margin:10px 0 2px">FILME VĂZUTE (' + nSeen + ')</div>' +
      chip('Ascunse', !showSeen(), 'seen:0') + chip('Arată-le', showSeen(), 'seen:1') +
      '<div style="color:#9f95c9;font-size:12px;margin:10px 0 2px">FILME NOI</div>' +
      chip('🆕 ' + (newCount ? newCount + ' filme noi de la ultima vizită' : 'Vezi filmele noi'), !!newCount, 'new') +
      (newCount ? chip('Le-am văzut', false, 'newok') : '') + chip('🔄 Verifică acum', false, 'newcheck') +
      '<div style="color:#9f95c9;font-size:12px;margin:10px 0 2px">NOTIFICĂRI</div>' +
      chip('🔔 Pornite', notifOn(), 'notif:1') + chip('Oprite', !notifOn(), 'notif:0') +
      '<div style="color:#8d84b5;font-size:11.5px;margin-top:6px">Aplicația verifică din oră în oră dacă au apărut filme noi și îți trimite o notificare (și cu aplicația închisă).</div>';
    if (pn.__html !== html) { pn.__html = html; pn.innerHTML = html; }
  }
  function panelClick(e) {
    var b = e.target.closest('[data-fd]');
    if (!b) return;
    e.preventDefault(); e.stopPropagation();
    var a = b.getAttribute('data-fd');
    if (a === 'close') panelOpen = false;
    else if (a.indexOf('sort:') === 0) {
      try { localStorage.setItem(SK, a.slice(5)); } catch (x) { }
      paintEps(); var sc = scroller(); if (sc) sc.scrollTop = 0;
    } else if (a.indexOf('lang:') === 0) { try { localStorage.setItem(LK, a.slice(5)); } catch (x) { } sendBridge('fd:enro:' + a.slice(5)); paintEps(); }
    else if (a.indexOf('seen:') === 0) { try { localStorage.setItem('fd:showSeen', a.slice(5)); } catch (x) { } paintEps(); }
    else if (a === 'new') { panelOpen = false; var lang = (location.pathname.match(/^\/([a-z]{2})(\/|$)/) || [])[1] || 'ro'; location.href = '/' + lang + '/new'; }
    else if (a === 'newok') markNewKnown();
    else if (a === 'newcheck') checkNew(true);
    else if (a.indexOf('notif:') === 0) { try { localStorage.setItem('fd:notif', a.slice(6)); } catch (x) { } sendBridge('fd:notif:' + a.slice(6)); }
    panelRefresh();
  }

  var mo = null, epsT = null;
  function start() {
    fullTitles();
    panelRefresh();
    sendBridge('fd:notif:' + (notifOn() ? '1' : '0')); // aplicatia porneste / opreste verificarea din ora in ora
    sendBridge('fd:enro:' + (onlyEnRo() ? '1' : '0'));
    checkNew(false);
    if (/\/new\/?$/.test(location.pathname)) setTimeout(function () { if (/\/new\/?$/.test(location.pathname)) markNewKnown(); }, 12000);
    setInterval(function () { checkNew(false); }, 5 * 60 * 1000);
    langButton();
    learnFromHtml();
    setTimeout(learnFromHtml, 1500); // datele pot veni in pagina si mai tarziu
    paintEps();
    counts();
    mo = new MutationObserver(function (recs) {
      // pe pagina episodului nu sunt liste: nu lucram (bara de timp a playerului schimba pagina continuu)
      if (isEpisode(location.pathname)) return;
      // schimbarile facute de noi (panoul, etichetele) nu conteaza
      var ours = true;
      for (var i = 0; i < recs.length && ours; i++) {
        var t = recs[i].target;
        if (t.nodeType !== 1) t = t.parentElement;
        if (!t || !(t.closest('#fd-tab,#fd-panel,.fd-ep,.fd-new,.fd-seen,.fd-n') ||
            [].some.call(recs[i].addedNodes, function (n) { return n.nodeType === 1 && /^fd-/.test(n.id || n.className || ''); }))) ours = false;
      }
      if (ours) return;
      counts(); clearTimeout(epsT); epsT = setTimeout(paintEps, 250);
    });
    mo.observe(document.body, { childList: true, subtree: true });
    setTimeout(function () { restore(here()); }, 600);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
