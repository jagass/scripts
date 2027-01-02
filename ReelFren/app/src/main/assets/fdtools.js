// FreeDrama: completari peste site-ul freedrama.ai (doar in aplicatia FreeDrama).
//  1) Inapoi te duce exact de unde ai plecat: pozitia din lista (lista lor se deruleaza intr-un panou, nu in pagina,
//     asa ca la intoarcere pornea de sus) e tinuta minte si pusa la loc, incarcand din nou filmele pana acolo.
//  2) Numarul de filme la fiecare sectiune: Populare / Noi, fiecare categorie, fiecare aplicatie, 18+ / AI / Gratis...
//     (cerut de la site cu aceeasi cerere pe care o foloseste si el, cu "total").
(function () {
  if (window.__fdTools || window.top !== window) return;
  if (!/(^|\.)freedrama\.ai$/i.test(location.hostname)) return;
  window.__fdTools = true;
  // pe date mobile (sau „Economizor de date”): nimic descarcat in fundal, doar ce ceri tu pe site
  function metered() { var c = navigator.connection; return window.__rfMetered === true || !!(c && (c.type === 'cellular' || c.saveData)); }

  // ------------------------------------------------------------------ 0. aspectul (modelul ales: Ocean implicit)
  var THEMES = {
    aurora: { r: 16, f: 'Inter, -apple-system, "Segoe UI", Roboto, system-ui, sans-serif', i: false, a: ['#a78bfa', '#ec4899'], p: ['#0b0a14', '#15121f', '#1d1930', '#17142a', '#120f1fd9', '#f5f3ff', '#e4dcffa8', '#e4dcff66', '#ffffff1a', '#ffffff0f', '#ffffff24', '#8b5cf6', '#a78bfa', '#ec4899', '#5b21b6', '#ffffff', '#8b5cf629'] },
    cinema: { a: ['#ff4d57', '#e50914'], r: 6, f: '"Helvetica Neue", Arial, sans-serif', i: false, p: ['#0b0b0d', '#16161a', '#202026', '#1a1a1f', '#16161ad9', '#f5f5f7', '#ffffff99', '#ffffff59', '#ffffff1f', '#ffffff12', '#ffffff2e', '#e50914', '#ff4d57', '#e50914', '#7a0710', '#ffffff', '#e5091429'] },
    ocean: { a: ['#5be0d3', '#22c3b4'], r: 16, f: '"Segoe UI", Roboto, sans-serif', i: false, p: ['#07141f', '#0d2233', '#133049', '#0f2a40', '#0d2233d9', '#eaf6ff', '#d6ecff9e', '#d6ecff5c', '#7fd6ff24', '#7fd6ff14', '#7fd6ff33', '#22c3b4', '#5be0d3', '#22c3b4', '#0e6b63', '#022a26', '#22c3b429'] },
    rose: { a: ['#ff8fbd', '#ff5c9a'], r: 20, f: 'Georgia, "Times New Roman", serif', i: true, p: ['#140a12', '#22121e', '#2e1828', '#261420', '#22121ed9', '#fff0f6', '#ffe0ee9e', '#ffe0ee5c', '#ff8fbd26', '#ff8fbd14', '#ff8fbd33', '#ff5c9a', '#ff8fbd', '#ff5c9a', '#8c1d4c', '#ffffff', '#ff5c9a29'] },
    light: { a: ['#5b8cff', '#2f6bff'], r: 12, f: '-apple-system, "Segoe UI", Roboto, sans-serif', i: false, p: ['#f4f5f8', '#ffffff', '#ffffff', '#ffffff', '#ffffffe6', '#14161c', '#14161ca6', '#14161c66', '#14161c1f', '#14161c0d', '#14161c1f', '#2f6bff', '#5b8cff', '#2f6bff', '#163a99', '#ffffff', '#2f6bff1f'] }
  };
  function themeId() {
    try {
      // tema noua „Aurora” devine implicita o singura data (o poti schimba oricand din panou)
      if (!localStorage.getItem('fd:themeV2')) { localStorage.setItem('fd:themeV2', '1'); localStorage.setItem('fd:theme', 'aurora'); }
      var t = localStorage.getItem('fd:theme'); return t === null ? 'aurora' : t;
    } catch (e) { return 'aurora'; }
  }
  function themeCss(id) {
    var t = THEMES[id];
    if (!t) return '';
    var n = ['bg', 'tile', 'raised', 'sheet', 'glass', 'ink', 'muted', 'faint', 'line', 'fill', 'fill-strong', 'accent', 'accent-start', 'accent-end', 'accent-deep', 'on-accent', 'accent-wash'];
    var v = '';
    n.forEach(function (k, i) { v += '--palette-' + k + ':' + t.p[i] + '!important;'; });
    v += '--palette-pack-end:' + t.p[0] + '!important;--palette-plate:' + t.p[2] + '!important;--palette-sheet-tile:' + t.p[2] + '!important;' +
      '--palette-accent-soft:' + t.p[12] + '!important;--palette-accent-fill:' + t.p[11] + '!important;--palette-accent-ink-dark:' + t.p[12] + '!important;--palette-accent-ink-light:' + t.p[14] + '!important;';
    return 'html,body,[data-palette],[data-theme],#root,#app{' + v + '}html,body{background:' + t.p[0] + '!important;color:' + t.p[5] + '!important}' +
      'body,button,input{font-family:' + t.f + '!important}' +
      '[class*="_card_"],[class*="_card_"] img,[class*="_slide_"] img{border-radius:' + t.r + 'px!important}' +
      '[class*="_title_"]{font-family:' + t.f + '!important;' + (t.i ? 'font-style:italic;' : '') + '}' +
      ':root{--fd-a1:' + t.a[0] + ';--fd-a2:' + t.a[1] + '}' +
      (id === 'aurora' ? AURORA_CSS : '');
  }
  // Aurora: fundal cu lumini discrete, postere cu umbra si colturi rotunde, bare de sus/jos ca sticla
  var AURORA_CSS =
    'html,body{background:radial-gradient(900px 520px at 0% -8%,rgba(124,58,237,.28),transparent 60%),radial-gradient(760px 480px at 105% 4%,rgba(236,72,153,.18),transparent 60%),radial-gradient(900px 700px at 50% 120%,rgba(59,130,246,.12),transparent 60%),#0b0a14!important;background-attachment:fixed!important}' +
    'header[class*="_bar_"],nav[class*="_nav_"]{background:rgba(14,11,26,.72)!important;-webkit-backdrop-filter:blur(16px) saturate(1.4);backdrop-filter:blur(16px) saturate(1.4);border-color:rgba(255,255,255,.07)!important}' +
    'ul[class*="_grid_"] article [class*="_stage_"],ul[class*="_grid_"] article [class*="_frame_"]{border-radius:16px!important;overflow:hidden!important}' +
    'ul[class*="_grid_"] article [class*="_stage_"]{box-shadow:0 10px 26px rgba(0,0,0,.5),0 0 0 1px rgba(255,255,255,.07)!important;transition:box-shadow .18s ease!important}' +
    // efectul de apasare / ridicare pe tot cardul (pe poza singura muta butoanele 👁 / 🔖 sub linkul cardului)
    'ul[class*="_grid_"] article{transition:transform .18s ease!important}' +
    'ul[class*="_grid_"] article:active{transform:scale(.97)}' +
    '@media (hover:hover){ul[class*="_grid_"] article:hover{transform:translateY(-3px)}ul[class*="_grid_"] article:hover [class*="_stage_"]{box-shadow:0 16px 34px rgba(0,0,0,.6),0 0 0 1px rgba(167,139,250,.45)!important}}' +
    'ul[class*="_grid_"] article [class*="_title_"]{font-weight:600!important;letter-spacing:.1px!important;opacity:.94}' +
    '[class*="_tabActive_"],[class*="_segmented_"] [aria-selected="true"],[class*="_segmented_"] [aria-pressed="true"]{background:linear-gradient(135deg,rgba(139,92,246,.35),rgba(236,72,153,.28))!important}';
  // butoanele / etichetele / panoul nostru: aceleasi pe toate temele (culoarea de accent vine din tema)
  var UI_CSS =
    '.fd-ep{background:linear-gradient(135deg,#ffe36e,#ffb703)!important;color:#1b1300!important;border:0!important;border-radius:999px!important;padding:2px 7px!important;font:800 11.5px/1.3 system-ui,sans-serif!important;letter-spacing:.2px!important;box-shadow:0 2px 10px rgba(0,0,0,.55),inset 0 0 0 1px rgba(255,255,255,.4)!important}' +
    '.fd-new{background:linear-gradient(135deg,#34d399,#059669)!important;border-radius:999px!important;padding:2px 7px!important;box-shadow:0 2px 8px rgba(0,0,0,.5)!important}' +
    '.fd-noro,.fd-lang{border-radius:999px!important;border:0!important;box-shadow:0 2px 8px rgba(0,0,0,.5)!important;font-size:10px!important}' +
    '.fd-seen,.fd-later,.fd-hot{width:30px!important;height:30px!important;border:1px solid rgba(255,255,255,.4)!important;-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);box-shadow:0 2px 10px rgba(0,0,0,.45)!important;font-size:14px!important;transition:transform .12s ease}' +
    '.fd-seen:active,.fd-later:active{opacity:.7}' +
    'html.fd-sel a[href*="/show/"] img{opacity:.75}html.fd-sel .fd-picked{outline:4px solid #8b5cf6!important;outline-offset:2px;border-radius:12px}html.fd-sel .fd-picked img{opacity:1;filter:brightness(1.05)}html.fd-sel .fd-picked a[href*="/show/"]::before{content:"✓";position:absolute;left:50%;top:40%;transform:translate(-50%,-50%);z-index:40;width:44px;height:44px;border-radius:50%;background:#8b5cf6;color:#fff;font:900 26px/44px system-ui;text-align:center;box-shadow:0 2px 10px rgba(0,0,0,.6)}' +
    // calculator (mouse): la trecerea cu mouse-ul site-ul pune jos randul lui de butoane peste ale noastre, asa ca le mutam sus in stanga
    // la mouse deasupra, site-ul mareste poza (scale 1.1): butoanele noastre fugeau de sub mouse si ajungeau sub stratul care deschide filmul
    'ul[class*="_grid_"] li [class*="_frame_"]:has(> .fd-later),ul[class*="_grid_"] li [class*="_frame_"]:has(> .fd-seen),ul[class*="_grid_"] li [class*="_frame_"]:has(> .fd-hot){transform:none!important;scale:none!important;translate:none!important}' +
    '.fd-seen,.fd-later,.fd-hot{z-index:60!important}' +
    '@media (hover:hover) and (pointer:fine){.fd-seen{top:6px!important;bottom:auto!important;left:42px!important;right:auto!important}.fd-later{top:6px!important;bottom:auto!important;left:6px!important;right:auto!important}.fd-hot{top:6px!important;bottom:auto!important;left:78px!important;right:auto!important}.fd-new{top:44px!important}.fd-lang{top:68px!important}}' +
    '#fd-tab{background:linear-gradient(180deg,var(--fd-a1,#a78bfa),var(--fd-a2,#ec4899))!important;border:0!important;box-shadow:0 4px 16px rgba(0,0,0,.45)!important;padding:12px 6px!important;font-weight:800!important}' +
    '#fd-panel{background:rgba(18,14,32,.94)!important;-webkit-backdrop-filter:blur(20px) saturate(1.3);backdrop-filter:blur(20px) saturate(1.3);border-top:1px solid rgba(255,255,255,.1)!important;border-radius:24px 24px 0 0!important;padding:10px 16px 22px!important;box-shadow:0 -12px 40px rgba(0,0,0,.6)!important}' +
    '#fd-panel::before{content:"";display:block;width:42px;height:5px;border-radius:3px;background:rgba(255,255,255,.22);margin:0 auto 10px}' +
    '#fd-panel div[style*="font-size:12px"]{color:var(--fd-a1,#a78bfa)!important;font-weight:800!important;letter-spacing:.9px!important;text-transform:uppercase;font-size:11.5px!important;margin-top:16px!important}' +
    '#fd-panel div[style*="font-size:11px"],#fd-panel div[style*="font-size:11.5px"]{color:rgba(228,220,255,.55)!important;line-height:1.45!important}' +
    '#fd-panel button[data-fd]{border-radius:999px!important;border:1px solid rgba(255,255,255,.14)!important;background:rgba(255,255,255,.06)!important;padding:8px 14px!important;font-weight:650!important;transition:transform .1s ease}' +
    '#fd-panel button[data-fd]:active{transform:scale(.95)}' +
    '#fd-panel button[data-fd][style*="#7c4dff"]{background:linear-gradient(135deg,var(--fd-a1,#a78bfa),var(--fd-a2,#ec4899))!important;border-color:transparent!important;color:#fff!important;box-shadow:0 4px 14px rgba(0,0,0,.35)!important}' +
    '#fd-panel button[data-fd="close"]{border:0!important;background:rgba(255,255,255,.08)!important;width:34px;height:34px;padding:0!important}' +
    '#fd-panel hr{border-top-color:rgba(255,255,255,.08)!important}' +
    '#fd-toast{background:rgba(20,16,36,.92)!important;-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px);border:1px solid rgba(255,255,255,.12)!important;border-radius:16px!important;box-shadow:0 10px 30px rgba(0,0,0,.5)!important}' +
    '#fd-load,#fd-libbar,#fd-libpg{background:rgba(20,16,36,.92)!important;-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px);border:1px solid rgba(255,255,255,.14)!important;box-shadow:0 10px 30px rgba(0,0,0,.55)!important}' +
    '#fd-load-p{background:linear-gradient(90deg,var(--fd-a1,#a78bfa),var(--fd-a2,#ec4899))!important}' +
    '#fd-ov{background:radial-gradient(800px 500px at 0% 0%,rgba(124,58,237,.22),transparent 60%),radial-gradient(700px 500px at 100% 10%,rgba(236,72,153,.14),transparent 60%),#0b0a14!important;padding-top:0!important}' +
    '#fd-ov>div:first-child{position:sticky;top:0;z-index:2;margin:0 -10px 12px!important;padding:14px 12px 10px;background:rgba(11,10,20,.8);-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px);border-bottom:1px solid rgba(255,255,255,.07)}' +
    '#fd-ov a>div:first-child{border-radius:16px!important;box-shadow:0 10px 24px rgba(0,0,0,.5),0 0 0 1px rgba(255,255,255,.07)}' +
    '#fd-ov button[data-ov="close"]{background:linear-gradient(135deg,var(--fd-a1,#a78bfa),var(--fd-a2,#ec4899))!important}';
  // asezarea listei de filme (peste culori): grila de 3 (implicit), lista, postere mari, sau ca pe site
  var LAYOUT_COMMON = 'aside[class*="_installRow_"],[class*="_corner_"]{display:none!important}' +
    'ul[class*="_grid_"] article{position:relative!important}' +
    'ul[class*="_grid_"] article a[class*="_open_"]::after{content:"";position:absolute;inset:0;z-index:1}';
  var LAYOUTS = {
    grid3: LAYOUT_COMMON +
      'ul[class*="_grid_"]{grid-template-columns:repeat(3,minmax(0,1fr))!important;gap:14px 8px!important}' +
      // pe ecran lat (calculator / tableta): cate incap, ~6-8 pe rand
      '@media (min-width:700px){ul[class*="_grid_"]{grid-template-columns:repeat(auto-fill,minmax(150px,1fr))!important;gap:18px 12px!important}ul[class*="_grid_"] article [class*="_title_"]{font-size:13.5px!important}}' +
      '@media (min-width:1600px){ul[class*="_grid_"]{grid-template-columns:repeat(8,minmax(0,1fr))!important}}' +
      'ul[class*="_grid_"] article [class*="_chips_"]{display:none!important}' +
      'ul[class*="_grid_"] article a[class*="_open_"]{position:static!important;display:block!important;padding:6px 2px 0!important;background:none!important}' +
      'ul[class*="_grid_"] article [class*="_title_"]{position:static!important;font-size:12px!important;line-height:1.25!important;color:var(--palette-ink)!important;text-shadow:none!important;background:none!important}',
    list: LAYOUT_COMMON +
      'ul[class*="_grid_"]{grid-template-columns:1fr!important;gap:10px!important}' +
      'ul[class*="_grid_"] article{display:grid!important;grid-template-columns:104px 1fr!important;grid-template-rows:auto 1fr!important;column-gap:12px!important;background:var(--palette-tile)!important;border-radius:14px!important;padding:8px!important;align-items:start!important}' +
      'ul[class*="_grid_"] article [class*="_stage_"]{grid-column:1!important;grid-row:1 / span 2!important;width:104px!important}' +
      'ul[class*="_grid_"] article a[class*="_open_"]{grid-column:2!important;grid-row:1!important;position:static!important;background:none!important;padding:4px 0 0!important}' +
      'ul[class*="_grid_"] article [class*="_title_"]{position:static!important;font-size:15px!important;line-height:1.3!important;color:var(--palette-ink)!important;text-shadow:none!important;background:none!important}' +
      'ul[class*="_grid_"] article [class*="_chips_"]{grid-column:2!important;grid-row:2!important;position:static!important;margin-top:6px!important;z-index:2}',
    big: LAYOUT_COMMON +
      'ul[class*="_grid_"]{grid-template-columns:1fr!important;gap:22px!important}' +
      'ul[class*="_grid_"] article{border-radius:22px!important;overflow:hidden!important;box-shadow:0 10px 30px rgba(0,0,0,.55)!important}' +
      'ul[class*="_grid_"] article [class*="_title_"]{font-size:20px!important;line-height:1.25!important;font-weight:800!important}' +
      '.fd-ep{font-size:17px!important;padding:5px 12px!important}'
  };
  function layoutId() { try { var t = localStorage.getItem('fd:layout'); return t === null ? 'grid3' : t; } catch (e) { return 'grid3'; } }
  function applyTheme() {
    var st = document.getElementById('fd-theme');
    if (!st) { st = document.createElement('style'); st.id = 'fd-theme'; (document.head || document.documentElement).appendChild(st); }
    var c = themeCss(themeId()) + (LAYOUTS[layoutId()] || '') + UI_CSS;
    if (st.textContent !== c) st.textContent = c;
    // pastram stilul ultimul in pagina (dupa ale site-ului)
    if (document.head && st.parentNode !== document.head) document.head.appendChild(st);
  }
  if (document.documentElement) applyTheme();
  document.addEventListener('DOMContentLoaded', applyTheme);

  // ------------------------------------------------------------------ 1. pozitia in liste
  var KEY = 'fd:pos';
  function store() { try { return JSON.parse(sessionStorage.getItem(KEY) || '{}') || {}; } catch (e) { return {}; } }
  function save(m) { try { sessionStorage.setItem(KEY, JSON.stringify(m)); } catch (e) { } }
  function here() { return location.pathname + location.search; }
  function isEpisode(p) { return /\/show\/[^/]+\/\d+\/?$/.test(p) || /\/show\/[^/]+\/?$/.test(p); }
  // panoul care se deruleaza: cel mai inalt element derulabil (sau pagina)
  // (cautarea lui citeste inaltimea a mii de elemente: o facem doar cand se schimba pagina sau o data la 30 s, nu la 3 s —
  //  la incarcarea a mii de filme pe calculator asta lua jumatate din timp)
  var scrC = null, scrAt = 0, scrP = '';
  function scroller() {
    var now = Date.now();
    if (scrC && scrC.isConnected && scrP === location.pathname && now - scrAt < (loadAll ? 30000 : 5000)) return scrC;
    if (scrC && scrC.isConnected && scrP === location.pathname && scrC !== document.scrollingElement && scrC.scrollHeight > scrC.clientHeight + 40) { scrAt = now; return scrC; }
    scrC = scroller0(); scrAt = now; scrP = location.pathname; return scrC;
  }
  function scroller0() {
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
  var lastPath = here(), saveT = null, quietUntil = 0;
  function remember() {
    var p = here();
    if (isEpisode(p) || Date.now() < quietUntil) return; // nu suprascriem pozitia cat timp pagina abia s-a deschis / o readucem
    var s = scroller(), m = store();
    m[p] = Math.round(s.scrollTop || 0);
    save(m);
  }
  document.addEventListener('scroll', function () { clearTimeout(saveT); saveT = setTimeout(remember, 150); }, true);
  // filmul pe care ai apasat (pe fiecare lista): la intoarcere il cautam pe el, nu doar pixelii
  var SHOWK = 'fd:lastShow';
  function showOf(href) { var m = String(href || '').match(/\/show\/([^/?#]+)/); return m ? m[1] : ''; }
  document.addEventListener('click', function (e) {
    var a = e.target && e.target.closest && e.target.closest('a[href*="/show/"]');
    if (!a || isEpisode(here())) return;
    var id = showOf(a.getAttribute('href'));
    if (!id) return;
    try { var m = JSON.parse(sessionStorage.getItem(SHOWK) || '{}'); m[here()] = id; sessionStorage.setItem(SHOWK, JSON.stringify(m)); } catch (x) { }
    remember();
  }, true);
  function lastShow(p) { try { return (JSON.parse(sessionStorage.getItem(SHOWK) || '{}') || {})[p] || ''; } catch (e) { return ''; } }

  var restoring = 0;
  function restore(p, want) {
    if (want == null) want = store()[p];
    var film = lastShow(p);
    if ((!want || want < 50) && !film) return;
    var tok = ++restoring, start = Date.now(), movedAt = Date.now();
    quietUntil = Date.now() + 16000;
    function done() { quietUntil = 0; }
    (function step() {
      if (tok !== restoring || here() !== p) return done();
      var s = scroller();
      // 1) filmul pe care ai apasat e pe ecran: il punem la mijloc
      if (film) {
        var a = document.querySelector('ul[class*="_grid_"] a[href*="/show/' + film + '"]') || document.querySelector('a[href*="/show/' + film + '"]');
        if (a && a.getBoundingClientRect().height > 0) {
          var r0 = a.getBoundingClientRect(), mid = innerHeight / 2;
          if (Math.abs(r0.top + r0.height / 2 - mid) > 40) { a.scrollIntoView({ block: 'center' }); movedAt = Date.now(); }
          // il tinem la mijloc pana sta pe loc: cu o sortare aleasa, filmele care se mai incarca intra inaintea lui si il imping
          if (Date.now() - start > 5000 && Date.now() - movedAt > 3000) return done();
          if (Date.now() - start > 15000) return done();
          return setTimeout(step, 300);
        }
      }
      // 2) altfel, dupa pixeli; daca lista nu e incarcata pana acolo, mergem la capat ca site-ul sa aduca urmatoarele filme
      if (Date.now() - start > 10000) { if (want) s.scrollTop = want; return done(); }
      if (s.scrollHeight >= (want || 0) + s.clientHeight - 5 && !film) {
        s.scrollTop = want;
        if (Math.abs(s.scrollTop - want) < 30 && Date.now() - start > 800) return done();
      } else if (film && s.scrollTop + s.clientHeight < (want || 0)) {
        s.scrollTop = Math.min(want, s.scrollHeight);
      } else {
        s.scrollTop = s.scrollHeight;
      }
      setTimeout(step, 250);
    })();
    // daca derulezi tu, ne oprim
    var stop = function () { if (Date.now() - start > 600) { restoring++; done(); } };
    ['touchstart', 'wheel', 'keydown'].forEach(function (ev) { window.addEventListener(ev, stop, { once: true, capture: true, passive: true }); });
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
    if (back) {
      back = false;
      // pozitia luata ACUM, inainte ca site-ul sa urce pagina sus (si sa ne-o strice)
      var w0 = store()[p];
      quietUntil = Date.now() + 1500;
      setTimeout(function () { restore(p, w0); }, 150);
    }
    setTimeout(counts, 600);
    ovSync();
    if (loadAll && loadAll.p !== p) stopAll(false);
    if (lstate && lstate.on) { if (libActive()) { libServed = false; if (!libRank) libPrepare(); else { pageBarLib(); libNudge(); } } else pageBarLib(); }
    lastTotal = 0;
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
  window.addEventListener('popstate', function () { setTimeout(onRoute, 0); setTimeout(function () { if (typeof ovSync === 'function') ovSync(); }, 50); });
  // si la reincarcarea paginii (ex. intoarcere dupa ce aplicatia a fost inchisa)
  window.addEventListener('pagehide', remember);
  var w1 = store()[here()];
  quietUntil = Date.now() + 1500;
  window.addEventListener('load', function () { setTimeout(function () { if (!isEpisode(here())) restore(here(), w1); }, 800); }); 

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
    }).then(function (r) {
      // o cerere gresita respinge tot pachetul: atunci le cerem pe rand, ca sa nu pierdem celelalte cifre
      if (r.status === 400 && queries.length > 1) return Promise.all(queries.map(function (x) { return batch([x]); })).then(function (l) { var o = {}; l.forEach(function (p) { for (var k in p) o[k] = p[k]; }); return { pages: o }; });
      return r.ok ? r.json() : {};
    }).then(function (d) { return (d && d.pages) || {}; }, function () { return {}; });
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
      // pe site, 18+ se cere ca "porn" ("18-plus" e doar in adresa si strica tot pachetul de cereri)
      return [q(key, { marks: [v === '18-plus' ? 'porn' : v] })];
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
        // ca site-ul: si filmele din rafturile aplicatiilor ("totalWithShelfOnly")
        function tot(x) { return x ? Math.max(+x.total || 0, +x.totalWithShelfOnly || 0) : 0; }
        var a = tot(pages[k]), b = tot(pages[k + '#alt']);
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
  // numerele: galben pe negru (ca la episoade), mari, mereu la vedere
  var NCSS = 'background:#ffd400;color:#111;border:1.5px solid #111;font-weight:800;white-space:nowrap;pointer-events:none;box-shadow:0 1px 4px rgba(0,0,0,.5);';
  function badge(el, n, row) {
    var b = el.classList.contains('fd-n') ? el : el.querySelector('.fd-n');
    if (!b) {
      b = document.createElement('span');
      b.className = 'fd-n';
      if (row || el.querySelector('img,picture') || /url\(/.test(getComputedStyle(el).backgroundImage)) {
        // in interiorul randului / cardului, in dreapta, centrat pe verticala (randuri) sau sus (carduri cu poza)
        if (getComputedStyle(el).position === 'static') el.style.position = 'relative';
        b.style.cssText = NCSS + (row
          ? 'position:absolute;right:6px;top:50%;transform:translateY(-50%);z-index:3;padding:1px 7px;border-radius:9px;font-size:13px;line-height:17px;font-family:system-ui,sans-serif'
          : (function () { var w = el.getBoundingClientRect().width || 200, fs = Math.max(10, Math.min(16, Math.round(w / 9))); // pe carduri mici, cifra mai mica, dar intreaga
              return 'position:absolute;right:' + (w < 120 ? 2 : 8) + 'px;top:' + (w < 120 ? 2 : 8) + 'px;max-width:calc(100% - 4px);z-index:3;padding:' + (fs < 13 ? '1px 4px' : '3px 10px') + ';border-radius:' + (fs + 2) + 'px;font-size:' + fs + 'px;line-height:' + (fs + 4) + 'px;font-family:system-ui,sans-serif;box-sizing:border-box'; })());
        b.__abs = row ? 1 : 2;
        el.appendChild(b);
      } else {
        b.style.cssText = NCSS + 'display:inline-block;margin-left:6px;padding:1px 8px;border-radius:9px;font-size:.85em;line-height:1.35;vertical-align:middle;flex-shrink:0';
        var t = el;
        var cands = el.querySelectorAll('span,div,p,h2,h3,h4');
        for (var i = cands.length - 1; i >= 0; i--) if (cands[i].children.length === 0 && (cands[i].textContent || '').trim().length > 1) { t = cands[i]; break; }
        t.appendChild(b);
      }
    }
    var txt = fmt(n);
    if (b.textContent !== txt) {
      b.textContent = txt;
      // la randuri facem loc in dreapta, ca numele sa nu treaca pe sub cifra
      if (b.__abs === 1) {
        if (el.__fdPad == null) el.__fdPad = parseFloat(getComputedStyle(el).paddingRight) || 0;
        el.style.paddingRight = (el.__fdPad + b.offsetWidth + 8) + 'px';
      }
    }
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
      if (k === 'all' && !(a.innerText || '').trim()) continue; // nu pe logo
      // nu pe posterele filmelor: doar linkurile spre sectiuni (taburi, categorii, aplicatii, 18+)
      map.push([a, k]); keys[k] = 1;
    }
    // listele din filtre ("Categorii", "Aplicatii"): randuri cu numele, fara link -> dupa numele invatate de la site
    var labels = document.querySelectorAll('label, [role=checkbox], [role=option], [role=menuitemcheckbox], li, button');
    var appRows = [];
    for (var j = 0; j < labels.length && j < 600; j++) {
      var L = labels[j];
      if (L.closest('#fd-panel,#fd-tab') || L.querySelector('a[href*="/show/"]') || L.closest('a[href]')) continue;
      var name = (L.innerText || '').trim().split('\n')[0].replace(/\s+\d[\d.,]*$/, '');
      if (!name || name.length > 34) continue;
      var pk = names[name.toLowerCase()];
      // „Toate” din randul cu categorii = toate filmele
      if (!pk && /^(toate|all)$/i.test(name) && L.parentElement && [].some.call(L.parentElement.children, function (x) { return x !== L && /^cat:/.test(names[((x.innerText || '').trim().split('\n')[0].replace(/\s+\d[\d.,]*$/, '')).toLowerCase()] || ''); })) pk = 'all';
      if (!pk && (L.querySelector('input[type=checkbox],[role=checkbox]') || L.getAttribute('role') === 'checkbox')) pk = 'app:' + provOfName(name);
      if (!pk) continue;
      appRows.push([L, pk]); keys[pk] = 1;
    }
    var cur = keyOfPath(location.pathname);
    if (cur) keys[cur] = 1;
    want(Object.keys(keys)).then(function () {
      map.forEach(function (x) { if (counts_[x[1]] !== undefined) badge(x[0], counts_[x[1]]); });
      appRows.forEach(function (x) { if (counts_[x[1]]) badge(x[0], counts_[x[1]], true); });
      pageBar(cur && counts_[cur] !== undefined && !isEpisode(location.pathname) ? counts_[cur] : null);
    });
  }
  // numele categoriilor / aplicatiilor (cum le scrie site-ul, in limba lui) -> cheia pentru cifre
  var NAMES = 'fd:names', names = {}, apps = [];
  try { var nm0 = JSON.parse(localStorage.getItem(NAMES) || '{}') || {}; names = nm0.n || {}; apps = nm0.a || []; } catch (e) { }
  function learnNames(d) {
    if (!d || typeof d !== 'object') return;
    (d.categories || []).forEach(function (c) { if (c && c.slug && c.name) names[String(c.name).trim().toLowerCase()] = 'cat:' + c.slug; });
    if (Array.isArray(d.providers) && d.providers.length) {
      apps = [];
      d.providers.forEach(function (x) {
        var slug = typeof x === 'string' ? x : x && (x.slug || x.id), nm = typeof x === 'string' ? x : x && (x.name || x.title || x.slug);
        if (!slug) return;
        apps.push({ s: slug, n: nm || slug });
        names[String(nm || slug).trim().toLowerCase()] = 'app:' + slug;
      });
    }
    try { localStorage.setItem(NAMES, JSON.stringify({ n: names, a: apps })); } catch (e) { }
    counts();
  }
  // ------------------------------------------------------------------ 3. numarul de episoade pe fiecare film
  // Din datele pe care site-ul le primeste oricum (episodeCount): fara cereri in plus.
  var EPK = 'fd:eps', eps = {};
  try { eps = JSON.parse(sessionStorage.getItem(EPK) || '{}') || {}; } catch (e) { eps = {}; }
  var epsDirty = false;
  // limba filmului: originala (ex. "en-US") + limbile dublate
  var LGK = 'fd:lang', langs = {};
  try { langs = JSON.parse(sessionStorage.getItem(LGK) || '{}') || {}; } catch (e) { langs = {}; }
  // langs[id] = "en,zh|soft": limbile audio | felul subtitrarii (soft = separata, site-ul o arata in romana; burned_in = scrisa in video)
  function setLang(id, orig, dub, sub) {
    if (!id) return;
    var l = [];
    if (orig) l.push(String(orig).slice(0, 2).toLowerCase());
    (dub || []).forEach(function (x) { var c = typeof x === 'string' ? x : x && (x.code || x.lang || x.language || x.id); if (c) l.push(String(c).slice(0, 2).toLowerCase()); });
    if (!l.length) return;
    var v = l.filter(function (x, i) { return l.indexOf(x) === i; }).join(',') + (sub ? '|' + String(sub).toLowerCase() : '');
    if (langs[id] !== v) { langs[id] = v; epsDirty = true; }
  }
  function idOf(path) { var m = String(path || '').match(/\/show\/([^/?#]+)/); return m ? m[1] : ''; }
  // numarul de episoade poate veni sub alt nume / ca text (ex. cand esti logat)
  var eps8 = {}, epsDiag = '';
  function epNum(o) {
    var ks = ['episodeCount', 'episodesCount', 'episode_count', 'episodes_count', 'totalEpisodes', 'total_episodes', 'episodeTotal', 'numEpisodes', 'epCount'];
    for (var i = 0; i < ks.length; i++) { var v = o[ks[i]]; if (v != null) { var x = parseInt(v, 10); if (x > 0) return x; } }
    if ((o.slug || o.path) && o.episodes != null) { if (Array.isArray(o.episodes) && o.episodes.length) return o.episodes.length; var y = parseInt(o.episodes && o.episodes.total != null ? o.episodes.total : o.episodes, 10); if (y > 0) return y; }
    if (!epsDiag && (o.slug || o.path) && o.title) epsDiag = Object.keys(o).slice(0, 40).join(',');
    return 0;
  }
  function learn(o, depth) {
    if (!o || typeof o !== 'object' || depth > 7) return;
    if (Array.isArray(o)) { for (var i = 0; i < o.length && i < 30000; i++) learn(o[i], depth + 1); return; }
    var n = epNum(o);
    if (n > 0) {
      var id = idOf(o.path || o.href || o.url) || (o.slug && o.id ? o.slug + '-' + String(o.id).slice(0, 8) : '');
      if (o.id) { var s8 = String(o.id).replace(/-/g, '').slice(0, 8).toLowerCase(); if (eps8[s8] !== n) eps8[s8] = n; }
      if (id && eps[id] !== n) { eps[id] = n; epsDirty = true; }
      setLang(id, o.originalLang, Array.isArray(o.languages) ? o.languages : (Array.isArray(o.audio) ? o.audio : null), o.subtitleMode);
      if (id && typeof o.hot === 'boolean') { var hv = o.hot ? (o.heat || 1) : 0; if ((hotIds[id] || 0) !== hv) { if (hv) hotIds[id] = hv; else delete hotIds[id]; epsDirty = true; hotSave(); }
        if (hv && !hotInfo[id]) { hotInfo[id] = { t: o.title || '', img: o.posters && o.posters.vertical || '', e: n, v: (o.counts && o.counts.views) || 0 }; hotInfoSave(); } }
      return; // filmul e citit: nu mai cautam prin pozele / categoriile lui (la mii de filme conteaza)
    }
    for (var k in o) if (o[k] && typeof o[k] === 'object') learn(o[k], depth + 1);
  }
  var epsSaveT = null;
  function learned() {
    if (!epsDirty) return;
    epsDirty = false;
    // salvarea (zeci de mii de filme) o facem rar, nu la fiecare raspuns al site-ului
    if (!epsSaveT) epsSaveT = setTimeout(function () { epsSaveT = null; try { sessionStorage.setItem(EPK, JSON.stringify(eps)); sessionStorage.setItem(LGK, JSON.stringify(langs)); } catch (e) { } }, 8000);
    paintEps();
  }
  // raspunsurile site-ului (lista, cautarea, clasamentul, "pentru tine"...)
  // ------------------------------------------- listele tinute minte pe telefon (si dupa ce iesi din aplicatie)
  // Pentru fiecare lista (categorie / aplicatie / 18+ / cautare...) pastram toate filmele aduse pana acum, in ordine.
  // Cand site-ul cere urmatoarea bucata si noi o avem deja, ii dam DINTR-O DATA tot restul: lista reapare intreaga,
  // fara sa mai incarci cate 50. Prima pagina vine mereu proaspata de la site (acolo apar filmele noi).
  var bigOk = null, lastTotal = 0, LTTL = 30 * 24 * 3600 * 1000, idb = null, inflight = 0, mem = {}, served = {}, listTotal = {};
  function db() {
    if (idb) return idb;
    idb = new Promise(function (ok) {
      try {
        var r = indexedDB.open('fdcache', 2);
        r.onupgradeneeded = function () { var d = r.result; ['p', 'lists', 'm'].forEach(function (n) { if (!d.objectStoreNames.contains(n)) d.createObjectStore(n); }); };
        r.onsuccess = function () { ok(r.result); };
        r.onerror = function () { ok(null); };
      } catch (e) { ok(null); }
    });
    return idb;
  }
  function dbGet(store, k) { return db().then(function (d) { return d ? new Promise(function (ok) { try { var q = d.transaction(store).objectStore(store).get(k); q.onsuccess = function () { ok(q.result); }; q.onerror = function () { ok(null); }; } catch (e) { ok(null); } }) : null; }); }
  function dbPut(store, k, v) { db().then(function (d) { try { if (d) d.transaction(store, 'readwrite').objectStore(store).put(v, k); } catch (e) { } }); }
  function dbClear() { mem = {}; pageMem = {}; try { localStorage.removeItem('fd:pageMem'); } catch (e) { } db().then(function (d) { try { if (d) ['p', 'lists', 'm'].forEach(function (n) { d.transaction(n, 'readwrite').objectStore(n).clear(); }); } catch (e) { } }); }
  function listBase(url) {
    var u = url.replace(/^https?:\/\/[^/]+/, ''), m = u.match(/^([^?]*)\?(.*)$/);
    if (!m || !/\/api\/(public\/read\/)?catalogue$/.test(m[1])) return null;
    var ps = m[2].split('&').filter(function (x) { return x && !/^(offset|limit)=/.test(x); }).sort();
    var off = +((m[2].match(/(?:^|&)offset=(\d+)/) || [])[1] || 0);
    return { key: m[1] + '?' + ps.join('&'), off: off };
  }
  function getList(key) {
    if (mem[key]) return Promise.resolve(mem[key]);
    return dbGet('m', key).then(function (v) { if (v && Date.now() - v.at < LTTL) { mem[key] = v; return v; } return null; });
  }
  // salvarea listei (mii de filme) pe telefon: rar, nu dupa fiecare bucata de 50 (altfel incarcarea se ingreuna tot mai tare)
  var memT = {}, pageKey = {};
  function memSave(key, now) {
    if (now) { clearTimeout(memT[key]); delete memT[key]; if (mem[key]) dbPut('m', key, mem[key]); return; }
    if (memT[key]) return;
    memT[key] = setTimeout(function () { delete memT[key]; if (mem[key]) dbPut('m', key, mem[key]); }, loadAll ? 15000 : 3000);
  }
  // cate filme are tinute minte fiecare pagina (si dupa ce inchizi aplicatia)
  var PMK = 'fd:pageMem', pageMem = {};
  try { pageMem = JSON.parse(localStorage.getItem(PMK) || '{}') || {}; } catch (e) { pageMem = {}; }
  var pmT = null;
  function pageMemSet(p, key, n) { pageMem[p] = [key, n, Date.now()]; if (!pmT) pmT = setTimeout(function () { pmT = null; try { localStorage.setItem(PMK, JSON.stringify(pageMem)); } catch (e) { } }, 4000); }
  function memN() {
    var k = pageKey[here()], L = k && mem[k];
    if (L && L.items) return L.items.length + (L.start || 0);
    var pm = pageMem[here()];
    return pm && Date.now() - pm[2] < LTTL ? pm[1] : 0;
  }
  function memFlush() { Object.keys(memT).forEach(function (k) { memSave(k, true); }); }
  window.addEventListener('pagehide', memFlush);
  document.addEventListener('visibilitychange', function () { if (document.hidden) memFlush(); });

  // „Fără conexiune” / „Ești offline” ramas pe ecran: daca o cerere a picat o clipa (ex. cand revii in aplicatie
  // din fundal sau din imaginea mica), site-ul nu mai incearca singur. Apasam noi „Încearcă din nou” cand netul e iar ok.
  var NET_ERR = /Fără conexiune|Ești offline|Conexiune pierdută|Pagina nu s-a putut încărca|Episodul nu a putut porni|You are offline|No connection|Connection lost/i;
  var offTry = 0, offNext = 0, offPath = '', offFast = 0;
  function offlineFix() {
    if (document.hidden || !navigator.onLine || (typeof loadAll !== 'undefined' && loadAll)) return;
    var now = Date.now();
    if (location.pathname !== offPath) { offPath = location.pathname; offTry = 0; offNext = 0; }
    if (now < offNext || offTry >= 6) return;
    var bs = document.querySelectorAll('button:not(.fd-seen):not(.fd-later)'), b = null;
    for (var i = 0; i < bs.length && !b; i++) {
      if (!/^\s*(Încearcă din nou|Reîncearcă|Try again|Retry)\s*$/i.test(bs[i].textContent || '')) continue;
      for (var up = bs[i], k = 0; up && k < 4; k++, up = up.parentElement) if (NET_ERR.test(up.textContent || '')) { b = bs[i]; break; }
    }
    if (!b) return;
    offTry++; offNext = now + Math.min(30000, 1500 * Math.pow(2, offTry));
    try { window.dispatchEvent(new Event('online')); } catch (e) { }
    try { b.click(); } catch (e) { }
  }
  function offlineSoon() { offFast = Date.now() + 60000; offTry = 0; offNext = Date.now() + 800; }
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) return;
    offlineSoon();
    // playerul si site-ul isi reiau singure cererile la evenimentul „online”
    setTimeout(function () { if (navigator.onLine) try { window.dispatchEvent(new Event('online')); } catch (e) { } }, 1000);
  });
  window.addEventListener('pageshow', offlineSoon);
  window.addEventListener('online', function (e) { if (e.isTrusted) offlineSoon(); });
  setInterval(function () { if (Date.now() < offFast || (Date.now() / 1000 | 0) % 8 < 2) offlineFix(); }, 2000);
  function addToList(key, off, d) {
    var res = d && Array.isArray(d.results) ? d.results : null;
    if (!res) return;
    if (typeof d.total === 'number') { listTotal[key] = d.total; lastTotal = d.total; }
    getList(key).then(function (L) {
      var meta = {}; for (var k in d) if (k !== 'results') meta[k] = d[k];
      // alta zi = alta ordine la "Populare" (site-ul amesteca zilnic): incepem lista din nou
      // (alta zi = alta ordine la „Populare”: NU mai aruncam filmele incarcate; prima pagina noua se pune deasupra, restul raman)
      if (L && L.meta && L.meta.seed && meta.seed && L.meta.seed !== meta.seed) served = {};
      var items = L ? L.items : [], ids = {}, i, start = L && typeof L.start === 'number' ? L.start : off;
      for (i = 0; i < items.length; i++) ids[items[i].id] = 1;
      var fresh = [];
      if (off === 0 && L) {
        // prima pagina proaspata: filmele ei sus, restul cum erau; cele care nu erau deloc = NOI
        var top = {}; res.forEach(function (x) { top[x.id] = 1; if (!ids[x.id]) fresh.push(idOf(x.path) || ''); });
        // pastram doar ce era dupa prima pagina (start = de unde incepe lista tinuta minte)
        items = res.concat(items.filter(function (x) { return !top[x.id]; }));
        start = 0;
      } else if (!L || !items.length) {
        items = res.slice(); start = off;
      } else {
        res.forEach(function (x) { if (x && x.id && !ids[x.id]) { ids[x.id] = 1; items.push(x); } });
      }
      if (off === 0 && !L) start = 0;
      // fara rezumatul fiecarui film (nu apare in lista): incap de ~3 ori mai multe filme in memorie
      for (var q = 0; q < res.length; q++) if (res[q] && res[q].synopsis) delete res[q].synopsis;
      var V = { at: Date.now(), meta: meta, items: items.slice(0, 70000), start: start };
      mem[key] = V; memSave(key); if (!isEpisode(location.pathname)) { pageKey[here()] = key; pageMemSet(here(), key, items.length + (start || 0)); }
      fresh = fresh.filter(Boolean);
      if (fresh.length) { fresh.forEach(function (x) { if (!newIds[x]) { newIds[x] = 1; newCount++; } }); paintEps(); panelRefresh(); fdToast(fresh.length + (fresh.length === 1 ? ' film nou' : ' filme noi') + ' în lista asta de data trecută (au eticheta NOU).'); }
    });
  }
  var ofetch = window.fetch;
  if (ofetch) window.fetch = function (input, init) {
    var url = typeof input === 'string' ? input : (input && input.url) || '';
    var self = this, args = arguments, pr;
    var get = !(init && init.method && String(init.method).toUpperCase() !== 'GET');
    var lb = get ? listBase(url) : null;
    if (lb && libActive() && libRank && libMatches(lb.key)) {
      inflight++;
      pr = libResponse();
      pr.then(function () { inflight--; }, function () { inflight--; });
    } else if (lb) {
      inflight++;
      pr = (lb.off > 0 ? getList(lb.key) : Promise.resolve(null)).then(function (L) {
        // avem deja filmele de aici incolo: le dam pe toate deodata (o singura data pe acelasi loc, ca sa nu ramana blocat)
        var sk = lb.key + '@' + lb.off;
        var st = typeof L === 'object' && L && typeof L.start === 'number' ? L.start : 0;
        if (L && lb.off >= st && L.items.length > lb.off - st + 2 && !served[sk]) {
          served[sk] = 1;
          var o = {}; for (var k in L.meta) o[k] = L.meta[k];
          o.results = L.items.slice(lb.off - st, lb.off - st + 500); // cate 500 deodata: telefonul le deseneaza fara sa se blocheze
          if (typeof L.meta.total === 'number') lastTotal = L.meta.total;
          return new Response(JSON.stringify(o), { status: 200, headers: { 'Content-Type': 'application/json' } });
        }
        // daca pica internetul o clipa (sau site-ul e ocupat), reincercam singuri, ca lista sa nu se opreasca
        // cat timp apesi "Incarca toate": cerem cate 100 de filme deodata in loc de 24 / 50
        // (fiecare cerere spre capatul listei dureaza ~1,5 s la site, asa ca mai putine cereri = mult mai repede)
        if (loadAll && bigOk !== false && /[?&]limit=\d+/.test(url) && lb.off > 0) {
          var big = url.replace(/([?&]limit=)\d+/, '$1100');
          args = [big].concat([].slice.call(args, 1));
        }
        function tryNet(k) {
          return ofetch.apply(self, args).then(function (r) {
            if (r.status === 400 && args[0] !== url) { bigOk = false; args = [url].concat([].slice.call(args, 1)); return tryNet(k); } // site-ul nu primeste 100: inapoi la cat cerea el
            if ((r.status === 429 || r.status >= 500) && k < 5) return wait(k).then(function () { return tryNet(k + 1); });
            return r;
          }, function (e) { if (k < 5) return wait(k).then(function () { return tryNet(k + 1); }); throw e; });
        }
        function wait(k) { if (loadAll) loadAll.retry = Date.now(); return new Promise(function (ok) { setTimeout(ok, [1, 3, 6, 10, 20][k] * 1000); }); }
        return tryNet(0).then(function (r) {
          if (r.ok) r.clone().json().then(function (d) { addToList(lb.key, lb.off, d); if (loadAll && lb.off > 0) prefetch(lb.key); }, function () { });
          return r;
        });
      });
      pr.then(function () { inflight--; }, function () { inflight--; });
    } else {
      pr = ofetch.apply(this, arguments);
    }
    // pornirea episodului blocata de protectia Cloudflare a site-ului (se intampla pe unele retele, ex. date mobile):
    // spunem clar ce e, in loc de rotita care se invarte la nesfarsit
    if (/\/api\/episode\/[^/?]+\/playback/.test(url)) {
      pr.then(function (r) {
        if (r.ok) { playOk(); return; }
        if (r.status !== 403 && r.status !== 429 && r.status !== 503) return;
        r.clone().text().then(function (t) { if (/cloudflare|cf-ray|attention required|just a moment/i.test(t)) playBlocked(r.status, /just a moment|cf-chl|challenge-platform/i.test(t) && !/you have been blocked/i.test(t), url); }, function () { });
      }, function () { });
    }
    if (/\/api\/(taxonomy|categories)/.test(url)) {
      pr.then(function (r) { r.clone().json().then(learnNames, function () { }); }, function () { });
    }
    if (/\/api\//.test(url) && !/\/api\/(episode|casino|pay|push|auth|link)/.test(url)) {
      pr.then(function (r) {
        var ct = r.headers && r.headers.get && r.headers.get('content-type') || '';
        if (!/json/.test(ct)) return;
        r.clone().json().then(function (d) { learn(d, 0); learned(); }, function () { });
      }, function () { });
    }
    return pr;
  };
  function playOk() { var b = document.getElementById('fd-block'); if (b) b.remove(); }
  function playBlocked(st, challenge, url) {
    if (document.getElementById('fd-block') || !document.body) return;
    var mob = metered();
    var b = el('div', 'position:fixed;left:10px;right:10px;top:10px;z-index:2147483646;background:#2a0f17;color:#fff;border:1px solid #ff6b81;border-radius:14px;padding:12px 12px 10px;font:14px/1.35 system-ui,sans-serif;box-shadow:0 8px 28px rgba(0,0,0,.6)');
    b.id = 'fd-block';
    var bs = 'border:0;border-radius:10px;padding:8px 12px;font:700 13px system-ui,sans-serif;color:#fff;cursor:pointer;margin:8px 6px 0 0;';
    b.innerHTML = challenge
      ? '<b>🛡 Site-ul cere o verificare</b><br>freedrama.ai vrea să confirme că ești om înainte să pornească episodul (protecția Cloudflare a site-ului). Apasă „Verifică”, fă tu verificarea pe pagina site-ului, apoi apasă Înapoi.' +
        '<br><button data-b="check" style="' + bs + 'background:#7c4dff">🛡 Verifică</button><button data-b="retry" style="' + bs + 'background:#4b3f8f">↻ Reîncearcă</button><button data-b="x" style="' + bs + 'background:#333">✕</button>'
      : '<b>⛔ Site-ul nu pornește episodul pe rețeaua asta</b><br>freedrama.ai a blocat cererea de redare (eroare ' + st + ' de la protecția Cloudflare a site-ului). Nu e de la aplicație și nici de la telefon.' +
        (mob ? ' Pe <b>date mobile</b> se întâmplă când site-ul blochează adresa de internet a operatorului (o folosesc mulți oameni deodată). Pe <b>Wi-Fi</b> merge; pe date mobile încearcă din nou peste câteva minute.' : ' Încearcă din nou peste câteva minute sau pe altă rețea (Wi-Fi / date mobile).') +
        '<br><button data-b="retry" style="' + bs + 'background:#7c4dff">↻ Reîncearcă</button><button data-b="x" style="' + bs + 'background:#333">✕</button>';
    b.addEventListener('click', function (e) {
      var k = e.target && e.target.getAttribute && e.target.getAttribute('data-b'); if (!k) return;
      e.preventDefault(); e.stopPropagation();
      if (k === 'x') b.remove();
      else if (k === 'retry') location.reload();
      else if (k === 'check') location.href = url;
    }, true);
    document.body.appendChild(b);
  }
  // „Încarcă toate”: cat timp site-ul deseneaza ce are, noi aducem deja urmatoarele bucati (cate 100) in memorie;
  // site-ul le primeste apoi pe loc, cate 500 deodata = mult mai putine cereri si mai putine redesenari ale paginii
  var pfBusy = false;
  function prefetch(key) {
    if (pfBusy || !loadAll || metered()) return;
    var L0 = loadAll; pfBusy = true;
    (function next() {
      if (loadAll !== L0) { pfBusy = false; return; }
      getList(key).then(function (M) {
        if (!M || loadAll !== L0) { pfBusy = false; return; }
        var have = (M.start || 0) + M.items.length, tot = listTotal[key] || 0, lim = bigOk === false ? 50 : 100;
        if ((tot && have >= tot) || have - nCards() > 1500 || (L0.goal && have >= L0.goal)) { pfBusy = false; return; }
        ofetch.call(window, key + (key.indexOf('?') < 0 ? '?' : '&') + 'limit=' + lim + '&offset=' + have, { credentials: 'include', headers: { Accept: 'application/json' } })
          .then(function (r) { if (r.status === 400 && lim === 100) bigOk = false; return r.ok ? r.json() : null; }, function () { return null; })
          .then(function (d) {
            if (!d || !Array.isArray(d.results) || !d.results.length) { pfBusy = false; return; }
            learn(d, 0);
            addToList(key, have, d);
            setTimeout(next, 30);
          });
      }, function () { pfBusy = false; });
    })();
  }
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
        var ht = parts[j].match(/"?hot"?\s*:\s*(true|false|!0|!1)/), hh = parts[j].match(/"?heat"?\s*:\s*(\d)/);
        if (pid && ht) { var hv = /true|!0/.test(ht[1]) ? (hh ? +hh[1] : 1) : 0; if ((hotIds[pid] || 0) !== hv) { if (hv) hotIds[pid] = hv; else delete hotIds[pid]; epsDirty = true; hotSave(); } }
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
    // vorbit in engleza / romana, sau subtitrare separata (o poti avea in romana)
    return /(^|,)(en|ro)(,|\||$)/.test(l) || /\|soft$/.test(l);
  }
  // nu se poate intelege: alta limba si subtitrarea e scrisa direct in video (nu poate fi tradusa)
  function noRo(id) { var l = langs[id]; return !!l && /\|burned_in$/.test(l) && !/(^|,)(en|ro)(,|\|)/.test(l); }
  // eticheta de pe poster: 🔊 limba vorbita · 💬 subtitrarea (separata = text pe care il alegi in player; in imagine = scrisa in video)
  var LNAME = { en: 'EN', ro: 'RO' };
  function langInfo(id) {
    var l = langs[id];
    if (!l) return null;
    var parts = l.split('|'), codes = parts[0].split(',').filter(Boolean), sub = parts[1] || '';
    var hasRo = codes.indexOf('ro') >= 0, hasEn = codes.indexOf('en') >= 0;
    var audio = hasRo && hasEn ? 'RO/EN' : hasRo ? 'RO' : hasEn ? 'EN' : (codes[0] || '?').toUpperCase();
    var subT = sub === 'soft' ? 'sub EN' : sub === 'burned_in' ? 'sub în imagine' : '';
    var ok = hasRo || hasEn, soft = sub === 'soft';
    return {
      t: (ok || soft ? '' : '🚫 ') + '🔊 ' + audio + (subT ? ' · 💬 ' + subT : ''),
      bg: ok ? 'rgba(27,143,76,.95)' : soft ? 'rgba(37,99,235,.95)' : '#e53935'
    };
  }
  function langButton() { panelRefresh(); }
  // ---------------------------------------------------------- 5. sortare dupa numarul de episoade
  // Doar ordinea de pe ecran (CSS "order" in grila site-ului): pagina lor ramane neatinsa, iar filmele noi
  // incarcate la derulare intra si ele la locul lor.
  var SK = 'fd:sortEps';
  // standard: dupa vechimea pe platforma (cele mai noi intai); „Ordinea site-ului” se tine minte ca 'site'
  function sortMode() { try { var v = localStorage.getItem(SK); return v === null ? 'new' : v === 'site' ? '' : v; } catch (e) { return ''; } }
  // ordinea se calculeaza doar la comanda (cand alegi sortarea / „Ordonează din nou”) si cand deschizi o lista;
  // apoi ramane fixa: filmele incarcate mai tarziu se pun la coada, in ordinea in care vin, fara sa le mute pe celelalte
  var sortFzs = {}, curFz = null;
  function sortFzGet(m) {
    var k = here() + '|' + m, f = sortFzs[k];
    if (!f) f = sortFzs[k] = { m: m, ord: {}, seq: 0, at: Date.now(), live: true, cmd: false, ranked: false };
    return f;
  }
  function sortCommand() { var m = sortMode(); delete sortFzs[here() + '|' + m]; if (m) sortFzGet(m).cmd = true; }
  // filtru dupa numarul de episoade: [de la, pana la] (0 = fara limita)
  var EPK = 'fd:epRange';
  function epRange() { try { var v = JSON.parse(localStorage.getItem(EPK) || 'null'); if (v && (v[0] || v[1])) return v; } catch (e) { } return null; }
  function epOk(n, r) { if (!r || !n) return true; return (!r[0] || n >= r[0]) && (!r[1] || n <= r[1]); }
  function epLabel(r) { return !r ? '' : r[0] && r[1] ? r[0] + '–' + r[1] + ' ep.' : r[0] ? 'min. ' + r[0] + ' ep.' : 'max. ' + r[1] + ' ep.'; }
  function sortButton() { panelRefresh(); }
  // sortarea "Noi": ordinea "cele mai noi" a site-ului, pentru sectiunea curenta (o cerere, tinuta minte 10 min)
  // site-ul da cel mult 50 de filme pe cerere: citim ordinea "cele mai noi" a sectiunii bucata cu bucata (3 deodata),
  // pana am gasit locul fiecarui film de pe ecran (sau pana la capatul listei)
  var newRank = {}, newRankKey = '', newRankBusy = false, newRankOff = 0, newRankTot = 0, newRankAt = 0, newRankMsgAt = 0;
  function sectionQuery(key) {
    if (!key || key === 'all') return '';
    var p = key.split(':'), v = encodeURIComponent(p.slice(1).join(':'));
    if (p[0] === 'cat') return '&category=' + v;
    if (p[0] === 'app') return '&provider=' + v;
    if (p[0] === 'sp') return '&mark=' + (v === '18-plus' ? 'porn' : v);
    return '';
  }
  function onNewPage() { return /\/new\/?$/.test(location.pathname); } // pagina "Aparitii noi" a site-ului e deja in ordinea asta
  function unranked() { var ids = listIds(), n = 0; for (var k in ids) if (!newRank[k]) n++; return n; }
  // ordinea aflata ramane tinuta minte (si cand te intorci din film / se reincarca pagina): lista nu se mai rearanjeaza
  var NRK = 'fd:newRank';
  function newRankSave() { try { if (Object.keys(newRank).length < 25000) sessionStorage.setItem(NRK, JSON.stringify({ k: newRankKey, at: newRankAt, off: newRankOff, tot: newRankTot, r: newRank })); } catch (e) { } }
  function newRankLoad(key) {
    try { var o = JSON.parse(sessionStorage.getItem(NRK) || 'null'); if (o && o.k === key && Date.now() - o.at < 30 * 60 * 1000) { newRank = o.r || {}; newRankKey = key; newRankAt = o.at; newRankOff = o.off || 0; newRankTot = o.tot || 0; return true; } } catch (e) { }
    return false;
  }
  function loadNewRank() {
    var key = keyOfPath(location.pathname) || 'all';
    if (newRankKey !== key && newRankLoad(key)) { }
    else if (newRankKey !== key || Date.now() - newRankAt > 30 * 60 * 1000) { newRank = {}; newRankKey = key; newRankOff = 0; newRankTot = 0; newRankAt = Date.now(); }
    if (newRankBusy || onNewPage()) return;
    if (newRankOff && !unranked()) return;
    var cap = metered() ? 3000 : 40000; // pe date mobile: mai putin
    if ((newRankTot && newRankOff >= newRankTot) || newRankOff >= cap) return;
    newRankBusy = true;
    var K = key, alive = 0, pages = 0, t0 = Date.now();
    function finish() {
      if (--alive > 0) return;
      newRankBusy = false; newRankSave(); paintEps();
      if (Date.now() - t0 > 2500 && !isEpisode(location.pathname) && !ovKind) fdToast('Ordonat după cele mai noi (' + fmt(Math.min(newRankOff, newRankTot || newRankOff)) + (newRankTot ? ' / ' + fmt(newRankTot) : '') + ').');
      if (ovKind && sortMode() === 'new' && document.getElementById('fd-ov') && document.getElementById('fd-ov').style.display !== 'none') ovShow(ovKind);
    }
    function worker() {
      if (newRankKey !== K || sortMode() !== 'new' || (newRankTot && newRankOff >= newRankTot) || newRankOff >= cap || (pages && !unranked())) return finish();
      var off = newRankOff; newRankOff += 50;
      ofetch.call(window, '/api/catalogue?sort=new&limit=50&offset=' + off + sectionQuery(K), { credentials: 'include', headers: { Accept: 'application/json' } })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (d) {
          if (!d || newRankKey !== K) return finish();
          if (typeof d.total === 'number') newRankTot = d.total;
          var res = d.results || [];
          res.forEach(function (x, i) { var id = idOf(x.path); if (id && !newRank[id]) newRank[id] = off + i + 1; });
          learn(d, 0);
          if (!res.length) { newRankTot = newRankTot || off; return finish(); }
          if (++pages % 6 === 0) {
            if (!isEpisode(location.pathname)) paintEps();
            if (Date.now() - newRankMsgAt > 2500 && !isEpisode(location.pathname) && !ovKind) { newRankMsgAt = Date.now(); fdToast('⏳ Ordonez după cele mai noi: ' + fmt(newRankOff) + (newRankTot ? ' / ' + fmt(newRankTot) : '') + '…', 2500); }
          }
          worker();
        }, finish);
    }
    for (var w = 0, nw = metered() ? 1 : 3; w < nw; w++) { alive++; worker(); }
  }
  var azRank = {}, azN = -1;
  function sortCard(li, n, id) {
    var m = sortMode();
    if (!li || !li.parentElement) return;
    var disp = li.parentElement.__fdDisp || (li.parentElement.__fdDisp = getComputedStyle(li.parentElement).display);
    if (!/grid|flex/.test(disp)) return;
    var o = '';
    if (m === 'desc') o = String(-(n || 0));
    else if (m === 'asc') o = String(n || 99999);              // fara numar: la final
    else if (m === 'new') o = onNewPage() ? '' : String(newRank[id] || 999999);
    else if (m === 'az') o = String(azRank[id] || 99999);
    var f = curFz;
    if (f && o !== '') {
      if (f.live) { if (!/^(999999|99999|0)$/.test(o)) f.ord[id] = o; }
      else { if (f.ord[id] == null) { f.ord[id] = String(1000000 + (++f.seq)); } o = f.ord[id]; }
    }
    if (li.style.order !== o) li.style.order = o;
  }
  // titlul complet pe poster (site-ul il taie cu "…")
  function fullTitles() {
    if (document.getElementById('fd-css')) return;
    var st = document.createElement('style');
    st.id = 'fd-css';
    st.textContent = 'a[href*="/show/"] [class*="_title_"], article [class*="_title_"]{-webkit-line-clamp:unset!important;line-clamp:unset!important;' +
      'max-height:none!important;overflow:visible!important;text-overflow:clip!important;white-space:normal!important;display:block!important}' +
      // listele lungi: telefonul deseneaza doar filmele de pe ecran (cele de departe nu mai consuma)
      '[class*="_grid_"]>li{content-visibility:auto;contain-intrinsic-size:auto 300px}';
    (document.head || document.documentElement).appendChild(st);
  }
  // ---------------------------------------------------------- 6. filme vazute: buton pe fiecare poster
  var VK = 'fd:seen';
  function seenMap() { try { return JSON.parse(localStorage.getItem(VK) || '{}') || {}; } catch (e) { return {}; } }
  var seen = seenMap();
  function saveSeen() { try { localStorage.setItem(VK, JSON.stringify(seen)); } catch (e) { } }
  // filmele HOT (site-ul le pune flacari pe poster: hot + heat 1-3)
  var HK = 'fd:hotIds', hotIds = {};
  try { hotIds = JSON.parse(localStorage.getItem(HK) || '{}') || {}; } catch (e) { hotIds = {}; }
  // HOT pus / scos de mana: cele puse de tine raman, cele scoase nu mai revin cand se ia lista proaspata de la site
  var hotMine = {}, hotOff = {};
  try { hotMine = JSON.parse(localStorage.getItem('fd:hotMine') || '{}') || {}; hotOff = JSON.parse(localStorage.getItem('fd:hotOff') || '{}') || {}; } catch (e) { }
  function isHot(id) { return !!(id && (hotMine[id] || hotIds[id]) && !hotOff[id]); }
  function hotMineSave() { try { localStorage.setItem('fd:hotMine', JSON.stringify(hotMine)); localStorage.setItem('fd:hotOff', JSON.stringify(hotOff)); } catch (e) { } }
  function hotSetMine(id, on) {
    if (on) { delete hotOff[id]; hotMine[id] = Date.now(); if (!hotInfo[id] || !hotInfo[id].img) { var ci = cardInfo(id); hotInfo[id] = { t: ci.t, img: ci.img, e: ci.e, ro: 1 }; hotInfoSave(); } }
    else { delete hotMine[id]; if (hotIds[id]) hotOff[id] = Date.now(); }
    hotMineSave();
  }
  function hotToggle(id) {
    var on = !isHot(id); hotSetMine(id, on);
    fdToast(on ? '🔥 Pus la HOT.' : 'Scos din HOT.');
    paintEps(); panelRefresh();
    if (document.getElementById('fd-ov') && ovKind) ovShow(ovKind);
  }
  function onlyHot() { try { return localStorage.getItem('fd:onlyHot') === '1'; } catch (e) { return false; } }
  var hotT = null;
  function hotSave() { if (!hotT) hotT = setTimeout(function () { hotT = null; try { localStorage.setItem(HK, JSON.stringify(hotIds)); } catch (e) { } }, 6000); }
  // filmele marcate „văzut” dispar de peste tot (liste, categorii, cautare, biblioteca, „Mai tarziu”, HOT): raman doar in „Văzute”
  function showSeen() { return false; }
  function seenButton() { panelRefresh(); }
  // titlu + poza pentru lista „Văzute” (ca s-o poti deschide si revedea un film)
  var SIK = 'fd:seenInfo', seenInfo = {};
  try { seenInfo = JSON.parse(localStorage.getItem(SIK) || '{}') || {}; } catch (e) { seenInfo = {}; }
  function seenInfoSave() { try { localStorage.setItem(SIK, JSON.stringify(seenInfo)); } catch (e) { } }
  // ---------- selectarea mai multor filme: le atingi, apoi le pui deodata in „Mai tarziu” / „Vazute”
  var selMode = false, sel = {};
  function selCount() { return Object.keys(sel).length; }
  function selStart() { selMode = true; sel = {}; document.documentElement.classList.add('fd-sel'); selBar(); selPaint(); fdToast('Atinge filmele pe care le vrei, apoi alege jos ce faci cu ele.'); }
  function selStop() { selMode = false; sel = {}; document.documentElement.classList.remove('fd-sel'); var b = document.getElementById('fd-selbar'); if (b) b.remove(); selPaint(); }
  function selPaint() {
    var as = document.querySelectorAll('a[href*="/show/"]');
    for (var i = 0; i < as.length; i++) {
      if (as[i].closest('#fd-ov,#fd-panel')) continue;
      var h = as[i].getAttribute('href') || ''; if (/\/show\/[^/]+\/\d+/.test(h)) continue;
      var li = as[i].closest('li') || as[i].closest('article'); if (!li) continue;
      var on = selMode && !!sel[idOf(h)];
      if (li.classList.contains('fd-picked') !== on) li.classList.toggle('fd-picked', on);
    }
  }
  function selBar() {
    var b = document.getElementById('fd-selbar');
    if (!selMode) { if (b) b.remove(); return; }
    if (!b) {
      b = document.createElement('div'); b.id = 'fd-selbar';
      b.style.cssText = 'position:fixed;left:50%;transform:translateX(-50%);bottom:14px;z-index:2147483600;display:flex;flex-wrap:wrap;gap:6px;align-items:center;justify-content:center;max-width:calc(100vw - 24px);' +
        'background:rgba(20,16,40,.96);border:1px solid rgba(155,123,255,.6);border-radius:16px;padding:8px 10px;box-shadow:0 6px 24px rgba(0,0,0,.6);font:600 13px system-ui,sans-serif;color:#fff';
      document.body.appendChild(b);
    }
    var n = selCount(), bs = 'border:0;border-radius:12px;padding:8px 11px;font:700 13px system-ui,sans-serif;color:#fff;cursor:pointer;';
    b.innerHTML = '<span style="margin:0 4px">☑ ' + n + ' selectate</span>' +
      '<button data-sel="later" style="' + bs + 'background:' + (n ? '#f59e0b' : '#555') + '">🔖 Mai târziu</button>' +
      '<button data-sel="seen" style="' + bs + 'background:' + (n ? '#2ea05a' : '#555') + '">👁 Văzute</button>' +
      '<button data-sel="hot" style="' + bs + 'background:' + (n ? '#ea580c' : '#555') + '">🔥 HOT</button>' +
      '<button data-sel="unhot" style="' + bs + 'background:' + (n ? '#7a3b1d' : '#555') + '">Scoate din HOT</button>' +
      '<button data-sel="all" style="' + bs + 'background:#4b3f8f">Toate de pe ecran</button>' +
      (n ? '<button data-sel="none" style="' + bs + 'background:#4b3f8f">Niciunul</button>' : '') +
      '<button data-sel="stop" style="' + bs + 'background:#333">✕ Gata</button>';
  }
  function selAct(a) {
    var ids = Object.keys(sel);
    if (a === 'stop') return selStop();
    if (a === 'none') { sel = {}; selBar(); return selPaint(); }
    if (a === 'all') { var o = listIds(); for (var k in o) sel[k] = 1; selBar(); return selPaint(); }
    if (!ids.length) return fdToast('Atinge întâi filmele pe care le vrei.');
    if (a === 'later') {
      var l = laterGet(), have = {}, added = 0;
      l.forEach(function (x) { have[x.id] = 1; });
      ids.forEach(function (id) { if (!have[id]) { l.unshift(cardInfo(id)); added++; } });
      laterSet(l); fdToast('🔖 ' + added + ' filme puse la „Mai târziu” (' + l.length + ' în total).');
    } else if (a === 'seen') {
      ids.forEach(function (id) { if (!seen[id]) { seen[id] = Date.now(); try { var ci = cardInfo(id); if (ci.img || ci.t !== id) seenInfo[id] = { t: ci.t, img: ci.img, e: ci.e }; } catch (e) { } } });
      saveSeen(); seenInfoSave(); fdToast('👁 ' + ids.length + ' filme puse la „Văzute”.');
    } else if (a === 'hot' || a === 'unhot') {
      ids.forEach(function (id) { hotSetMine(id, a === 'hot'); });
      fdToast(a === 'hot' ? '🔥 ' + ids.length + ' filme puse la HOT.' : ids.length + ' filme scoase din HOT.');
    }
    selStop(); paintEps(); panelRefresh();
  }
  window.addEventListener('click', function (e) {
    var sb = e.target && e.target.closest && e.target.closest('#fd-selbar [data-sel]');
    if (sb) { e.preventDefault(); e.stopPropagation(); return selAct(sb.getAttribute('data-sel')); }
    if (!selMode || !e.target || !e.target.closest) return;
    if (e.target.closest('#fd-selbar,#fd-panel,#fd-tab,#fd-ov,.fd-seen,.fd-later,.fd-hot')) return;
    var li = e.target.closest('li,article'), a = e.target.closest('a[href*="/show/"]') || (li && li.querySelector('a[href*="/show/"]'));
    if (!a || a.closest('#fd-ov')) return;
    var id = idOf(a.getAttribute('href')); if (!id) return;
    e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
    if (sel[id]) delete sel[id]; else sel[id] = 1;
    selPaint(); selBar();
  }, true);
  ['pointerdown', 'mousedown', 'pointerup', 'mouseup'].forEach(function (t) {
    window.addEventListener(t, function (e) { if (selMode && e.target && e.target.closest && e.target.closest('a[href*="/show/"]') && !e.target.closest('#fd-ov,#fd-panel,.fd-seen,.fd-later,.fd-hot')) e.stopPropagation(); }, true);
  });
  function toggleSeen(id, on) {
    if (on === undefined) on = !seen[id];
    if (!on) { delete seen[id]; delete seenInfo[id]; }
    else { seen[id] = Date.now(); try { var ci = cardInfo(id); if (ci.img || ci.t !== id) seenInfo[id] = { t: ci.t, img: ci.img, e: ci.e }; } catch (e) { } }
    saveSeen(); seenInfoSave(); seenButton(); paintEps();
    if (document.getElementById('fd-ov') && ovKind) ovShow(ovKind);
  }
  // butonul nostru de sub mouse / deget, chiar daca site-ul a pus ceva peste el (cardul marit la trecerea cu mouse-ul)
  function hitBtn(e, sel) {
    var b = e.target && e.target.closest && e.target.closest(sel);
    if (b || e.clientX == null || !document.elementsFromPoint) return b;
    var l = document.elementsFromPoint(e.clientX, e.clientY);
    for (var i = 0; i < l.length && i < 12; i++) if (l[i].closest && (b = l[i].closest(sel))) return b;
    return null;
  }
  // un singur ascultator: butoanele "Vazut" stau peste linkul filmului, deci oprim deschiderea filmului
  window.addEventListener('click', function (e) {
    var b = hitBtn(e, '.fd-seen');
    if (!b) return;
    e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
    toggleSeen(b.getAttribute('data-id'));
  }, true);
  ['pointerdown', 'mousedown', 'touchstart', 'pointerup', 'mouseup', 'touchend'].forEach(function (t) {
    window.addEventListener(t, function (e) { if (hitBtn(e, '.fd-seen')) { e.stopPropagation(); if (t !== 'touchstart' && t !== 'touchend') e.preventDefault(); } }, true);
  });

  var hpAt = 0;
  function hidePromos() {
    if (!layoutId()) return; // "ca pe site": nu ascundem nimic
    var hpNow = Date.now(); if (hpNow - hpAt < (loadAll ? 5000 : 800)) return; hpAt = hpNow;
    var ov = document.querySelector('[class*="_overlayLayer_"]');
    if (!ov) return;
    for (var i = 0; i < ov.children.length; i++) {
      var c = ov.children[i];
      if (c.tagName === 'NAV' || c.querySelector('nav') || c.id && /^fd-/.test(c.id)) continue;
      var r = c.getBoundingClientRect();
      if (r.width > 0 && r.width < 120 && c.style.display !== 'none') c.style.display = 'none'; // coloana cu cupa / roata / telegram
    }
  }
  var boxPos = {};
  // iconite desenate (nu emoji): ochi, bifa, semn de carte
  var IC = function (d, fill) { return '<svg width="16" height="16" viewBox="0 0 24 24" fill="' + (fill ? 'currentColor' : 'none') + '" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="display:block;margin:auto;pointer-events:none">' + d + '</svg>'; };
  var IC_EYE = IC('<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>');
  var IC_OK = IC('<path d="M20 6L9 17l-5-5"/>');
  // „Mai târziu”: acelasi 🔖 ca in meniu (semnul de carte alb nu se recunostea)
  var IC_BM = '<span style="font-size:15px;line-height:1">🔖</span>', IC_BM_ON = IC_BM;
  var missEps = 0, epsFixed = {}, epsToast = 0, fixErr = '', fixBusy = false, libMerged = -1;
  var nwSig = '';
  function newPageDates() {
    if (!onNewPage() || ovKind) return;
    var ids = [], seenI = {};
    document.querySelectorAll('ul[class*="_grid_"] > li a[href*="/show/"]').forEach(function (a) { var id = idOf(a.getAttribute('href') || ''); if (id && !seenI[id] && !/\/show\/[^/]+\/\d+/.test(a.getAttribute('href'))) { seenI[id] = 1; ids.push(id); } });
    var sig = ids.slice(0, 60).join(',');
    if (!ids.length || sig === nwSig) return;
    nwSig = sig; dateWalk(ids, function () { paintEps(); });
  }
  function paintEps() {
    try { setTimeout(newPageDates, 0); } catch (e) { }
    missEps = 0;
    hidePromos();
    langButton();
    sortButton();
    seenButton();
    var as = document.querySelectorAll('a[href*="/show/"]'), only = onlyEnRo(), showS = showSeen();
    var sm = sortMode();
    if (sm === 'az' && as.length !== azN) {
      azN = as.length;
      var tl = [];
      for (var k = 0; k < as.length; k++) { var t0 = (as[k].querySelector('[class*="_title_"]') || as[k]).textContent.trim(); tl.push([idOf(as[k].getAttribute('href')), t0]); }
      tl.sort(function (x, y) { return x[1].localeCompare(y[1], 'ro', { sensitivity: 'base' }); });
      azRank = {}; tl.forEach(function (x, i) { if (!azRank[x[0]]) azRank[x[0]] = i + 1; });
    }
    var epi = isEpisode(location.pathname);
    try { npgBar(); } catch (e) { }
    curFz = sm && !epi ? sortFzGet(sm) : null;
    if (curFz && curFz.live) {
      // pe prima pagina (toate filmele) „cele mai noi” cere zeci de mii de filme: doar la comanda (deschide „Apariții noi”)
      if (sm === 'new' && !curFz.cmd && (keyOfPath(location.pathname) || 'all') === 'all' && !onNewPage()) curFz.live = false;
      else if (sm === 'new' && !onNewPage()) { if (!curFz.ranked && (curFz.cmd || !metered())) { curFz.ranked = true; loadNewRank(); } } // pe date mobile: doar cand apesi tu
      if (curFz.live && Date.now() - curFz.at > 4000 && !(sm === 'new' && newRankBusy)) {
        curFz.live = false;
        if (sm === 'new' && unranked() && !newRankBusy && !(newRankTot && newRankOff >= newRankTot)) { } // ce n-a gasit pana aici ramane la coada
      }
      if (curFz.live) setTimeout(function () { if (curFz && curFz.live) paintEps(); }, 1500);
    }
    if (selMode) selPaint();
    // cu o sortare aleasa, ordinea se schimba cand se mai incarca filme: filmul de la mijlocul ecranului ramane pe loc
    var anc = null, ancTop = 0;
    // (si oprim ancorarea browserului: cu ordinea schimbata, Chrome se agata de capatul listei, ramane jos
    // si site-ul incarca la nesfarsit filme, iar pagina fuge de filmul la care erai)
    var scO = scroller(), ovA = sm && !isEpisode(location.pathname) ? 'none' : '';
    if (scO && scO.style.overflowAnchor !== ovA) scO.style.overflowAnchor = ovA;
    if (document.documentElement.style.overflowAnchor !== ovA) document.documentElement.style.overflowAnchor = ovA;
    if (sm && !isEpisode(location.pathname)) {
      var ce = document.elementFromPoint(innerWidth / 2, innerHeight / 2);
      anc = ce && ce.closest && ce.closest('ul[class*="_grid_"] > li');
      if (anc) { ancTop = anc.getBoundingClientRect().top; var ancO = anc.style.order; }
    }
    // setarile citite o singura data (nu pentru fiecare din miile de filme)
    var ohOn = onlyHot(), libOn = !!(libRank && libActive()), epR = epRange(), epRK = epR ? epR.join('-') : '';
    for (var i = 0; i < as.length; i++) {
      var a = as[i], href = a.getAttribute('href') || '';
      if (a.__fdOv === undefined) a.__fdOv = a.closest('#fd-ov') ? 1 : 2;
      if (a.__fdOv === 1) continue; // listele noastre (Mai tarziu / HOT): le desenam singuri
      if (a.__fdHref !== href) { a.__fdHref = href; a.__fdId = idOf(href); a.__fdKey = null; a.__fdHotChk = 0; a.__fdList = !/\/show\/[^/]+\/\d+/.test(href); } // site-ul poate refolosi cardul pentru alt film
      var id = a.__fdId;
      if (id && !eps[id]) { var t8 = (id.match(/([0-9a-f]{8})$/i) || [])[1]; if (t8 && eps8[t8.toLowerCase()]) eps[id] = eps8[t8.toLowerCase()]; }
      if (!eps[id] && id && a.__fdList) missEps++;
      // flacarile puse de site pe poster = film HOT (si pentru prima pagina, venita direct in pagina)
      if (id && !hotIds[id] && !a.__fdHotChk) { a.__fdHotChk = 1; var li9 = a.closest('li'); if (li9 && li9.querySelector('[class*="_heat_"]')) { hotIds[id] = li9.querySelectorAll('[class*="_heat_"] svg').length || 1; hotSave(); if (!hotInfo[id]) { hotInfo[id] = cardInfo(id); hotInfo[id].ro = 1; hotInfoSave(); } } }
      // cardul e deja desenat cu exact aceleasi date: sarim (altfel, la mii de filme, fiecare bucata noua le rescria pe toate)
      var lr = libOn ? libRank[id] || 0 : -1;
      var oh = ohOn && lr < 0, key = ageLabel(id) + '|' + lr + '|' + sm + only + showS + (oh ? 'H' + (hotIds[id] || 0) : '') + (isHot(id) ? 'h' : '') + '|' + (eps[id] || '') + '|' + (langs[id] || '') + '|' + (seen[id] ? 1 : 0) + (newIds[id] ? 1 : 0) + (laterIds[id] ? 1 : 0) + '|' + (sm === 'az' ? azRank[id] : sm === 'new' ? newRank[id] : '') + '|' + epRK + (curFz && curFz.live ? 'L' : '');
      // sarim doar daca eticheta e inca la locul ei (site-ul poate redesena poza)
      if (a.__fdKey === key && a.__fdBox && a.__fdBox.isConnected && (!eps[id] || (a.__fdEpEl && a.__fdEpEl.parentNode === a.__fdBox))) continue;
      var isList = !/\/show\/[^/]+\/\d+/.test(href); // link spre film (nu spre un episod)
      // ascunse: filmele in alte limbi ("Doar EN / RO") si cele marcate "Vazut" (daca nu le vrei vazute)
      var cardEl = a.closest('li') || a.closest('[class*="_cell_"]') || a.closest('article') || a; // in cautare cardul e intr-o celula (cu „N versiuni” langa el)
      var hide = isList && (lr === 0 || (only && !okLang(id)) || (seen[id] && !showS) || (oh && !isHot(id)) || (epR && !epOk(eps[id], epR)));
      if (hide) { if (cardEl.style.display !== 'none') { cardEl.style.display = 'none'; cardEl.setAttribute('data-fd-hid', '1'); } }
      else if (cardEl.getAttribute('data-fd-hid')) { cardEl.style.display = ''; cardEl.removeAttribute('data-fd-hid'); }
      cardEl.style.opacity = isList && seen[id] && showS ? '.55' : '';
      // tot titlul si la atingere lunga / mouse deasupra
      var tEl = a.querySelector('[class*="_title_"]') || a;
      if (tEl.textContent && !a.title) a.title = tEl.textContent.trim();
      var n = eps[id];
      if (lr > 0) { var li0 = a.closest('li'); if (li0 && li0.style.order !== String(lr)) li0.style.order = String(lr); }
      else if (a.closest('li')) sortCard(a.closest('li'), n, id);
      if (!isList && a.querySelector('img') === null) continue;
      // poza poate fi in link sau langa el, in acelasi card (la freedrama linkul e un strat peste card)
      // posterul, nu iconita aplicatiei de langa titlu (in cautare linkul contine doar titlul cu iconita)
      var posterImg = function (el) { var l = el.querySelectorAll('img'); for (var q = 0; q < l.length; q++) { var c = String(l[q].className || ''); if (/_icon_|_app_/.test(c) || l[q].closest('[class*="_title_"]')) continue; return l[q]; } return null; };
      var img = posterImg(a) || a.querySelector('[style*="background"]'), card = a;
      for (var up = 0; !img && up < 4 && card.parentElement; up++) {
        card = card.parentElement;
        img = posterImg(card);
        if (card.querySelectorAll('a[href*="/show/"]').length > 1) { img = null; break; } // am iesit din card
      }
      if (!img) continue; // poza nu e inca pusa de site: incercam din nou la urmatoarea trecere
      var box = img.parentElement;
      a.__fdBox = box; a.__fdKey = key; // desenat: data viitoare il sarim (pana se schimba ceva la el)
      // pozitia cutiei pozei: o aflam o singura data pe fel de cutie (citirea stilului la fiecare film forta telefonul sa recalculeze toata pagina)
      var bk = box.className || box.tagName, bp = boxPos[bk];
      if (bp === undefined) bp = boxPos[bk] = getComputedStyle(box).position;
      if (bp === 'static' && box.style.position !== 'relative') box.style.position = 'relative';
      if (n) {
        var b = box.querySelector(':scope > .fd-ep');
        if (!b) {
          b = document.createElement('span');
          b.className = 'fd-ep';
          // bine vizibil pe orice poza: galben puternic, scris negru ingrosat, cu contur si umbra
          b.style.cssText = 'position:absolute;right:6px;top:6px;z-index:30;background:#ffd400;color:#111;font:800 13px/1.15 system-ui,sans-serif;padding:3px 8px;' +
            'border-radius:8px;border:1.5px solid #111;box-shadow:0 2px 8px rgba(0,0,0,.7);pointer-events:none;white-space:nowrap;letter-spacing:.2px';
          box.appendChild(b);
        }
        a.__fdEpEl = b;
        // in cautare site-ul pune sus „N versiuni” / HOT: coboram eticheta noastra sub ele
        var cell0 = a.closest('[class*="_cell_"]'), pill0 = cell0 && cell0.querySelector('[class*="_artPill_"]:not([data-tone="soon"])');
        var epTop = pill0 ? '54px' : '6px'; if (b.style.top !== epTop) b.style.top = epTop;
        box.__fdPill = !!pill0;
        var txt = n + ' EP';
        if (b.textContent !== txt) b.textContent = txt;
      }
      // eticheta limbii (din datele site-ului): ce limba se vorbeste si ce subtitrare are, inainte sa deschizi filmul
      var oldRb = box.querySelector(':scope > .fd-noro'); if (oldRb) oldRb.remove();
      var li = id ? langInfo(id) : null, lgb = box.querySelector(':scope > .fd-lang');
      if (li) {
        if (!lgb) {
          lgb = document.createElement('span');
          lgb.className = 'fd-lang';
          lgb.style.cssText = 'position:absolute;left:6px;top:58px;z-index:30;color:#fff;font:800 11px/1.2 system-ui,sans-serif;padding:2px 7px;border-radius:7px;border:1.5px solid #111;pointer-events:none;white-space:nowrap;box-shadow:0 1px 5px rgba(0,0,0,.6)';
          box.appendChild(lgb);
        }
        if (lgb.textContent !== li.t) { lgb.textContent = li.t; lgb.style.background = li.bg; }
        var lgTop = box.__fdPill ? '88px' : ''; if (lgb.style.top !== lgTop) lgb.style.top = lgTop || '58px';
      } else if (lgb) lgb.remove();
      // eticheta NOU: aparut de la ultima ta vizita
      var nb = box.querySelector(':scope > .fd-new'), age = isList && id ? ageLabel(id) : '';
      if (isList && (newIds[id] || age)) {
        if (nb && nb.textContent !== (age || 'NOU')) nb.textContent = age || 'NOU';
        if (!nb) {
          nb = document.createElement('span');
          nb.className = 'fd-new';
          nb.textContent = age || 'NOU';
          nb.style.cssText = 'position:absolute;left:6px;top:34px;z-index:30;background:#2bb36b;color:#fff;font:800 10px system-ui,sans-serif;padding:2px 6px;border-radius:6px;pointer-events:none';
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
          sb.style.cssText = 'position:absolute;right:6px;bottom:6px;z-index:30;width:32px;height:32px;padding:0;border-radius:50%;' +
            'border:2px solid rgba(255,255,255,.85);font-size:16px;line-height:1;cursor:pointer;box-shadow:0 1px 6px rgba(0,0,0,.6);pointer-events:auto';
          box.appendChild(sb);
        }
        sb.setAttribute('data-id', id);
        var on = !!seen[id];
        var sh = on ? IC_OK : IC_EYE; if (sb.__ic !== sh) { sb.__ic = sh; sb.innerHTML = sh; }
        sb.title = on ? 'Văzut — atinge ca să-l pui înapoi în listă' : 'Am văzut filmul: scoate-l din listă';
        sb.style.background = on ? 'rgba(46,160,90,.95)' : 'rgba(0,0,0,.62)';
        sb.style.color = '#fff';
        // "Mai tarziu": sub butonul Vazut
        var lb2 = box.querySelector(':scope > .fd-later');
        if (!lb2) {
          lb2 = document.createElement('button');
          lb2.className = 'fd-later'; lb2.type = 'button';
          lb2.style.cssText = 'position:absolute;right:42px;bottom:6px;z-index:30;width:32px;height:32px;padding:0;border-radius:50%;' +
            'border:2px solid rgba(255,255,255,.85);font-size:15px;line-height:1;cursor:pointer;box-shadow:0 1px 6px rgba(0,0,0,.6);pointer-events:auto;color:#fff';
          box.appendChild(lb2);
        }
        lb2.setAttribute('data-id', id);
        var lon = !!laterIds[id];
        lb2.style.background = lon ? 'rgba(245,158,11,.95)' : 'rgba(0,0,0,.62)';
        var lh = lon ? IC_BM_ON : IC_BM; if (lb2.__ic !== lh) { lb2.__ic = lh; lb2.innerHTML = lh; }
        lb2.title = lon ? 'E în „Mai târziu” — atinge ca să-l scoți' : 'Pune-l în „Mai târziu”';
        // 🔥 pune / scoate din HOT (de mana)
        var hb = box.querySelector(':scope > .fd-hot');
        if (!hb) {
          hb = document.createElement('button');
          hb.className = 'fd-hot'; hb.type = 'button';
          hb.style.cssText = 'position:absolute;right:78px;bottom:6px;z-index:30;width:32px;height:32px;padding:0;border-radius:50%;' +
            'border:2px solid rgba(255,255,255,.85);font-size:15px;line-height:1;cursor:pointer;box-shadow:0 1px 6px rgba(0,0,0,.6);pointer-events:auto;color:#fff';
          hb.textContent = '🔥';
          box.appendChild(hb);
        }
        hb.setAttribute('data-id', id);
        var hon = isHot(id);
        hb.style.background = hon ? 'rgba(234,88,12,.95)' : 'rgba(0,0,0,.62)';
        hb.style.filter = hon ? '' : 'grayscale(.6)';
        hb.title = hon ? 'E în HOT — atinge ca să-l scoți' : 'Pune-l în HOT';
        // titlul in romana pentru lista HOT
        if (hotInfo[id] && !hotInfo[id].ro && tEl.textContent && !/🎬|🔖/.test(tEl.textContent)) { hotInfo[id].t = tEl.textContent.trim(); hotInfo[id].ro = 1; hotInfoSave(); }
      }
    }
    // (doar daca filmul acela si-a pastrat locul in ordine; unul abia ordonat sare la locul lui si nu-l urmarim)
    if (anc && anc.isConnected && anc.style.order === ancO && ancO !== '999999') {
      var dy = anc.getBoundingClientRect().top - ancTop;
      if (Math.abs(dy) > 2) { var scA = scroller(); if (scA) scA.scrollTop += dy; }
    }
    if (missEps >= 3) fixEpsSoon();
    tabSoon();
  }
  // rezerva: filme pe ecran fara numarul de episoade -> din biblioteca, altfel cerem lista paginii de la site
  var fixT = null;
  function fixEpsSoon() { clearTimeout(fixT); fixT = setTimeout(fixEps, 3000); }
  function fixEps() {
    if (isEpisode(location.pathname) || loadAll || fixBusy) return;
    var p = here();
    if (epsFixed[p] >= 1 && epsToast) return; // pagina asta a fost deja verificata
    fixBusy = true;
    var useLib = lmeta && lmeta.count && libMerged !== lmeta.count;
    (useLib ? libIndex() : Promise.resolve(null)).then(function (ix) {
      var added = 0;
      if (ix) libMerged = lmeta.count;
      if (ix) ix.forEach(function (x) { if (x.pid && x.e && !eps[x.pid]) { eps[x.pid] = x.e; added++; if (!langs[x.pid]) setLang(x.pid, x.ol, x.l, x.sm); } });
      if (added) { epsDirty = true; learned(); }
      var still = 0, as = document.querySelectorAll('a[href*="/show/"]');
      for (var i = 0; i < as.length; i++) { var id = idOf(as[i].getAttribute('href')); if (id && !eps[id] && !/\/show\/[^/]+\/\d+/.test(as[i].getAttribute('href'))) still++; }
      if (still >= 3 && epsFixed[p] >= 1 && !epsToast) { epsToast = 1; fdToast('Diagnostic episoade: ' + still + ' filme fără număr · ' + Object.keys(eps).length + ' știute · ' + (epsDiag ? 'câmpuri: ' + epsDiag : 'niciun film citit din site') + ' · ' + (ofetch === window.fetch ? 'fără interceptare' : 'interceptare ok') + ' · ' + (fixErr || 'cereri ok'), 20000); }
      if (still < 3 || epsFixed[p] >= 1) { fixBusy = false; return; }
      epsFixed[p] = 1;
      // aceeasi cerere pe care o face si site-ul pentru lista asta
      var k = keyOfPath(location.pathname) || 'all', q = 'sort=' + (/\/new\/?$/.test(location.pathname) ? 'new' : 'popular');
      var kp = k.split(':');
      if (kp[0] === 'cat') q += '&category=' + encodeURIComponent(kp[1]);
      else if (kp[0] === 'sp') q += '&mark=' + encodeURIComponent(kp[1] === '18-plus' ? 'porn' : kp[1]);
      else if (kp[0] === 'app') q += '&provider=' + encodeURIComponent(kp[1]);
      var n = Math.min(as.length, 500), offs = [];
      for (var o = 0; o < n; o += 50) offs.push(o);
      offs.reduce(function (pr, off) {
        return pr.then(function () {
          return ofetch.call(window, '/api/catalogue?' + q + '&limit=50&offset=' + off, { credentials: 'include', headers: { Accept: 'application/json' } })
            .then(function (r) { if (!r.ok) fixErr = 'site ' + r.status; return r.ok ? r.json() : null; }).then(function (d) { if (d) { learn(d, 0); } }, function (e) { fixErr = 'eroare ' + (e && e.message || e); });
        });
      }, Promise.resolve()).then(function () { fixBusy = false; epsDirty = true; learned(); fixEpsSoon(); });
    }, function () { fixBusy = false; });
  }


  // ---------------------------------------------------------- 7. filme noi de la ultima vizita
  // Filmele noi apar direct pe site (la "Noi"); aici le numaram si le marcam cu NOU.
  // ------------------------------------------------------------ incarca toate filmele listei
  // Derulam noi pagina site-ului pana la capat (site-ul aduce cate 50 de filme), cu progres si timp ramas.
  // Listele incarcate complet o data se reincarca singure (din cache, repede) cand revii pe ele.
  var ALLK = 'fd:allLists', loadAll = null;
  function allLists() { try { return JSON.parse(localStorage.getItem(ALLK) || '{}') || {}; } catch (e) { return {}; } }
  function listIds() { var o = {}; var as = document.querySelectorAll('a[href*="/show/"]'); for (var i = 0; i < as.length; i++) { var h = as[i].getAttribute('href') || ''; if (/\/show\/[^/]+\/\d+/.test(h)) continue; var id = idOf(h); if (id) o[id] = 1; } return o; }
  function nCards() {
    var gs = document.querySelectorAll('ul[class*="_grid_"]'), n = 0;
    for (var i = 0; i < gs.length; i++) n += gs[i].children.length;
    return n || Object.keys(listIds()).length;
  }
  function bar() {
    var b = document.getElementById('fd-load');
    if (!b) {
      b = el('div', 'position:fixed;left:8px;right:8px;bottom:84px;z-index:2147483001;background:rgba(20,16,40,.96);color:#fff;border:1px solid #7c4dff;border-radius:14px;padding:10px 12px;font:14px system-ui,sans-serif;box-shadow:0 6px 24px rgba(0,0,0,.6);display:flex;align-items:center;gap:10px');
      b.id = 'fd-load';
      b.innerHTML = '<div style="flex:1;min-width:0"><div id="fd-load-t"></div><div style="height:6px;background:rgba(255,255,255,.15);border-radius:3px;margin-top:6px;overflow:hidden"><div id="fd-load-p" style="height:100%;width:0;background:#ffd400"></div></div></div>' +
        '<button id="fd-load-x" style="background:#e53935;color:#fff;border:0;border-radius:10px;padding:8px 12px;font-weight:700">Stop</button>';
      document.body.appendChild(b);
      var xb = b.querySelector('#fd-load-x');
      ['pointerdown', 'touchstart', 'click'].forEach(function (t) { xb.addEventListener(t, function (e) { e.preventDefault(); e.stopPropagation(); stopAll(true); }, true); });
    }
    return b;
  }
  function secs(n) { n = Math.max(1, Math.round(n)); return n < 60 ? n + ' s' : Math.floor(n / 60) + ' min ' + (n % 60 ? (n % 60) + ' s' : ''); }
  function stopAll(user) {
    if (!loadAll) return;
    var L = loadAll; loadAll = null;
    var b = document.getElementById('fd-load'); if (b) b.remove();
    quietUntil = 0;
    if (user) { var m = allLists(); delete m[L.p]; try { localStorage.setItem(ALLK, JSON.stringify(m)); } catch (e) { } var lc0 = loadedCounts(); fdToast('Oprit: încărcate ' + fmt(nCards()) + (lc0 && lc0.left ? ', mai sunt ' + fmt(lc0.left) : '') + '. Le țin minte: „Continuă” pornește de aici.', 6000); }
    memFlush(); panelRefresh();
  }
  var seAt = 0, seV = false;
  function siteError() {
    // mesajul site-ului cand o bucata de lista n-a venit ("Fara conexiune", "Pagina nu s-a putut incarca")
    // (nu citim tot textul paginii: la mii de filme asta bloca telefonul) — doar dupa lista, o data la 2 s
    var now = Date.now(); if (now - seAt < 2000) return seV; seAt = now;
    var g = document.querySelectorAll('ul[class*="_grid_"]'), last = g[g.length - 1], t = '';
    if (last) { for (var e = last.nextElementSibling, k = 0; e && k < 6; e = e.nextElementSibling, k++) t += ' ' + e.textContent; if (last.parentElement) for (var e2 = last.parentElement.nextElementSibling, k2 = 0; e2 && k2 < 4; e2 = e2.nextElementSibling, k2++) t += ' ' + e2.textContent; }
    else t = document.body ? (document.body.textContent || '').slice(0, 20000) : '';
    seV = /Fără conexiune|nu s-a putut încărca|No connection|couldn.t load/i.test(t);
    return seV;
  }
  function retryButton() {
    var bs = document.querySelectorAll('button:not(.fd-seen):not(.fd-later)');
    for (var i = 0; i < bs.length; i++) if (/^\s*(Încearcă din nou|Reîncearcă|Try again|Retry)\s*$/i.test(bs[i].textContent || '')) return bs[i];
    return null;
  }
  // limit: cate filme in plus (ex. 2000); fara limita = pana la capat
  function startAll(auto, limit) {
    if (loadAll || isEpisode(here())) return;
    if (searchQ()) return searchAll();
    if (libActive()) { fdToast('Ești în bibliotecă: pagina are deja toate filmele ei. Treci la pagina următoare cu ▶.'); return; }
    var p = here(), s = scroller(), total = lastTotal || curCount;
    var n0 = nCards();
    var L = loadAll = { p: p, y0: s.scrollTop, t0: Date.now(), n0: n0, last: n0, lastAt: Date.now(), auto: auto, goal: limit ? n0 + limit : 0, fails: 0, samples: [[Date.now(), n0]] };
    bar();
    (function step() {
      if (loadAll !== L) return;
      if (here() !== L.p) return stopAll(false);
      quietUntil = Date.now() + 2000;
      if (!total) total = lastTotal || curCount;
      var sc = scroller(), n = nCards(), now = Date.now();
      if (n > L.last) { L.last = n; L.lastAt = now; L.fails = 0; L.samples.push([now, n]); }
      while (L.samples.length > 2 && now - L.samples[0][0] > 45000) L.samples.shift();
      // timp ramas: dupa ritmul din ultimul minut (lista mare = fiecare bucata vine putin mai greu)
      var s0 = L.samples[0], rate = n - s0[1] > 30 && now - s0[0] > 2000 ? (n - s0[1]) / ((now - s0[0]) / 1000) : 40;
      var end = L.goal ? Math.min(L.goal, total || L.goal) : total;
      var left = end ? Math.max(0, end - n) : null;
      var t = document.getElementById('fd-load-t'), pb = document.getElementById('fd-load-p');
      var waiting = L.retry && now - L.retry < 35000;
      var netErr = waiting || siteError();
      if (t) t.textContent = (netErr ? '📶 Conexiunea a căzut, reîncerc singur… ' : L.fails ? '⏳ Aștept site-ul… ' : '⬇ ') + 'Încărcate ' + fmt(n) + (end ? ' / ' + fmt(end) + ' · mai sunt ' + fmt(left) : ' filme') + (left && !waiting ? ' · cca ' + secs(left / rate) : '');
      tabSoon();
      if (pb && end) pb.style.width = Math.min(100, n / end * 100) + '%';
      if (end && n >= end - 2) return finish('Gata: ' + fmt(n) + ' filme încărcate.');
      var idle = now - L.lastAt;
      if (L.fill) return setTimeout(step, 500); // cautam filmele lipsa (mai jos)
      // lista s-a oprit, dar mai lipsesc filme: site-ul a schimbat ordinea (ex. „Populare” / 18+ se amesteca zilnic),
      // asa ca filmele lipsa sunt acum imprastiate prin lista: le cautam in ordinea stabila („Noi”) si le adaugam
      if (idle > 8000 && !inflight && !netErr && !L.filled && end && end - n > 3 && end <= 20000 && listKeyHere()) {
        L.filled = true; L.fill = true;
        return fillMissing(L, end, function (found) {
          L.fill = false;
          if (found > 0) {
            try { sessionStorage.setItem('fd:autoAll', L.p); } catch (e) { }
            fdToast('Am găsit ' + fmt(found) + ' filme care lipseau. Le pun în listă…', 4000);
            stopAll(false); setTimeout(function () { location.reload(); }, 800);
          } else { L.lastAt = Date.now(); step(); }
        });
      }
      if (idle > (inflight || waiting ? 40000 : 8000)) {
        // nu mai vine nimic: apasam "Incearca din nou" al site-ului / derulam putin in sus si iar jos, ca sa ceara din nou
        L.fails++;
        if (!netErr && !inflight && L.fails > 3) return finish('Gata: ' + fmt(n) + ' filme — atât are lista acum.');
        if (L.fails > 6) return finish('S-a oprit la ' + fmt(n) + ' filme: site-ul nu mai răspunde acum. Apasă din nou „Încarcă” peste puțin și continuă de aici.');
        var rb = retryButton(); if (rb) try { rb.click(); } catch (e) { }
        sc.scrollTop = Math.max(0, sc.scrollHeight - sc.clientHeight * 3);
        L.lastAt = now - (L.fails < 3 ? 2000 : 0);
        return setTimeout(step, 1500 * L.fails);
      }
      if (!(siteError() && idle < 3000)) sc.scrollTop = sc.scrollHeight;
      setTimeout(step, 200);
    })();
    function finish(msg) {
      if (!/S-a oprit/.test(msg)) listDone[L.p] = nCards();
      markListNew(L.p);
      stopAll(false);
      var back = scroller(); back.scrollTop = L.y0;
      fdToast(msg);
    }
  }
  // CAUTARE: site-ul arata doar primele ~45 de rezultate si nu mai incarca altele (desi gaseste pana la 1.000).
  // „Încarcă toate” pe pagina de cautare: le aducem noi pe toate (cate 50) si le aratam intr-o lista cu sortari.
  function searchQ() { return /\/search\/?$/.test(location.pathname) ? (new URLSearchParams(location.search).get('q') || '').trim() : ''; }
  var srch = { q: '', items: [], busy: false, done: false };
  try { var ss0 = JSON.parse(sessionStorage.getItem('fd:search') || 'null'); if (ss0 && ss0.q) srch = { q: ss0.q, items: ss0.items || [], busy: false, done: !!ss0.done }; } catch (e) { }
  function searchAll() {
    var q = searchQ(); if (!q) return;
    if (srch.q === q && (srch.busy || srch.done)) { ovShow('search'); return; }
    srch = { q: q, items: [], busy: true, done: false };
    var ids = {}, page = 1, lastDraw = 0;
    ovShow('search');
    (function next() {
      if (srch.q !== q) return;
      ofetch.call(window, '/api/search?q=' + encodeURIComponent(q) + '&page=' + page, { credentials: 'include', headers: { Accept: 'application/json' } })
        .then(function (r) { return r.ok ? r.json() : null; }, function () { return null; })
        .then(function (d) {
          if (srch.q !== q) return;
          var res = (d && d.results) || [];
          learn(d, 0);
          res.forEach(function (x) {
            var id = idOf(x.path); if (!id || ids[id]) return; ids[id] = 1;
            srch.items.push({ id: id, t: x.title || id, img: (x.posters && x.posters.vertical) || '', e: x.episodeCount || 0, v: (x.counts && x.counts.views) || 0, h: x.hot ? (x.heat || 1) : 0 });
          });
          srch.total = d && d.total;
          page++;
          var end = !d || !res.length || page > 40 || (d.total && srch.items.length >= d.total);
          if (end) { srch.busy = false; srch.done = !!d; try { sessionStorage.setItem('fd:search', JSON.stringify(srch)); } catch (e) { } }
          if (ovKind === 'search' && (end || Date.now() - lastDraw > 1500)) { lastDraw = Date.now(); var o = document.getElementById('fd-ov'), y = o ? o.scrollTop : 0; ovShow('search'); if (o) o.scrollTop = y; }
          if (!end) setTimeout(next, 120);
        });
    })();
  }
  function listKeyHere() { var k = pageKey[here()] || (pageMem[here()] || [])[0]; return k || ''; }
  // cauta in lista „Noi” (ordine stabila, cu acelasi filtru) filmele care nu sunt in pagina si le adauga in lista tinuta minte
  function fillMissing(L, total, done) {
    var key = listKeyHere(), have = listIds(), found = [], off = 0, need = 0;
    getList(key).then(function (M) { (M && M.items || []).forEach(function (x) { var i = idOf(x.path); if (i) have[i] = 1; }); need = total - Object.keys(have).length; next(); }, function () { need = total - Object.keys(have).length; next(); });
    var q = key.replace(/([?&])sort=[^&]*/, '$1sort=new'); if (!/[?&]sort=/.test(q)) q += (q.indexOf('?') < 0 ? '?' : '&') + 'sort=new';
    var t = document.getElementById('fd-load-t');
    function next() {
      if (loadAll !== L) return done(0);
      if (t) t.textContent = '🔎 Caut filmele care lipsesc (site-ul a schimbat ordinea): ' + fmt(Math.min(off, total)) + ' / ' + fmt(total) + ' verificate · găsite ' + fmt(found.length);
      if (off >= total + 50 || found.length >= need) return save();
      ofetch.call(window, q + '&limit=50&offset=' + off, { credentials: 'include', headers: { Accept: 'application/json' } })
        .then(function (r) { return r.ok ? r.json() : null; }, function () { return null; })
        .then(function (d) {
          var res = (d && d.results) || [];
          res.forEach(function (x) { var id = idOf(x.path); if (id && !have[id]) { have[id] = 1; if (x.synopsis) delete x.synopsis; found.push(x); } });
          learn(d, 0);
          off += 50;
          if (!res.length && off > 50) return save();
          setTimeout(next, 150);
        });
    }
    function save() {
      if (!found.length) return done(0);
      getList(key).then(function (M) {
        if (!M) { done(0); return; }
        var ids = {}; M.items.forEach(function (x) { ids[x.id] = 1; });
        found.forEach(function (x) { if (!ids[x.id]) { ids[x.id] = 1; M.items.push(x); } });
        M.at = Date.now(); mem[key] = M; memSave(key, true);
        pageMemSet(here(), key, M.items.length + (M.start || 0));
        setTimeout(function () { done(found.length); }, 600);
      });
    }
  }
  // filmele care n-au mai fost in lista asta data trecuta = noi (eticheta NOU)
  function markListNew(p) {
    var ids = Object.keys(listIds()), n = 0;
    dbGet('lists', p).then(function (old) {
      if (old && old.ids) {
        var set = {}; old.ids.forEach(function (x) { set[x] = 1; });
        ids.forEach(function (x) { if (!set[x] && !newIds[x]) { newIds[x] = 1; n++; } });
        if (n) { newCount += n; paintEps(); panelRefresh(); fdToast(n + (n === 1 ? ' film nou' : ' filme noi') + ' în lista asta de data trecută (au eticheta NOU).'); }
      }
      var keep = ids.slice(); if (old && old.ids) old.ids.forEach(function (x) { if (keep.length < 20000 && ids.indexOf(x) < 0) keep.push(x); });
      dbPut('lists', p, { at: Date.now(), ids: ids });
    });
    return 0;
  }
  // ------------------------------------------------- 10. BIBLIOTECA: toate filmele pe telefon, pagini de 1.000
  // O singura descarcare (lista "Noi" a site-ului, de la cap la coada, cate 50), pastrata pe telefon pana o stergi tu.
  // La fiecare deschidere: doar filmele noi. O data pe saptamana (sau cand apesi): verificare completa, care scoate
  // filmele disparute de pe site. Afisarea: pe pagina listei site-ului (cu playerul lor), cate 1.000, sortate / filtrate
  // peste TOATE filmele (episoade, A-Z, noi, cele mai vazute; doar EN/RO; fara cele vazute).
  var LPAGE = 1000, ldb = null, lmeta = null, lidx = null, lidxBusy = null, lrun = null;
  var lstate = (function () { try { return JSON.parse(sessionStorage.getItem('fd:lib') || 'null'); } catch (e) { return null; } })();
  var libRank = null, libServed = false, libPageN = 0, libPages = 0, libTotal = 0;
  function libDb() {
    if (ldb) return ldb;
    ldb = new Promise(function (ok) {
      try {
        var r = indexedDB.open('fdlib', 1);
        r.onupgradeneeded = function () { r.result.createObjectStore('f'); r.result.createObjectStore('meta'); };
        r.onsuccess = function () { ok(r.result); };
        r.onerror = function () { ok(null); };
      } catch (e) { ok(null); }
    });
    return ldb;
  }
  function ltx(store, mode, fn) {
    return libDb().then(function (d) {
      if (!d) return null;
      return new Promise(function (ok) {
        try { var t = d.transaction(store, mode), res = fn(t.objectStore(store)); t.oncomplete = function () { ok(res && res.v !== undefined ? res.v : res); }; t.onerror = t.onabort = function () { ok(null); }; } catch (e) { ok(null); }
      });
    });
  }
  function metaLoad() { return lmeta ? Promise.resolve(lmeta) : ltx('meta', 'readonly', function (s) { var o = { v: null }; var q = s.get('m'); q.onsuccess = function () { o.v = q.result || null; }; return o; }).then(function (m) { lmeta = m || { count: 0, lastFull: 0, lastInc: 0, sync: null, minN: 0 }; return lmeta; }); }
  function metaSave() { if (lmeta) ltx('meta', 'readwrite', function (s) { s.put(lmeta, 'm'); }); }
  function slim(x) { return { pid: idOf(x.path), e: x.episodeCount || 0, t: x.title || '', l: x.languages || [], ol: x.originalLang || '', sm: x.subtitleMode || '', v: (x.counts && x.counts.views) || 0, c: (x.categories || []).map(function (c) { return c.slug; }).concat(x.category && x.category.slug ? [x.category.slug] : []), m: x.marks || [], h: x.hot ? (x.heat || 1) : 0 }; }
  // indexul (date mici despre fiecare film), incarcat o data in memorie
  function libIndex() {
    if (lidx) return Promise.resolve(lidx);
    if (lidxBusy) return lidxBusy;
    lidxBusy = ltx('f', 'readonly', function (s) {
      var o = { v: [] }, q = s.openCursor();
      q.onsuccess = function () { var c = q.result; if (!c) return; var x = c.value, sl = x._x || slim(x); if (sl.h === undefined) sl.h = x.hot ? (x.heat || 1) : 0; sl.id = c.key; sl.n = x._n; o.v.push(sl); c.continue(); };
      return o;
    }).then(function (l) { lidx = l || []; lidxBusy = null; return lidx; });
    return lidxBusy;
  }
  // cand site-ul raspunde greu sau refuza (prea multe cereri), mergem mai incet singuri: altfel site-ul arata „Fara conexiune”
  var lslow = 0, lerr = '', lerrAt = 0;
  function slowDown(why) { lslow = Math.min(20000, Math.max(800, lslow * 2)); lerr = why; lerrAt = Date.now(); }
  var OFFMAX = window.__fdOffMax || 100000; // site-ul nu da mai departe de pozitia 100.000 intr-o lista (raspunde 400 „offset prea mare”)
  function apiGet(off, q) {
    if (off > OFFMAX) return Promise.resolve({ results: [], tooBig: true });
    var url = '/api/catalogue?sort=new&limit=50&offset=' + off + (q || '');
    function go(k) {
      var t0 = Date.now();
      return ofetch.call(window, url, { credentials: 'include', headers: { Accept: 'application/json' } }).then(function (r) {
        if (r.ok) { var dt = Date.now() - t0; if (dt > 4000) slowDown('lent'); else if (Date.now() - lerrAt > 60000) lslow = Math.max(0, Math.round(lslow * 0.7) - 50); return r.json(); }
        if (r.status === 400) return { results: [], tooBig: true }; // cerere refuzata definitiv: nu reincercam la nesfarsit
        slowDown('http ' + r.status);
        if (k < 5) return new Promise(function (ok) { setTimeout(ok, [2, 4, 8, 15, 30][k] * 1000); }).then(function () { return go(k + 1); });
        throw new Error('http ' + r.status);
      }, function (e) { slowDown('rețea'); if (k < 5) return new Promise(function (ok) { setTimeout(ok, [2, 4, 8, 15, 30][k] * 1000); }).then(function () { return go(k + 1); }); throw e; });
    }
    return go(0);
  }
  function putItems(list, sid, nBase, onlyNew) {
    return ltx('f', 'readwrite', function (s) {
      var o = { v: 0 };
      list.forEach(function (x, i) {
        if (!x || !x.id) return;
        var q = s.get(x.id);
        q.onsuccess = function () {
          var old = q.result;
          if (onlyNew && old) { old._s = sid; s.put(old, x.id); return; }
          x._s = sid; x._n = old && !onlyNew && typeof nBase !== 'number' ? old._n : (typeof nBase === 'number' ? nBase + i : (old ? old._n : 0)); x._x = slim(x);
          s.put(x, x.id); if (!old) o.v++;
        };
      });
      return o;
    });
  }
  // lista categoriilor site-ului (din pagina lor), plus cele vazute in biblioteca
  function libCats() {
    return ofetch.call(window, '/' + ((location.pathname.match(/^\/([a-z]{2})(\/|$)/) || [])[1] || 'ro') + '/categories', { credentials: 'include' }).then(function (r) { return r.ok ? r.text() : ''; }, function () { return ''; }).then(function (h) {
      var set = {}, m, re = /\/categories\/([a-z0-9-]+)["'?#]/g;
      while ((m = re.exec(h || ''))) set[m[1]] = 1;
      return libIndex().then(function (idx) { idx.forEach(function (x) { (x.c || []).forEach(function (c) { if (c) set[c] = 1; }); }); delete set.special; delete set.app; return Object.keys(set); });
    });
  }
  // descarcarea completa (reluabila): toata lista "Noi", apoi scoatem ce n-a mai aparut = filme disparute de pe site
  function libSync(bg, night) {
    if (lrun || (bg && metered())) return;
    metaLoad().then(function (M) {
      if (!M.sync) M.sync = { id: Date.now(), off: 0, bg: !!bg, t0: Date.now(), got: 0 };
      var S = M.sync, R = lrun = { stop: false, bg: !!bg, night: !!night, total: 0, t0: Date.now(), off0: S.off };
      metaSave(); panelRefresh(); libBar();
      var pause = function () { return Math.max(lslow, R.bg && !R.night ? 1500 : 700); };
      var fail = function () { lrun = null; libBar(); panelRefresh(); fdToast('Descărcarea bibliotecii s-a oprit (fără internet). Continuă singură data viitoare.'); };
      (function next() {
        if (R.stop || lrun !== R || (R.bg && metered())) { lrun = null; libBar(); panelRefresh(); return; } // in fundal: doar pe Wi-Fi
        if (S.phase === 'c') return nextCat();
        apiGet(S.off).then(function (d) {
          var res = (d && d.results) || [];
          if (d && typeof d.total === 'number') R.total = Math.max(d.total, d.totalWithShelfOnly || 0);
          if (!res.length) { // capatul listei (sau limita de 100.000 a site-ului): restul, pe categorii
            S.phase = 'c'; S.ci = 0; S.coff = null; S.tail = 0; metaSave();
            return libCats().then(function (cats) { S.cats = cats; metaSave(); next(); });
          }
          return putItems(res, S.id, S.off, false).then(function (added) {
            S.off += res.length; S.got += res.length; metaSave(); libBar();
            if (lidx) lidx = null; // se reface la nevoie
            var wait = Math.max(lslow, R.bg && !R.night ? 1500 : 700); // o mica pauza intre cereri, mai mare daca site-ul se plange
            setTimeout(next, wait);
            R.hist = (R.hist || []).concat([[Date.now(), S.off]]).filter(function (h) { return Date.now() - h[0] < 180000; });
          });
        }, fail);
      })();
      // filmele mai vechi decat primele 100.000: de la coada fiecarei categorii (fiecare categorie e sub limita),
      // inapoi pana dam de o pagina cu filme deja luate in descarcarea asta
      function nextCat() {
        var cats = S.cats || [];
        if (S.ci >= cats.length) return finishSync();
        var c = cats[S.ci], q = '&category=' + encodeURIComponent(c);
        var step = function () { setTimeout(function () { (R.stop || lrun !== R) ? (lrun = null, libBar(), panelRefresh()) : nextCat(); }, pause()); };
        if (S.coff === null || S.coff === undefined) {
          return apiGet(0, q).then(function (d) {
            var T = (d && d.total) || 0; S.ctot = T; S.coff = Math.max(0, T - 50); metaSave(); step();
          }, fail);
        }
        apiGet(S.coff, q).then(function (d) {
          var res = (d && d.results) || [], T = S.ctot || 1;
          return ltx('f', 'readwrite', function (st) {
            var o = { v: { known: 0, add: 0 } };
            res.forEach(function (x, i) {
              if (!x || !x.id) return;
              var g = st.get(x.id);
              g.onsuccess = function () {
                var old = g.result;
                if (old && old._s === S.id) { o.v.known++; return; }
                // ordinea „cele mai noi”: dupa primele 100.000, aproximativ dupa pozitia in categorie
                x._s = S.id; x._n = OFFMAX + 50 + ((S.coff + i) / T) * 60000 + S.ci / 1000; x._x = slim(x);
                st.put(x, x.id); if (!old) o.v.add++;
              };
            });
            return o;
          }).then(function (r) {
            r = r || { known: 0, add: 0 };
            S.tail += res.length - r.known; S.got += res.length - r.known;
            var doneCat = !res.length || (r.known === res.length) || S.coff <= 0;
            if (doneCat) { S.ci++; S.coff = null; } else S.coff = Math.max(0, S.coff - 50);
            metaSave(); libBar(); if (lidx) lidx = null;
            step();
          });
        }, fail);
      }
      function finishSync() {
        // filmele care n-au mai aparut in lista completa = scoase de pe site
        return ltx('f', 'readwrite', function (s) {
          var o = { v: { del: 0, n: 0 } }, q = s.openCursor();
          q.onsuccess = function () { var c = q.result; if (!c) return; if (c.value._s !== S.id) { c.delete(); o.v.del++; } else o.v.n++; c.continue(); };
          return o;
        }).then(function (r) {
          r = r || { del: 0, n: 0 };
          M.count = r.n; M.lastFull = Date.now(); M.lastInc = Date.now(); M.sync = null; M.minN = 0; metaSave();
          lrun = null; lidx = null; libBar(); panelRefresh();
          fdToast('📚 Biblioteca e gata: ' + fmt(r.n) + ' filme' + (r.del ? ' · am scos ' + fmt(r.del) + ' filme care nu mai sunt pe site' : '') + '.');
        });
      }
    });
  }
  // la fiecare deschidere: doar filmele noi (de sus din lista "Noi", pana dam de unele stiute)
  function libInc(force, cb) {
    cb = typeof cb === 'function' ? cb : function () { };
    metaLoad().then(function (M) {
      if (!M.count || M.sync || lrun || (!force && (metered() || Date.now() - M.lastInc < 20 * 60 * 1000))) return cb();
      var off = 0, fresh = [], pages = 0;
      (function next() {
        apiGet(off).then(function (d) {
          var res = (d && d.results) || [];
          if (!res.length) return done();
          return ltx('f', 'readonly', function (s) {
            var o = { v: [] }; res.forEach(function (x) { var q = s.get(x.id); q.onsuccess = function () { if (!q.result) o.v.push(x); }; }); return o;
          }).then(function (nw) {
            nw = nw || [];
            if (nw.length) { M.minN = (M.minN || 0) - nw.length; fresh = fresh.concat(nw); }
            pages++; off += res.length;
            if (nw.length < res.length * 0.5 || pages >= 40) return done();
            next();
          });
        }, function () { done(); });
      })();
      function done() {
        if (!fresh.length) { M.lastInc = Date.now(); metaSave(); return cb(); }
        // cele mai noi primesc cele mai mici numere (sus la "Cele mai noi")
        var sid = 0;
        ltx('f', 'readonly', function (s) { var o = { v: 0 }, q = s.openCursor(); q.onsuccess = function () { if (q.result) o.v = q.result.value._s; }; return o; }).then(function (s0) {
          sid = s0 || Date.now();
          return putItems(fresh, sid, M.minN, false);
        }).then(function () {
          M.count += fresh.length; M.lastInc = Date.now(); metaSave(); lidx = null;
          fresh.forEach(function (x) { var p = idOf(x.path); if (p && !newIds[p]) { newIds[p] = 1; newCount++; } });
          firstLearn(fresh.map(function (x) { return idOf(x.path); }));
          paintEps(); panelRefresh();
          if (!R_quiet()) fdToast('📚 ' + fresh.length + (fresh.length === 1 ? ' film nou' : ' filme noi') + ' în bibliotecă (au 🆕).');
          cb();
        });
      }
    });
  }
  // actualizare fara sa descarce iar tot: (1) filmele noi de sus (libInc), (2) filmele scoase de pe site, gasite prin
  // cautare pe sarite: lista site-ului e in aceeasi ordine ca a noastra, deci la o pozitie p, cate filme ne lipsesc
  // inainte = cate au fost scoase acolo. Unde numarul se schimba, citim doar paginile acelea si stergem ce lipseste.
  var lchk = null;
  // actualizarea, categorie cu categorie (fiecare lista e intreaga, sub limita de 100.000 a site-ului):
  // daca la o categorie avem mai multe filme decat site-ul, cautam pe sarite unde lipsesc, iar inainte sa stergem
  // un film intrebam site-ul de el: il scoatem doar daca nu mai exista (nu mai merge).
  function libCheck(done) {
    done = done || function () { };
    if (lchk || lrun) return done('busy');
    metaLoad().then(function (M) {
      if (!M.count || M.sync) return done('none');
      var C = lchk = { stop: false, req: 0, cat: 0, cats: 0, del: 0 };
      var fin = function (r) { if (lchk === C) lchk = null; panelRefresh(); done(r); };
      libInc(true, function () {
        if (C.stop) return fin('stop');
        lidx = null;
        Promise.all([libIndex(), libCats()]).then(function (v) {
          var idx = v[0], cats = v[1], cand = [];
          C.cats = cats.length;
          var wait = function () { return new Promise(function (ok) { setTimeout(ok, Math.max(700, lslow)); }); };
          function page(q, off, cache) {
            if (cache[off]) return Promise.resolve(cache[off]);
            if (C.stop) return Promise.reject('stop');
            if (++C.req > 3000) return Promise.reject('many');
            return wait().then(function () { return apiGet(off, q); }).then(function (d) { cache[off] = d; return d; });
          }
          function checkCat(ci) {
            if (ci >= cats.length) return Promise.resolve();
            C.cat = ci + 1;
            var c = cats[ci], q = '&category=' + encodeURIComponent(c), cache = {};
            var L = idx.filter(function (x) { return (x.c || []).indexOf(c) >= 0; }).sort(function (a, b) { return a.n - b.n; }), pos = {};
            L.forEach(function (x, i) { pos[x.id] = i; });
            return page(q, 0, cache).then(function (d0) {
              var T = (d0 && d0.total) || 0, D = L.length - T;
              if (!T || D <= 0) return; // nimic scos aici
              var shiftAt = function (off) {
                return page(q, off, cache).then(function (d) {
                  var r = (d && d.results) || [];
                  for (var j = 0; j < r.length; j++) { var k = pos[r[j].id]; if (k !== undefined) return k - (off + j); }
                  return r.length ? -1 : null;
                });
              };
              var scan = function (lo, hi, dlo, dhi) {
                if (dlo === dhi) return Promise.resolve();
                if (hi - lo <= 100) {
                  var offs = []; for (var o = lo; o < hi; o += 50) offs.push(o);
                  return offs.reduce(function (pr, o) { return pr.then(function () { return page(q, o, cache); }); }, Promise.resolve()).then(function () {
                    var have = {}; offs.forEach(function (o) { ((cache[o] && cache[o].results) || []).forEach(function (x) { have[x.id] = 1; }); });
                    for (var i = Math.max(0, lo + dlo); i < Math.min(L.length, hi + dhi); i++) if (!have[L[i].id]) cand.push(L[i].id);
                  });
                }
                var mid = Math.floor((lo + hi) / 100) * 50;
                return shiftAt(mid).then(function (dm) {
                  if (dm === null) dm = dhi;
                  if (dm < dlo || dm > dhi) dm = Math.max(dlo, Math.min(dhi, dm)); // ordinea s-a miscat putin: verificarea finala ne apara
                  return scan(lo, mid, dlo, dm).then(function () { return scan(mid, hi, dm, dhi); });
                });
              };
              return shiftAt(0).then(function (d0s) {
                d0s = d0s === null || d0s < 0 ? 0 : d0s;
                for (var i = 0; i < d0s; i++) cand.push(L[i].id);
                return scan(0, Math.ceil(T / 50) * 50, d0s, D);
              });
            }).then(function () { return checkCat(ci + 1); });
          }
          // intrebam site-ul de fiecare film banuit: il stergem doar daca nu mai exista
          function verify() {
            var gone = [], seenC = {};
            cand = cand.filter(function (id) { if (seenC[id]) return false; seenC[id] = 1; return true; });
            return cand.reduce(function (pr, id) {
              return pr.then(function () {
                if (C.stop) return;
                return wait().then(function () {
                  var x = idx.find(function (y) { return y.id === id; }), pid = x && x.pid;
                  if (!pid) return;
                  return ofetch.call(window, '/api/public/read/series/' + encodeURIComponent(pid) + '?locale=ro-RO', { credentials: 'include', headers: { Accept: 'application/json' } })
                    .then(function (r) { if (r.status === 404 || r.status === 410) gone.push(id); }, function () { });
                });
              });
            }, Promise.resolve()).then(function () { return gone; });
          }
          checkCat(0).then(verify).then(function (gone) {
            if (!gone.length) return 'ok';
            return ltx('f', 'readwrite', function (st) { gone.forEach(function (k) { st.delete(k); }); }).then(function () {
              C.del = gone.length; M.count = Math.max(0, M.count - gone.length); lidx = null; metaSave();
              if (!R_quiet()) fdToast('📚 Am scos ' + fmt(gone.length) + ' filme care nu mai sunt pe site.');
              return 'ok';
            });
          }).then(function (r) {
            M.lastFull = Date.now(); M.lastCheck = Date.now(); metaSave(); fin(r);
          }, function (e) { M.lastCheck = Date.now(); metaSave(); fin(String(e)); });
        });
      });
    });
  }
  function R_quiet() { return isEpisode(location.pathname) || !!ovKind || document.hidden; }
  // o data pe saptamana: verificare completa in fundal (scoate filmele disparute); mai repede daca telefonul e la incarcat
  function libWeekly() {
    metaLoad().then(function (M) {
      if (!M.count || lrun || metered() || libNightOn()) return; // cu „noaptea automat” verificarea se face noaptea
      if (M.sync) return M.sync.paused ? null : libSync(M.sync.bg); // o descarcare neterminata: continuam (nu daca i-ai pus pauza)
      var age = Date.now() - (M.lastCheck || M.lastFull || 0);
      if (age < 86400000) return;
      var go = function (charging) { if (charging || age > 3 * 86400000) libCheck(); }; // doar ce s-a schimbat, nu iar tot
      try { if (navigator.getBattery) navigator.getBattery().then(function (b) { go(b.charging); }, function () { go(false); }); else go(false); } catch (e) { go(false); }
    });
  }
  function libBar() {
    var b = document.getElementById('fd-libbar');
    if (!lrun || lrun.bg) { if (b) b.remove(); return; }
    if (!b) {
      b = el('div', 'position:fixed;left:8px;right:8px;top:8px;z-index:2147483001;background:rgba(20,16,40,.96);color:#fff;border:1px solid #7c4dff;border-radius:14px;padding:8px 12px;font:13px system-ui,sans-serif;box-shadow:0 6px 24px rgba(0,0,0,.6);display:flex;align-items:center;gap:10px');
      b.id = 'fd-libbar';
      b.innerHTML = '<div style="flex:1;min-width:0"><div id="fd-libbar-t"></div><div style="height:5px;background:rgba(255,255,255,.15);border-radius:3px;margin-top:5px;overflow:hidden"><div id="fd-libbar-p" style="height:100%;width:0;background:#ffd400"></div></div></div>' +
        '<button id="fd-libbar-x" style="background:#e53935;color:#fff;border:0;border-radius:10px;padding:6px 10px;font-weight:700">Pauză</button>' +
        '<button id="fd-libbar-d" title="Oprește și șterge biblioteca" style="background:#333;color:#fff;border:0;border-radius:10px;padding:6px 10px;font-weight:700">🗑</button>';
      document.body.appendChild(b);
      b.querySelector('#fd-libbar-x').onclick = function () { libPause(); fdToast('Am pus pauză și rămâne așa (nu mai pornește singură). Din ⚙ → Bibliotecă: „Continuă descărcarea” sau „🗑 Anulează și șterge”.', 6000); };
      b.querySelector('#fd-libbar-d').onclick = function () { libClick('lib:del'); };
    }
    var S = lmeta && lmeta.sync, R = lrun;
    if (!S) return;
    var H = R.hist || [], el_ = H.length > 1 ? (H[H.length - 1][0] - H[0][0]) / 1000 : (Date.now() - R.t0) / 1000, done_ = H.length > 1 ? H[H.length - 1][1] - H[0][1] : S.off - R.off0, rate = done_ > 100 && el_ > 3 ? done_ / el_ : 35; // viteza din ultimele 3 minute
    var tot = R.total || 0, left = tot ? Math.max(0, tot - S.off) : 0;
    var t = document.getElementById('fd-libbar-t'), p = document.getElementById('fd-libbar-p');
    if (t && S.phase === 'c') { t.textContent = '📚 Biblioteca: primele ' + fmt(S.off) + ' ✓ · acum cele mai vechi, pe categorii: ' + Math.min((S.ci || 0) + 1, (S.cats || []).length) + ' / ' + (S.cats || []).length + ' (+' + fmt(S.tail || 0) + ' filme)' + (lslow && Date.now() - lerrAt < 90000 ? ' · site-ul răspunde greu, merg mai încet' : ''); if (p) p.style.width = Math.min(100, ((S.ci || 0) / Math.max(1, (S.cats || []).length)) * 100) + '%'; return; }
    if (t) t.textContent = '📚 Descarc biblioteca: ' + fmt(S.off) + (tot ? ' / ' + fmt(tot) : '') + ' filme' + (left ? ' · cca ' + secs(left / rate) + ' rămase' : '') + (lslow && Date.now() - lerrAt < 90000 ? ' · site-ul răspunde greu (' + lerr + '), merg mai încet' : ' (poți folosi aplicația)');
    if (p && tot) p.style.width = Math.min(100, S.off / tot * 100) + '%';
  }
  // ---- afisarea: ce filme intra (filtru dupa pagina pe care esti) si in ce ordine
  function libFilterKey(path) { var k = keyOfPath(path) || 'all'; return /^app:/.test(k) ? 'all' : k; }
  function libKeyName(k) { if (k === 'all') return 'toate filmele'; if (k === 'hot') return '🔥 filmele HOT'; var p = k.split(':'); return (p[0] === 'sp' ? ({ '18-plus': '18+', ai: 'AI', 'for-men': 'Pentru bărbați', 'for-women': 'Pentru femei', asian: 'Asiatic', free: 'Gratuite' }[p[1]] || p[1]) : (Object.keys(names).filter(function (n) { return names[n] === k; })[0] || p[1])); }
  function libOk(x, k) {
    if (k === 'hot') { if (!((x.h > 0 || hotIds[x.pid] || hotMine[x.pid]) && !hotOff[x.pid])) return false; }
    else if (k !== 'all') {
      var p = k.split(':'), v = p[1];
      if (p[0] === 'cat' && x.c.indexOf(v) < 0) return false;
      if (p[0] === 'sp' && x.m.indexOf(v === '18-plus' ? 'porn' : v) < 0 && x.m.indexOf(v) < 0) return false;
    }
    if (onlyEnRo()) {
      var langs_ = [x.ol].concat(x.l).join(',').toLowerCase();
      if (!/(^|,)(en|ro)(-|,|$)/.test(langs_) && x.sm !== 'soft') return false;
    }
    if (seen[x.pid] && !showSeen()) return false;
    return true;
  }
  var coll = null;
  function libOrder(list) {
    var m = sortMode();
    if (m === 'desc') list.sort(function (a, b) { return b.e - a.e || a.n - b.n; });
    else if (m === 'asc') list.sort(function (a, b) { return (a.e || 1e9) - (b.e || 1e9) || a.n - b.n; });
    else if (m === 'az') { coll = coll || new Intl.Collator('ro', { sensitivity: 'base' }); list.sort(function (a, b) { return coll.compare(a.t, b.t); }); }
    else if (m === 'views') list.sort(function (a, b) { return b.v - a.v; });
    else if (lstate && lstate.key === 'hot') list.sort(function (a, b) { return (b.h || 0) - (a.h || 0) || b.v - a.v; }); // cele mai fierbinti intai
    else list.sort(function (a, b) { return a.n - b.n; }); // cele mai noi intai (ordinea listei "Noi")
    return list;
  }
  function libList(k) { return libIndex().then(function (ix) { return libOrder(ix.filter(function (x) { return libOk(x, k); })); }); }
  // deschide pagina N: pe pagina listei curente (sau "Noi" pentru toate filmele) — se reincarca pagina site-ului
  function libGo(n, k) {
    var path = location.pathname;
    k = k || (lstate && lstate.on ? lstate.key : libFilterKey(path));
    if (k === 'all' || k === 'hot' || !document.querySelector('ul[class*="_grid_"]')) path = '/' + (((location.pathname.match(/^\/([a-z]{2})(\/|$)/) || [])[1]) || 'ro') + (k === 'all' || k === 'hot' ? '/new' : k.indexOf('cat:') === 0 ? '/categories/' + k.slice(4) : '/categories/special/' + k.slice(3));
    lstate = { on: 1, page: n, key: k, path: path };
    try { sessionStorage.setItem('fd:lib', JSON.stringify(lstate)); } catch (e) { }
    panelOpen = false;
    if (location.pathname === path) location.reload(); else location.href = path;
  }
  function libExit() { lstate = null; try { sessionStorage.removeItem('fd:lib'); } catch (e) { } location.reload(); }
  function libActive() { return !!(lstate && lstate.on && location.pathname === lstate.path); }
  // pregatim pagina ceruta (rangurile) imediat ce se deschide pagina listei
  function libPrepare() {
    if (!libActive()) { libRank = null; return Promise.resolve(); }
    return libList(lstate.key).then(function (l) {
      libTotal = l.length; libPages = Math.max(1, Math.ceil(l.length / LPAGE));
      libPageN = Math.min(Math.max(1, lstate.page || 1), libPages);
      var pg = l.slice((libPageN - 1) * LPAGE, libPageN * LPAGE);
      libRank = {}; pg.forEach(function (x, i) { libRank[x.pid] = i + 1; });
      libRank.__ids = pg.map(function (x) { return x.id; });
      pageBarLib(); paintEps();
      // site-ul cere urmatoarea bucata cand ajungi jos: il ducem o clipa jos, ca sa primeasca pagina noastra
      libNudge();
    });
  }
  // site-ul cere urmatoarea bucata doar cand ajungi jos: il ducem o clipa jos (de cateva ori cel mult),
  // doar daca filmele paginii nu sunt deja pe ecran (ex. la Inapoi site-ul le pastreaza singur)
  function libNudge() {
    var tries = 0;
    (function nudge() {
      if (!libActive() || libServed || !libRank || ++tries > 10) return;
      var have = listIds(), ids = Object.keys(libRank).filter(function (k) { return k !== '__ids'; }), got = 0;
      for (var i = 0; i < ids.length; i++) if (have[ids[i]]) got++;
      if (got > ids.length * 0.6) { libServed = true; return; }
      var s = scroller(); s.scrollTop = s.scrollHeight;
      setTimeout(nudge, 700);
    })();
  }
  // raspundem doar cererilor pentru lista bibliotecii (la trecerea pe alta pagina, site-ul cere noua lista
  // cu o clipa inainte sa schimbe adresa: aceea trebuie sa mearga la site, nu la noi)
  function libMatches(apiKey) {
    if (!lstate) return false;
    var q = {}; (apiKey.split('?')[1] || '').split('&').forEach(function (kv) { var i = kv.indexOf('='); if (i > 0) q[kv.slice(0, i)] = decodeURIComponent(kv.slice(i + 1)); });
    var k = lstate.key, p = k.split(':');
    if (k === 'all' || k === 'hot') return !q.category && !q.mark && !q.provider && !q.providers && !q.q && !q.search;
    if (p[0] === 'cat') return q.category === p[1];
    if (p[0] === 'sp') return q.mark === (p[1] === '18-plus' ? 'porn' : p[1]) || q.mark === p[1];
    return false;
  }
  function libResponse() {
    // primul raspuns: filmele paginii (fara cele deja puse de site in pagina); apoi: lista s-a terminat
    var have = listIds();
    var ids = libRank && libRank.__ids ? libRank.__ids : [];
    var p = libServed ? Promise.resolve([]) : ltx('f', 'readonly', function (s) {
      var o = { v: new Array(ids.length) };
      ids.forEach(function (id, i) { var q = s.get(id); q.onsuccess = function () { o.v[i] = q.result; }; });
      return o;
    }).then(function (l) { return (l || []).filter(function (x) { return x && !have[idOf(x.path)]; }).map(function (x) { var y = {}; for (var k in x) if (k.charAt(0) !== '_') y[k] = x[k]; return y; }); });
    libServed = true;
    return p.then(function (res) {
      setTimeout(function () { if (Date.now() > quietUntil) { var s = scroller(); s.scrollTop = 0; } paintEps(); }, 600);
      var n = Object.keys(have).length + res.length;
      return new Response(JSON.stringify({ results: res, total: n, seriesCount: n, totalWithShelfOnly: n }), { status: 200, headers: { 'Content-Type': 'application/json' } });
    });
  }
  function pageBarLib() {
    var b = document.getElementById('fd-libpg');
    if (!libActive()) { if (b) b.remove(); return; }
    if (!b) {
      b = el('div', 'position:fixed;left:50%;transform:translateX(-50%);bottom:86px;z-index:2147483000;background:rgba(20,16,40,.95);color:#fff;border:1px solid #ffd400;border-radius:22px;padding:5px 8px;font:600 13px system-ui,sans-serif;display:flex;align-items:center;gap:6px;box-shadow:0 4px 16px rgba(0,0,0,.6);white-space:nowrap');
      b.id = 'fd-libpg';
      document.body.appendChild(b);
      b.addEventListener('click', function (e) { var t = e.target.closest('[data-p]'); if (!t) return; var v = t.getAttribute('data-p'); if (v === 'x') libExit(); else if (v === 'menu') { panelOpen = true; panelRefresh(); } else libGo(+v); });
    }
    var btn = function (lab, v, dis) { return '<button data-p="' + v + '"' + (dis ? ' disabled' : '') + ' style="background:' + (dis ? 'transparent' : '#7c4dff') + ';color:#fff;border:0;border-radius:14px;padding:4px 9px;font:700 13px system-ui;opacity:' + (dis ? '.35' : '1') + '">' + lab + '</button>'; };
    b.innerHTML = btn('◀', libPageN - 1, libPageN <= 1) + '<span data-p="menu" style="padding:0 4px">📚 ' + libPageN + ' / ' + libPages + '</span>' + btn('▶', libPageN + 1, libPageN >= libPages) + btn('✕', 'x');
  }
  function libPanel() {
    var M = lmeta || {}, h = '<div style="color:#9f95c9;font-size:12px;margin:6px 0 2px">📚 BIBLIOTECA (toate filmele pe telefon)</div>';
    if (lrun && !lrun.bg) return h + '<div style="font-size:12.5px;color:#cfc3ff;margin:2px 0 6px">Se descarcă… ' + fmt((M.sync && M.sync.off) || 0) + ' filme</div>' + chip('Pauză', false, 'lib:pause') + chip('🗑 Anulează și șterge', false, 'lib:del') + '<hr style="border:0;border-top:1px solid rgba(255,255,255,.1);margin:10px 0">';
    var nightChips = '<div style="margin:4px 0">' + chip('🌙 Noaptea automat: ' + (libNightOn() ? 'pornit' : 'oprit'), libNightOn(), 'lib:night') + '</div><div style="color:#9f95c9;font-size:11px;margin:0 0 6px">Între 00:00 și 07:00, doar pe Wi-Fi: se descarcă / se actualizează singură (pe telefon și cu aplicația închisă). Ziua nu mai descarcă nimic singură.</div>';
    if (!M.count && !M.sync) return h + nightChips + chip('⬇ Descarcă toate filmele (o singură dată)', true, 'lib:sync') +
      '<div style="color:#9f95c9;font-size:11px;margin:2px 0 6px">Nu e obligatorie: aplicația merge și fără ea. Cca 130.000 de filme, ~1 oră (cât răspunde site-ul), de preferat pe Wi-Fi, cu bară de progres; poți folosi aplicația între timp, iar dacă o închizi, continuă de unde a rămas. Apoi: pagini de 1.000, sortate / filtrate peste toate filmele, fără reîncărcări. Filmele noi vin singure, iar cele scoase de site dispar singure (verificare săptămânală).</div><hr style="border:0;border-top:1px solid rgba(255,255,255,.1);margin:10px 0">';
    var when = function (t) { if (!t) return '—'; var d = Math.round((Date.now() - t) / 86400000); return d <= 0 ? 'azi' : d === 1 ? 'ieri' : 'acum ' + d + ' zile'; };
    if (M.sync && !lrun) h += chip('⬇ Continuă descărcarea (' + fmt(M.sync.off) + ' până acum)', true, 'lib:sync') + (M.sync.paused ? '<span style="font-size:12px;color:#ffd36e"> ⏸ în pauză — nu pornește singură</span>' : '');
    var k = lstate && lstate.on ? lstate.key : libFilterKey(location.pathname);
    h += '<div style="font-size:12.5px;color:#cfc3ff;margin:2px 0 6px">' + fmt(M.count || 0) + ' filme pe telefon · actualizată ' + when(Math.max(M.lastCheck || 0, M.lastFull || 0)) + ' (se ține minte: data viitoare ia doar ce e nou și scoate ce a dispărut)' + (lrun && lrun.bg ? ' · se verifică acum în fundal' : '') + '</div>';
    if (libActive()) {
      h += '<div style="margin:2px 0 4px;font-size:12.5px">Ești în bibliotecă: <b>' + libKeyName(k) + '</b> · ' + fmt(libTotal) + ' filme · pagina ' + libPageN + ' / ' + libPages + '</div><div style="max-height:22vh;overflow:auto">';
      for (var i = 1; i <= libPages; i++) h += chip(String(i), i === libPageN, 'lib:page:' + i);
      h += '</div>' + chip('✕ Ieși din bibliotecă', false, 'lib:exit');
    } else h += chip('📚 Arată ' + libKeyName(k) + ' din bibliotecă', true, 'lib:show') + (k !== 'all' ? chip('📚 Toate filmele', false, 'lib:all') : '') +
      (/^app:/.test(keyOfPath(location.pathname) || '') ? '<div style="color:#9f95c9;font-size:11px">Pe aplicații biblioteca nu poate filtra (site-ul nu spune din ce aplicație e fiecare film): îți arată toate filmele.</div>' : '');
    h += nightChips;
    h += '<div style="margin-top:4px">' + chip(lchk ? '⏳ Actualizez… categoria ' + lchk.cat + ' / ' + lchk.cats : '🔄 Actualizează acum (doar filmele noi + cele scoase)', true, 'lib:chk') + chip('⬇ Descarcă iar tot', false, 'lib:full') + chip('🗑 Șterge biblioteca', false, 'lib:del') + '</div>';
    return h + '<div style="color:#9f95c9;font-size:11px;margin:4px 0 6px">Sortarea și filtrele de mai jos (Episoade, A–Z, Cele mai noi, Cele mai văzute, Doar EN/RO, Văzute) se aplică peste toată biblioteca.</div><hr style="border:0;border-top:1px solid rgba(255,255,255,.1);margin:10px 0">';
  }
  // 🌙 noaptea, automat: intre 00:00 si 07:00, pe Wi-Fi, biblioteca se descarca / se actualizeaza singura
  // (cu aplicatia deschisa aici; cu ea inchisa, pe Android o porneste din ora in ora o sarcina a telefonului)
  function libNightOn() { try { return localStorage.getItem('fd:libNight') !== '0'; } catch (e) { return true; } }
  function nightHour() { var h = new Date().getHours(); return h >= 0 && h < 7; }
  // 🌙 reimprospatarea de noapte: lista fiecarei categorii / sectiuni de la site (impreuna = toate filmele). Din ele:
  //  - biblioteca: filmele noi intra, iar cele care nu mai apar nicaieri sunt scoase (dupa ce intrebam site-ul ca nu mai exista)
  //  - listele pentru sortarea pe categorie sunt tinute minte, ca ziua sa se deschida imediat
  var NR_SP = ['sp:18-plus', 'sp:for-women', 'sp:for-men', 'sp:ai', 'sp:asian'];
  function nrToday() { var d = new Date(); if (d.getHours() < 7) d.setDate(d.getDate() - 1); return d.toDateString(); } // „noaptea de azi” incepe seara
  function nightRefresh(done) {
    done = done || function () { };
    if (lrun || lchk) return done('busy');
    metaLoad().then(function (M) {
      if (!M.count || M.sync) return done('none');
      var C = lchk = { stop: false, req: 0, cat: 0, cats: 0, del: 0, nr: true };
      var fin = function (r) { if (lchk === C) lchk = null; metaSave(); panelRefresh(); done(r); };
      var go = function () {
        var N = M.nr, keys = N.keys; C.cats = keys.length;
        (function nextKey() {
          if (C.stop) return fin('stop');
          if (N.i >= keys.length) return finish();
          var key = keys[N.i], q = sectionQuery(key), items = [], have = {}, off = 0, tot = 0;
          C.cat = N.i + 1;
          (function nextPage() {
            if (C.stop) return fin('stop');
            apiGet(off, q).then(function (d) {
              var res = (d && d.results) || [];
              if (d && d.total) tot = d.total;
              try { learn(d, 0); } catch (e) { }
              res.forEach(function (x) { var id = idOf(x.path); if (!id || have[id]) return; have[id] = 1; items.push({ id: id, t: x.title || id, img: (x.posters && x.posters.vertical) || '', e: x.episodeCount || 0, v: (x.counts && x.counts.views) || 0, n: off + items.length, h: x.hot ? (x.heat || 1) : 0 }); });
              return ltx('f', 'readwrite', function (st) {
                var o = { v: 0 };
                res.forEach(function (x, i) {
                  if (!x || !x.id) return;
                  var g = st.get(x.id);
                  g.onsuccess = function () {
                    var old = g.result;
                    if (old && old._s2 === N.id) return;
                    x._s = old ? old._s : 0; x._n = old ? old._n : OFFMAX + 50 + ((off + i) / Math.max(1, tot)) * 60000 + N.i / 1000;
                    x._s2 = N.id; x._x = slim(x); st.put(x, x.id); if (!old) o.v++; // date proaspete (ex. episoade noi) si pentru filmele stiute
                  };
                });
                return o;
              }).then(function (added) {
                if (added) { M.count += added; N.added = (N.added || 0) + added; lidx = null; }
                if (res.length < 50 || off + 50 > OFFMAX) {
                  fullPut(key, { at: Date.now(), items: items }); fullMem[key] = items;
                  N.i++; metaSave(); return setTimeout(nextKey, Math.max(700, lslow));
                }
                off += 50; setTimeout(nextPage, Math.max(700, lslow));
              });
            }, function () { fin('net'); });
          })();
        })();
        // filmele care n-au aparut in nicio lista: banuite scoase; intrebam site-ul de fiecare (pana la 400 pe noapte)
        function finish() {
          ltx('f', 'readonly', function (st) {
            var o = { v: [] }, q = st.openCursor();
            q.onsuccess = function () { var c = q.result; if (!c) return; if (c.value._s2 !== N.id) o.v.push({ k: c.key, pid: idOf(c.value.path) }); c.continue(); };
            return o;
          }).then(function (cand) {
            cand = (cand || []).slice(0, 400);
            var gone = [];
            return cand.reduce(function (pr, x) {
              return pr.then(function () {
                if (C.stop || !x.pid) return;
                return new Promise(function (ok) { setTimeout(ok, Math.max(600, lslow)); }).then(function () {
                  return ofetch.call(window, '/api/public/read/series/' + encodeURIComponent(x.pid) + '?locale=ro-RO', { credentials: 'include', headers: { Accept: 'application/json' } })
                    .then(function (r) { if (r.status === 404 || r.status === 410) gone.push(x.k); }, function () { });
                });
              });
            }, Promise.resolve()).then(function () {
              if (C.stop) return fin('stop');
              return (gone.length ? ltx('f', 'readwrite', function (st) { gone.forEach(function (k) { st.delete(k); }); }) : Promise.resolve()).then(function () {
                M.count = Math.max(0, M.count - gone.length); N.removed = gone.length; N.doneDay = N.day; M.lastCheck = Date.now(); M.lastFull = Date.now(); lidx = null;
                fin('ok');
              });
            });
          });
        }
      };
      if (!M.nr || M.nr.day !== nrToday()) {
        libCats().then(function (cats) { M.nr = { id: Date.now(), day: nrToday(), i: 0, keys: cats.map(function (c) { return 'cat:' + c; }).concat(NR_SP), added: 0 }; metaSave(); libInc(true, go); });
      } else go();
    });
  }
  function nrDoneToday() { return !!(lmeta && lmeta.nr && lmeta.nr.doneDay === nrToday()); }
  function libNightGo(force) {
    if (lrun || lchk || metered() || (!force && (!libNightOn() || !nightHour()))) return Promise.resolve(false);
    return metaLoad().then(function (M) {
      if (M.sync || !M.count) { // prima descarcare (sau una neterminata): continua
        if (!M.sync) M.sync = { id: Date.now(), off: 0, bg: true, t0: Date.now(), got: 0 };
        M.sync.paused = false; metaSave();
        libSync(true, true); return true;
      }
      if (nrDoneToday()) { window.__fdNight.state = 'done'; return false; }
      // biblioteca exista: lista fiecarei categorii (filme noi + scoase + liste pentru sortare), reluabila de unde a ramas
      window.__fdNight.state = 'check';
      nightRefresh(function (r) { window.__fdNight.state = r === 'ok' ? 'done' : 'idle'; });
      return true;
    });
  }
  window.__fdNight = {
    state: '',
    run: function () { window.__fdNight.state = 'start'; libNightGo(true).then(function (ok) { if (!ok && window.__fdNight.state !== 'done') window.__fdNight.state = 'idle'; }); },
    err: function () { return lslow + ' ' + lerr; },
    stop: function () { if (lrun) lrun.stop = true; if (lchk) lchk.stop = true; },
    refresh: function (cb) { nightRefresh(function (r) { cb && cb(r, lmeta && lmeta.count); }); },
    check: function (cb) { libCheck(function (r) { cb && cb(r, lmeta && lmeta.count, lchk); }); },
    poll: function () { var S = lmeta && lmeta.sync; if (window.__fdNight.state === 'done') return 'done'; if (lrun) return 'run ' + ((S && S.off) || 0); if (lchk) return 'check ' + lchk.cat + '/' + lchk.cats; return lmeta && !lmeta.sync && lmeta.count && nrDoneToday() ? 'done' : (window.__fdNight.state || 'idle'); }
  };
  // pauza ramane pauza: nu mai porneste singura la urmatoarea deschidere
  function libPause() { if (lrun) lrun.stop = true; if (lmeta && lmeta.sync) { lmeta.sync.paused = true; metaSave(); } setTimeout(function () { libBar(); panelRefresh(); }, 300); }
  function libClick(a) {
    if (a === 'lib:sync') { if (lmeta && lmeta.sync) { lmeta.sync.paused = false; metaSave(); } libSync(false); return true; }
    if (a === 'lib:pause') { libPause(); return true; }
    if (a === 'lib:night') { var on = !libNightOn(); try { localStorage.setItem('fd:libNight', on ? '1' : '0'); } catch (e) { } sendBridge('fd:libnight:' + (on ? '1' : '0')); fdToast(on ? '🌙 Biblioteca se descarcă singură noaptea (00:00–07:00, pe Wi-Fi).' : 'Descărcarea de noapte e oprită.'); panelRefresh(); return true; }
    if (a === 'lib:show') { libGo(1); return true; }
    if (a === 'lib:all') { libGo(1, 'all'); return true; }
    if (a === 'lib:hot') { libGo(1, 'hot'); return true; }
    if (a === 'lib:exit') { libExit(); return true; }
    if (a.indexOf('lib:page:') === 0) { libGo(+a.slice(9)); return true; }
    if (a === 'lib:chk') { if (!lchk) { fdToast('🔄 Caut filmele noi și pe cele scoase de pe site (fără să descarc iar tot)…'); libCheck(function (r) { fdToast(r === 'ok' ? '📚 Biblioteca e la zi.' : r === 'full' ? 'S-au schimbat prea multe; o reverific noaptea (sau „Descarcă iar tot”).' : 'N-am putut termina acum; reîncerc mai târziu.'); panelRefresh(); }); panelRefresh(); } return true; }
    if (a === 'lib:full') { metaLoad().then(function (M) { if (!M.sync) M.sync = { id: Date.now(), off: 0, bg: false, t0: Date.now(), got: 0 }; libSync(false); }); return true; }
    if (a === 'lib:del') {
      if (confirm('Oprești și ștergi biblioteca de pe telefon? Aplicația merge la fel fără ea (Cele mai noi pe pagini, Văzute, Mai târziu, HOT, filtrele). O poți descărca din nou oricând.')) { if (lrun) lrun.stop = true; var bb = document.getElementById('fd-libbar'); if (bb) bb.remove(); ltx('f', 'readwrite', function (s) { s.clear(); }); lmeta = { count: 0, lastFull: 0, lastInc: 0, sync: null, minN: 0 }; metaSave(); lidx = null; if (lstate) libExit(); }
      return true;
    }
    return false;
  }
  function libStart() {
    metaLoad().then(function () {
      panelRefresh();
      if (libActive()) libPrepare();
      if (lmeta && lmeta.sync && !lmeta.sync.bg && !lmeta.sync.paused) setTimeout(function () { if (!lrun) libSync(false); }, 3000); // descarcarea pornita de tine continua dupa reincarcare
      setTimeout(libInc, 4000);
      setTimeout(libWeekly, 15000);
      sendBridge('fd:libnight:' + (libNightOn() ? '1' : '0'));
      setInterval(function () { libNightGo(false); }, 5 * 60 * 1000); setTimeout(function () { libNightGo(false); }, 20000);
    });
  }

  var NK = 'fd:knownNew', newIds = {}, newCount = 0, newAt = 0;
  // cand a aparut fiecare film nou (vazut prima data in lista „Noi”); 0 = era deja cand am inceput sa urmarim
  var FSK = 'fd:first', firstAt = (function () { try { return JSON.parse(localStorage.getItem(FSK) || '{}') || {}; } catch (e) { return {}; } })();
  function firstSave() { var k = Object.keys(firstAt); if (k.length > 4000) { var o = {}; k.slice(k.length - 3000).forEach(function (x) { o[x] = firstAt[x]; }); firstAt = o; } try { localStorage.setItem(FSK, JSON.stringify(firstAt)); } catch (e) { } }
  function firstLearn(ids) {
    var empty = !Object.keys(firstAt).length, now = Date.now(), ch = false;
    var nw = [];
    ids.forEach(function (x) { if (x && !(x in firstAt)) { firstAt[x] = empty ? 0 : now; ch = true; if (!empty) nw.push(x); } });
    if (ch) firstSave();
    // data exacta de pe site pentru cele noi (putine cereri), ca eticheta sa fie corecta si daca n-ai deschis aplicatia cateva zile
    if (nw.length && !metered()) try { pubFetch(nw.slice(0, 60), function () { paintEps(); }, true); } catch (e) { }
  }
  // eticheta de pe poza: aparut azi / de 1–5 zile (data de pe site daca o stim, altfel cand l-am vazut prima data)
  function ageLabel(id) {
    var P = pubAt || {}, F = firstAt || {}, t = P[id] > 0 ? P[id] : F[id] > 0 ? F[id] : 0;
    if (!t) return '';
    var d0 = new Date(); d0.setHours(0, 0, 0, 0);
    var days = Math.max(0, Math.ceil((d0.getTime() - t) / 86400000));
    if (days > 5) return '';
    return days === 0 ? '🆕 azi' : days === 1 ? '🆕 1 zi' : '🆕 ' + days + ' zile';
  }
  function known() { try { return JSON.parse(localStorage.getItem(NK) || 'null'); } catch (e) { return null; } }
  function checkNew(force) {
    if (!force && (metered() || Date.now() - newAt < 30 * 60 * 1000)) return;
    newAt = Date.now();
    ofetch.call(window, '/api/catalogue?sort=new&limit=80', { credentials: 'include', headers: { Accept: 'application/json' } })
      .then(function (r) { return r.ok ? r.json() : {}; })
      .then(function (d) {
        var ids = ((d && d.results) || []).map(function (x) { return idOf(x.path); }).filter(Boolean);
        learn(d, 0); learned();
        if (!ids.length) return;
        firstLearn(ids);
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

  // ---------------------------------------------------------- 7b. "Mai tarziu" (lista ta) si HOT (proaspat de la site)
  var LATERK = 'fd:later', laterIds = {}, HINFK = 'fd:hotInfo', hotInfo = {};
  function laterGet() { try { return JSON.parse(localStorage.getItem(LATERK) || '[]') || []; } catch (e) { return []; } }
  function laterSet(l) { try { localStorage.setItem(LATERK, JSON.stringify(l)); } catch (e) { } laterIds = {}; l.forEach(function (x) { laterIds[x.id] = 1; }); }
  laterSet(laterGet());
  try { hotInfo = JSON.parse(localStorage.getItem(HINFK) || '{}') || {}; } catch (e) { hotInfo = {}; }
  function hotInfoSave() { try { localStorage.setItem(HINFK, JSON.stringify(hotInfo)); } catch (e) { } }
  function cardInfo(id) {
    var a = [].filter.call(document.querySelectorAll('a[href*="/show/' + id + '"]'), function (x) { return !x.closest('#fd-ov'); })[0], li = a && (a.closest('li') || a.closest('article'));
    var img = li && li.querySelector('img'), t = a && (a.title || ((a.querySelector('[class*="_title_"]') || a).textContent || '').trim()), hi = hotInfo[id] || {};
    if (!a && typeof npg !== 'undefined') { var pi = npg.items.filter(function (x) { return x.id === id; })[0]; if (pi) hi = { t: hi.ro && hi.t ? hi.t : pi.t, img: pi.img, e: pi.e }; }
    return { id: id, t: t || hi.t || id, img: img ? (img.currentSrc || img.src) : hi.img || '', e: eps[id] || hi.e || 0, at: Date.now() };
  }
  function laterToggle(id) {
    var l = laterGet(), i = -1;
    l.forEach(function (x, k) { if (x.id === id) i = k; });
    if (i >= 0) { l.splice(i, 1); fdToast('Scos din „Mai târziu”.'); }
    else { l.unshift(cardInfo(id)); fdToast('🔖 Adăugat la „Mai târziu” (' + l.length + ').'); if (!metered()) pubFetch([id], null, true); }
    laterSet(l); paintEps(); panelRefresh();
    if (document.getElementById('fd-ov') && ovKind) ovShow(ovKind);
  }
  window.addEventListener('click', function (e) {
    var b = hitBtn(e, '.fd-later');
    if (!b) return;
    e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
    laterToggle(b.getAttribute('data-id'));
  }, true);
  ['pointerdown', 'mousedown', 'touchstart', 'pointerup', 'mouseup', 'touchend'].forEach(function (t) {
    window.addEventListener(t, function (e) { if (hitBtn(e, '.fd-later') || (e.target && e.target.closest && e.target.closest('#fd-ov button'))) e.stopPropagation(); }, true);
  });
  window.addEventListener('click', function (e) {
    var b = hitBtn(e, '.fd-hot');
    if (!b || b.closest('#fd-ov')) return;
    e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
    hotToggle(b.getAttribute('data-id'));
  }, true);
  ['pointerdown', 'mousedown', 'touchstart', 'pointerup', 'mouseup', 'touchend'].forEach(function (t) {
    window.addEventListener(t, function (e) { if (hitBtn(e, '.fd-hot')) e.stopPropagation(); }, true);
  });
  // HOT: site-ul pune flacari doar pe cateva zeci de filme (cele "fierbinti" acum) si le schimba des.
  // Le luam proaspat din topul celor mai populare (o data la cateva ore), plus cele vazute in liste.
  function hotRefresh(force) {
    var at = 0; try { at = +localStorage.getItem('fd:hotAt') || 0; } catch (e) { }
    if (!force && (metered() || Date.now() - at < 6 * 3600 * 1000)) return Promise.resolve();
    if (hotBusy) return hotBusy;
    var fresh = {}, freshI = {};
    var offs = []; for (var o = 0; o < 1500; o += 50) offs.push('offset=' + o);
    for (var o2 = 0; o2 < 600; o2 += 50) offs.push('mark=porn&offset=' + o2); // 18+ are topul lui separat
    hotBusy = offs.reduce(function (pr, off) {
      return pr.then(function () {
        return ofetch.call(window, '/api/catalogue?sort=popular&limit=50&' + off, { credentials: 'include', headers: { Accept: 'application/json' } })
          .then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
            ((d && d.results) || []).forEach(function (x) {
              var id = idOf(x.path); if (!id || !x.hot) return;
              fresh[id] = x.heat || 1;
              freshI[id] = { t: (hotInfo[id] && hotInfo[id].ro) ? hotInfo[id].t : x.title, ro: hotInfo[id] && hotInfo[id].ro, img: x.posters && x.posters.vertical || '', e: x.episodeCount || 0, v: (x.counts && x.counts.views) || 0 };
            });
            learn(d, 0);
          }, function () { });
      });
    }, Promise.resolve()).then(function () {
      if (Object.keys(fresh).length) {
        hotIds = fresh; hotInfo = freshI;
        try { localStorage.setItem(HK, JSON.stringify(hotIds)); localStorage.setItem('fd:hotAt', String(Date.now())); } catch (e) { }
        hotInfoSave();
      }
      hotBusy = null; paintEps(); panelRefresh();
      if (ovKind === 'hot' && document.getElementById('fd-ov')) ovShow('hot');
    });
    return hotBusy;
  }
  var hotBusy = null, ovKind = '';
  function lang2() { return (location.pathname.match(/^\/([a-z]{2})(\/|$)/) || [])[1] || 'ro'; }
  function ovItems(kind) {
    if (kind === 'search') return srch.items.filter(function (x) { return !seen[x.id]; }).map(function (x) { var y = {}; for (var k in x) y[k] = x[k]; y.e = eps[x.id] || x.e; y.h = 0; return y; });
    if (kind === 'newpg') { var er0 = epRange(), en0 = onlyEnRo(); return npg.items.filter(function (x) { return !seen[x.id] && epOk(eps[x.id] || x.e, er0) && (!en0 || okLang(x.id)); }); }
    if (kind === 'later') return laterGet().filter(function (x) { return !seen[x.id]; }).map(function (x) { var y = {}; for (var k in x) y[k] = x[k]; y.e = eps[x.id] || x.e; return y; });
    if (kind === 'seen') {
      var lm = {}; laterGet().forEach(function (x) { lm[x.id] = x; });
      return Object.keys(seen).sort(function (a, b) { return seen[b] - seen[a]; }).map(function (id) {
        var i = seenInfo[id] || lm[id] || hotInfo[id] || {};
        return { id: id, t: i.t || id.replace(/-[0-9a-f]{8}$/, '').replace(/-/g, ' '), img: i.img || '', e: eps[id] || i.e || 0 };
      });
    }
    var hs = {}; for (var k1 in hotIds) hs[k1] = 1; for (var k2 in hotMine) hs[k2] = 1;
    return Object.keys(hs).filter(function (id) { return !hotOff[id] && !seen[id]; }).map(function (id) { var i = hotInfo[id] || {}; return { id: id, t: i.t || id.replace(/-[0-9a-f]{8}$/, '').replace(/-/g, ' '), img: i.img || '', e: eps[id] || i.e || 0, h: hotIds[id] || 0, m: hotMine[id] || 0, v: i.v || 0 }; })
      .sort(function (a, b) { return (b.m ? 1 : 0) - (a.m ? 1 : 0) || b.m - a.m || b.h - a.h || b.v - a.v; });
  }
  // aceeasi sortare ca in panou (o alegi o data, se aplica peste tot), si in listele tale
  var ovLibMap = null, ovLibAsked = false;
  function ovLib() {
    if (ovLibMap) return ovLibMap;
    if (typeof lidx !== 'undefined' && lidx) { ovLibMap = {}; lidx.forEach(function (x) { ovLibMap[x.id] = x; }); return ovLibMap; }
    if (!ovLibAsked) {
      ovLibAsked = true; // biblioteca (daca ai descarcat-o) stie cat de nou si cat de vazut e fiecare film
      metaLoad().then(function (m) { if (m && m.count) return libIndex().then(function () { ovLibMap = null; if (ovKind && document.getElementById('fd-ov')) ovShow(ovKind); }); }, function () { });
    }
    return {};
  }
  // ---------- „Cele mai noi” pe toata categoria, pe pagini de cate 100: ordinea vine gata facuta de la site
  // (lista categoriei, sortata „cele mai noi”), deci merge pana la ultimul film, fara sa citim nimic in plus
  var NPP = 100, npg = { key: '', page: 1, total: 0, items: [], busy: false, err: '', sort: 'new', prog: '' }, npgCache = {};
  try { var np0 = JSON.parse(sessionStorage.getItem('fd:npg') || 'null'); if (np0 && np0.key) { npg.key = np0.key; npg.page = np0.page || 1; npg.total = np0.total || 0; npg.sort = np0.sort || 'new'; } } catch (e) { }
  function npgSave() { try { sessionStorage.setItem('fd:npg', JSON.stringify({ key: npg.key, page: npg.page, total: npg.total, sort: npg.sort })); } catch (e) { } }
  var NPS = { 'new': '📅 Cele mai noi', epd: '🎞 Episoade ↓', epa: '🎞 Episoade ↑', az: '🔤 A–Z' };
  // ---- sortare pe TOATA categoria (episoade / alfabetic): avem nevoie de toata lista categoriei
  //      din biblioteca (daca e descarcata) sau o luam o data de la site si o tinem minte o zi
  var fullMem = {}, fullBusy = {};
  function fullDb() {
    return new Promise(function (ok) {
      try { var r = indexedDB.open('fdfull', 1); r.onupgradeneeded = function () { r.result.createObjectStore('k'); }; r.onsuccess = function () { ok(r.result); }; r.onerror = function () { ok(null); }; } catch (e) { ok(null); }
    });
  }
  function fullGet(key) { return fullDb().then(function (d) { if (!d) return null; return new Promise(function (ok) { try { var q = d.transaction('k').objectStore('k').get(key); q.onsuccess = function () { ok(q.result || null); }; q.onerror = function () { ok(null); }; } catch (e) { ok(null); } }); }); }
  function fullPut(key, v) { fullDb().then(function (d) { if (d) try { d.transaction('k', 'readwrite').objectStore('k').put(v, key); } catch (e) { } }); }
  function keyOk(x, k) { // filmul din biblioteca e in categoria / sectiunea k?
    if (k === 'all') return true;
    var p = k.split(':'), v = p[1];
    if (p[0] === 'cat') return x.c.indexOf(v) >= 0;
    if (p[0] === 'sp') return x.m.indexOf(v === '18-plus' ? 'porn' : v) >= 0 || x.m.indexOf(v) >= 0;
    return false;
  }
  function fullLoad(key, prog) {
    if (fullMem[key]) return Promise.resolve(fullMem[key]);
    if (fullBusy[key]) return fullBusy[key];
    // biblioteca doar pentru „toate filmele”: la categorii / 18+ site-ul alege filmele dupa reguli pe care datele din lista
    // nu le arata (la 18+ biblioteca gasea doar ~550 din 5.300), asa ca luam lista categoriei chiar de la site
    var libReady = key === 'all' && lmeta && lmeta.count && !lmeta.sync;
    return fullBusy[key] = (libReady ? libIndex().then(function (ix) {
      return ix.filter(function (x) { return keyOk(x, key); }).map(function (x) { return { id: x.pid, t: x.t, e: x.e, v: x.v, n: x.n, lid: x.id, h: x.h || 0 }; });
    }) : Promise.all([fullGet(key), apiGet(0, sectionQuery(key)).then(function (d) { return (d && d.total) || 0; }, function () { return 0; })]).then(function (v) {
      var c = v[0], T = v[1];
      // lista tinuta minte e buna doar daca are (aproape) cate filme are site-ul acum; altfel o luam din nou
      if (c && c.items && c.items.length && Date.now() - c.at < 36 * 3600000 && (!T || Math.abs(c.items.length - T) <= Math.max(3, T * 0.005))) return c.items;
      if (key === 'all') return Promise.reject('all');
      var items = [], have = {}, off = 0, q = sectionQuery(key);
      return new Promise(function (ok, no) {
        (function next() {
          apiGet(off, q).then(function (d) {
            var res = (d && d.results) || [];
            try { learn(d, 0); } catch (e) { }
            res.forEach(function (x) { var id = idOf(x.path); if (!id || have[id]) return; have[id] = 1; items.push({ id: id, t: x.title || id, img: (x.posters && x.posters.vertical) || '', e: x.episodeCount || 0, v: (x.counts && x.counts.views) || 0, n: off + items.length, h: x.hot ? (x.heat || 1) : 0 }); });
            prog(items.length, (d && d.total) || 0);
            if (res.length < 50 || off + 50 > OFFMAX) { fullPut(key, { at: Date.now(), items: items }); return ok(items); }
            off += 50; setTimeout(next, Math.max(700, lslow));
          }, no);
        })();
      });
    })).then(function (items) { fullMem[key] = items; delete fullBusy[key]; return items; }, function (e) { delete fullBusy[key]; throw e; });
  }
  function fullSorted(items, m) {
    var er = epRange(), en = onlyEnRo(), l = items.filter(function (x) { return !seen[x.id] && epOk(eps[x.id] || x.e, er) && (!en || okLang(x.id)); });
    if (m === 'epd') l.sort(function (a, b) { return (b.e || 0) - (a.e || 0) || a.n - b.n; });
    else if (m === 'epa') l.sort(function (a, b) { return (a.e || 1e9) - (b.e || 1e9) || a.n - b.n; });
    else if (m === 'az') { coll = coll || new Intl.Collator('ro', { sensitivity: 'base', numeric: true }); l.sort(function (a, b) { var ta = (hotInfo[a.id] && hotInfo[a.id].ro && hotInfo[a.id].t) || a.t, tb = (hotInfo[b.id] && hotInfo[b.id].ro && hotInfo[b.id].t) || b.t; return coll.compare(ta, tb); }); }
    else l.sort(function (a, b) { return a.n - b.n; });
    return l;
  }
  // posterele pentru filmele din biblioteca (indexul tine doar datele mici)
  function fullImgs(list) {
    var need = list.filter(function (x) { return !x.img && x.lid; });
    if (!need.length) return Promise.resolve();
    return ltx('f', 'readonly', function (st) { need.forEach(function (x) { var q = st.get(x.lid); q.onsuccess = function () { var r = q.result; if (r) { x.img = (r.posters && r.posters.vertical) || ''; x.t = x.t || r.title; } }; }); });
  }
  function npgFull(page) {
    var key = npg.key, m = npg.sort;
    npg.busy = true; npg.items = []; npg.prog = ''; ovShow('newpg');
    fullLoad(key, function (n, t) { npg.prog = fmt(n) + (t ? ' / ' + fmt(t) : ''); if (ovKind === 'newpg' && npg.busy) { var el0 = document.getElementById('fd-npprog'); if (el0) el0.textContent = npg.prog; } }).then(function (items) {
      if (npg.key !== key || npg.sort !== m) return;
      var l = fullSorted(items, m);
      npg.total = l.length; npg.raw = items.length;
      page = Math.min(Math.max(1, page), npgPages()); npg.page = page; npgSave();
      var sl = l.slice((page - 1) * NPP, page * NPP);
      return fullImgs(sl).then(function () {
        if (npg.key !== key || npg.sort !== m || npg.page !== page) return;
        npg.items = sl; npg.busy = false;
        if (ovKind === 'newpg') { ovShow('newpg'); var o = document.getElementById('fd-ov'); if (o) o.scrollTop = 0; }
      });
    }, function (e) {
      npg.busy = false;
      npg.err = e === 'all' ? 'Pentru sortarea peste toate cele ~125.000 de filme e nevoie de 📚 bibliotecă (⚙ → Bibliotecă). Pe fiecare categorie merge și fără ea.' : 'Lista nu s-a putut încărca (internet / site). Încearcă din nou.';
      if (ovKind === 'newpg') ovShow('newpg');
    });
  }
  function npgSortChips() {
    var b = function (k) { var on = npg.sort === k; return '<button data-ov="npsort:' + k + '" style="border:1px solid ' + (on ? '#a78bfa' : 'rgba(255,255,255,.22)') + ';background:' + (on ? 'linear-gradient(135deg,#7c4dff,#ec4899)' : 'rgba(255,255,255,.08)') + ';color:#fff;border-radius:14px;padding:7px 11px;font:700 13px system-ui,sans-serif;margin:0 5px 6px 0;cursor:pointer">' + NPS[k] + '</button>'; };
    return '<div style="display:flex;flex-wrap:wrap;margin:0 0 6px">' + b('new') + b('epd') + b('epa') + b('az') + '</div>';
  }
  function npgPages() { return Math.max(1, Math.ceil((npg.total || 0) / NPP)); }
  // data aparitiei pentru filmele de sus dintr-o lista „cele mai noi”: le luam pe rand, de sus, si ne oprim la primul
  // film mai vechi de 5 zile (lista e in ordinea noutatii, deci toate de sub el sunt si mai vechi) -> putine cereri
  var dwTok = 0;
  function dateWalk(ids, onUpd) {
    var tok = ++dwTok, i = 0, lim = Date.now() - 6 * 86400000, got = 0, oldRun = 0;
    // lista site-ului e doar aproximativ in ordinea datei: ne oprim abia dupa 5 filme vechi la rand
    var isOld = function (id) { return pubAt[id] > 0 && pubAt[id] < lim; };
    (function next() {
      if (tok !== dwTok) return;
      while (i < ids.length && pubAt[ids[i]]) { oldRun = isOld(ids[i]) ? oldRun + 1 : 0; if (oldRun >= 5) break; i++; } // stiute: trecem mai departe
      if (i >= ids.length || oldRun >= 5 || got >= 150) { if (got) { pubSave(); onUpd(); } return; } // am ajuns la cele vechi
      var id = ids[i], lg = (location.pathname.match(/^\/([a-z]{2})(\/|$)/) || [])[1] || 'ro';
      setTimeout(function () {
        if (tok !== dwTok) return;
        ofetch.call(window, '/api/public/read/series/' + encodeURIComponent(id) + '?locale=' + lg + '-' + lg.toUpperCase(), { credentials: 'include', headers: { Accept: 'application/json' } })
          .then(function (r) { return r.ok ? r.text() : ''; }, function () { return ''; })
          .then(function (t) {
            var m = String(t || '').match(/"publishedAt":"[^"]+"/g), best = 0;
            (m || []).forEach(function (x) { var v = Date.parse(x.slice(15, -1)); if (v && (!best || v < best)) best = v; });
            pubAt[id] = best || -1; got++; oldRun = isOld(id) ? oldRun + 1 : 0; i++;
            if (oldRun >= 5) { pubSave(); onUpd(); return; }
            if (got % 4 === 0) { pubSave(); onUpd(); }
            next();
          });
      }, got ? Math.max(500, lslow) : 0);
    })();
  }
  function npgDates() {
    if (ovKind !== 'newpg' || !npg.items.length || npg.sort !== 'new') return;
    var ids = npg.items.map(function (x) { return x.id; });
    dateWalk(ids, function () { if (ovKind !== 'newpg') return; var o = document.getElementById('fd-ov'), y = o ? o.scrollTop : 0; ovShow('newpg'); o = document.getElementById('fd-ov'); if (o) o.scrollTop = y; });
  }
  function npgOpen(page, sort) {
    var key = keyOfPath(location.pathname) || 'all';
    if (sort && sort !== npg.sort) { npg.sort = sort; npg.total = 0; page = 1; }
    if (npg.key !== key) { npg.total = 0; }
    if (npg.sort !== 'new') { npg.key = key; npg.err = ''; npgSave(); panelOpen = false; panelRefresh(); return npgFull(Math.max(1, (page | 0) || 1)); }
    page = Math.max(1, (page | 0) || 1);
    if (npg.total) page = Math.min(page, npgPages());
    npg.key = key; npg.page = page; npg.err = ''; npgSave();
    panelOpen = false; panelRefresh();
    var ck = key + '|' + page;
    function top() { var o = document.getElementById('fd-ov'); if (o) o.scrollTop = 0; }
    if (npgCache[ck]) { npg.items = npgCache[ck].items; npg.total = npgCache[ck].total; npg.busy = false; ovShow('newpg'); top(); return npgDates(); }
    npg.busy = true; npg.items = []; ovShow('newpg'); top();
    var off = (page - 1) * NPP, q = sectionQuery(key);
    Promise.all([0, 50].map(function (d) {
      return ofetch.call(window, '/api/catalogue?sort=new&limit=50&offset=' + (off + d) + q, { credentials: 'include', headers: { Accept: 'application/json' } })
        .then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; });
    })).then(function (ds) {
      var items = [], tot = 0, ok = false, have = {};
      ds.forEach(function (d) {
        if (!d) return; ok = true;
        if (typeof d.total === 'number') tot = d.total;
        try { learn(d, 0); } catch (e) { }
        (d.results || []).forEach(function (x) {
          var id = idOf(x.path); if (!id || have[id]) return; have[id] = 1;
          items.push({ id: id, t: (hotInfo[id] && hotInfo[id].ro && hotInfo[id].t) || x.title || id, img: (x.posters && x.posters.vertical) || '', e: x.episodeCount || eps[id] || 0, h: x.hot ? (x.heat || 1) : 0, v: (x.counts && x.counts.views) || 0 });
        });
      });
      if (npg.key !== key || npg.page !== page) return;
      npg.busy = false;
      if (ok) { npg.items = items; if (tot) npg.total = tot; npgCache[ck] = { items: items, total: npg.total }; npgSave(); }
      else npg.err = 'Pagina nu s-a putut încărca (internet / site). Apasă din nou pe pagină.';
      if (ovKind === 'newpg') { ovShow('newpg'); top(); npgDates(); }
    });
  }
  function npgPager(where) {
    var n = npgPages(), p = npg.page, bs = 'border:1px solid rgba(255,255,255,.22);background:rgba(255,255,255,.08);color:#fff;border-radius:12px;padding:7px 11px;font:700 13px system-ui,sans-serif;margin:0 4px 6px 0;cursor:pointer;';
    function b(lbl, pg, dis) { return '<button data-ov="pg:' + pg + '" style="' + bs + (dis ? 'opacity:.35;pointer-events:none' : '') + '">' + lbl + '</button>'; }
    return '<div style="display:flex;flex-wrap:wrap;align-items:center;margin:' + (where === 'bot' ? '16px 0 0' : '0 0 10px') + '">' +
      b('⏮ 1', 1, p <= 1) + b('◀ Înapoi', p - 1, p <= 1) +
      '<span style="margin:0 8px 6px 2px;font-weight:700">Pagina ' + fmt(p) + ' / ' + (npg.total ? fmt(n) : '…') + '</span>' +
      b('Înainte ▶', p + 1, npg.total && p >= n) + b(fmt(n) + ' ⏭', n, !npg.total || p >= n) +
      (where === 'top' ? '<span style="margin:0 0 6px 6px;white-space:nowrap">mergi la <input id="fd-pgin" type="number" inputmode="numeric" min="1" max="' + n + '" style="width:62px;padding:6px;border-radius:10px;border:1px solid rgba(255,255,255,.25);background:rgba(255,255,255,.08);color:#fff"> <button data-ov="pggo" style="' + bs + '">OK</button></span>' : '') +
      '</div>';
  }
  // butonul de sus, pe fiecare categorie / sectiune
  function npgBar() {
    if (isEpisode(location.pathname) || libActive()) return;
    var key = keyOfPath(location.pathname);
    var g = document.querySelector('ul[class*="_grid_"]');
    var bar = document.getElementById('fd-npbar');
    if (!key || !g) { if (bar) bar.remove(); return; }
    if (bar && bar.isConnected && bar.nextElementSibling === g && bar.__k === key) return;
    if (!bar) {
      bar = document.createElement('div'); bar.id = 'fd-npbar';
      bar.style.cssText = 'display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:6px 0 12px;padding:10px 12px;border-radius:14px;background:linear-gradient(135deg,rgba(124,77,255,.28),rgba(236,72,153,.22));border:1px solid rgba(167,139,250,.45);color:#fff;font:600 13px system-ui,sans-serif';
      bar.addEventListener('click', function (e) { var t = e.target.closest('[data-np]'); if (!t) return; e.preventDefault(); e.stopPropagation(); var k2 = keyOfPath(location.pathname) || 'all', s2 = t.getAttribute('data-np'); if (s2 === '1') s2 = 'new'; npgOpen(npg.key === k2 && npg.sort === s2 ? npg.page : 1, s2); }, true);
    }
    bar.__k = key;
    var bb = function (k) { return '<button data-np="' + k + '" style="border:0;border-radius:12px;padding:8px 12px;font:700 13px system-ui,sans-serif;color:#fff;cursor:pointer;background:' + (npg.key === key && npg.sort === k && npg.page > 1 ? 'linear-gradient(135deg,#7c4dff,#ec4899)' : 'rgba(124,77,255,.55)') + '">' + NPS[k] + '</button>'; };
    bar.innerHTML = '<span style="flex:1 1 100%;font-size:13px">Sortează <b>toată ' + (key === 'all' ? 'lista' : 'categoria') + '</b> (pe pagini de câte 100)' + (npg.key === key && npg.page > 1 ? ' · ai rămas la pagina ' + fmt(npg.page) + ' (' + NPS[npg.sort] + ')' : '') + ':</span>' +
      bb('new') + bb('epd') + bb('epa') + bb('az');
    g.parentNode.insertBefore(bar, g);
  }
  // data aparitiei pe platforma (din pagina filmului: cel mai vechi „publishedAt”), tinuta minte pentru totdeauna.
  // In listele tale („Mai tarziu”, „Vazute”, HOT) „Cele mai noi” = dupa data asta: nu mai citim toata lista site-ului.
  var PUBK = 'fd:pubAt', pubAt = {}, pubBusy = false;
  try { pubAt = JSON.parse(localStorage.getItem(PUBK) || '{}') || {}; } catch (e) { pubAt = {}; }
  function pubSave() { try { localStorage.setItem(PUBK, JSON.stringify(pubAt)); } catch (e) { } }
  function pubFetch(ids, done, quiet) {
    ids = ids.filter(function (id) { return id && !pubAt[id]; });
    if (!ids.length || pubBusy) { if (done) done(); return; }
    pubBusy = true;
    var n = ids.length, got = 0, alive = 0, k = 0, msgAt = 0, lg = (location.pathname.match(/^\/([a-z]{2})(\/|$)/) || [])[1] || 'ro';
    var loc = { ro: 'ro-RO', en: 'en-US' }[lg] || 'ro-RO';
    function fin() { if (--alive > 0) return; pubBusy = false; pubSave(); if (!quiet && !isEpisode(location.pathname)) fdToast('Gata: am aflat data apariției pentru ' + fmt(got) + ' filme.'); if (done) done(); }
    function worker() {
      if (k >= n) return fin();
      var id = ids[k++];
      ofetch.call(window, '/api/public/read/series/' + encodeURIComponent(id) + '?locale=' + loc, { credentials: 'include', headers: { Accept: 'application/json' } })
        .then(function (r) { return r.ok ? r.text() : ''; })
        .then(function (t) {
          var m = String(t || '').match(/"publishedAt":"[^"]+"/g), best = 0;
          (m || []).forEach(function (x) { var v = Date.parse(x.slice(15, -1)); if (v && (!best || v < best)) best = v; });
          pubAt[id] = best || -1; got++;
          if (!quiet && !isEpisode(location.pathname) && Date.now() - msgAt > 2500) { msgAt = Date.now(); fdToast('⏳ Aflu data apariției: ' + fmt(got) + ' / ' + fmt(n) + '…', 2500); }
          if (got % 25 === 0) pubSave();
        }, function () { })
        .then(worker);
    }
    for (var w = 0, nw = metered() ? 1 : 3; w < nw; w++) { alive++; worker(); }
  }
  function ovSort(items) {
    var m = sortMode(), er = epRange();
    if (er) items = items.filter(function (x) { return epOk(x.e, er); });
    if (!m) return items;
    var lb = ovLib();
    items.forEach(function (x) { var l = lb[x.id]; x._n = l ? l.n : (newRank[x.id] ? newRank[x.id] - 1e6 : 1e9); x._v = x.v || (l && l.v) || 0; if (!x.e && l) x.e = l.e; });
    if (m === 'desc') items.sort(function (a, b) { return (b.e || 0) - (a.e || 0); });
    else if (m === 'asc') items.sort(function (a, b) { return (a.e || 1e9) - (b.e || 1e9); });
    else if (m === 'az') { coll = coll || new Intl.Collator('ro', { sensitivity: 'base' }); items.sort(function (a, b) { return coll.compare(a.t || '', b.t || ''); }); }
    else if (m === 'new') items.sort(function (a, b) { return (pubAt[b.id] > 0 ? pubAt[b.id] : 0) - (pubAt[a.id] > 0 ? pubAt[a.id] : 0) || a._n - b._n; }); // fara data: la coada
    else if (m === 'views') items.sort(function (a, b) { return b._v - a._v; });
    return items;
  }
  function ovSortChips(kind) {
    var m = sortMode(), c = function (t, on, v) { return '<button data-ov="sort:' + v + '" style="margin:0 6px 6px 0;padding:5px 10px;border-radius:14px;font-size:12px;border:1px solid ' + (on ? 'transparent' : 'rgba(255,255,255,.22)') + ';background:' + (on ? 'linear-gradient(135deg,var(--fd-a1,#7c4dff),var(--fd-a2,#ec4899))' : 'rgba(255,255,255,.07)') + ';color:#fff;font-weight:' + (on ? 700 : 400) + '">' + t + '</button>'; };
    return '<div style="margin:-4px 0 8px;display:flex;flex-wrap:wrap">' +
      c(kind === 'hot' ? '🔥 Cele mai fierbinți' : kind === 'seen' ? 'Văzute recent' : kind === 'search' ? 'Cele mai potrivite' : 'Adăugate recent', !m, '') + c('Episoade ↓', m === 'desc', 'desc') + c('Episoade ↑', m === 'asc', 'asc') +
      c('Cele mai noi', m === 'new', 'new') + c('Alfabetic A–Z', m === 'az', 'az') + c('Cele mai văzute', m === 'views', 'views') + '</div>';
  }
  function posterUrl(u) { return String(u || '').replace(/^https:\/\/cdn\.freedrama\.ai\/public\//, '/i/w360/public/'); }
  function esc(t) { return String(t || '').replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function ovShow(kind) {
    ovKind = kind;
    var o = document.getElementById('fd-ov');
    if (!o) {
      o = el('div', 'position:fixed;inset:0;z-index:2147482990;background:#0d0a1a;color:#fff;overflow:auto;-webkit-overflow-scrolling:touch;padding:12px 10px 120px;font:14px system-ui,sans-serif');
      o.id = 'fd-ov';
      o.addEventListener('click', function (e) {
        var b = e.target.closest('button[data-ov]');
        if (!b) return;
        e.preventDefault(); e.stopPropagation();
        var a = b.getAttribute('data-ov');
        if (a === 'close') ovClose(true);
        else if (a === 'refresh') { fdToast('Caut filmele HOT de acum pe site… (~1 min)'); hotRefresh(true); }
        else if (a.indexOf('del:') === 0) laterToggle(a.slice(4));
        else if (a.indexOf('hotdel:') === 0) hotToggle(a.slice(7));
        else if (a.indexOf('pg:') === 0) npgOpen(+a.slice(3));
        else if (a.indexOf('npsort:') === 0) npgOpen(1, a.slice(7));
        else if (a.indexOf('seenset:') === 0) { var sid = a.slice(8); toggleSeen(sid, true); fdToast('👁 Pus la „Văzute” (' + Object.keys(seen).length + '). Nu mai apare în liste.'); panelRefresh(); }
        else if (a.indexOf('hottog:') === 0) hotToggle(a.slice(7));
        else if (a === 'pggo') { var pi = document.getElementById('fd-pgin'); if (pi && +pi.value) npgOpen(+pi.value); }
        else if (a.indexOf('sort:') === 0) {
          try { localStorage.setItem(SK, a.slice(5) || 'site'); } catch (x) { } panelRefresh(); ovShow(ovKind); // doar lista ta; pagina de dedesubt nu se reordoneaza var oo = document.getElementById('fd-ov'); if (oo) oo.scrollTop = 0;
          if (a === 'sort:new') { var k0 = ovKind, miss = ovItems(k0).filter(function (x) { return !pubAt[x.id]; }).map(function (x) { return x.id; });
            if (miss.length) { fdToast('⏳ Aflu data apariției pentru ' + fmt(miss.length) + ' filme (o singură dată, apoi rămâne ținută minte)…', 3000); pubFetch(miss, function () { if (ovKind === k0 && document.getElementById('fd-ov') && document.getElementById('fd-ov').style.display !== 'none') ovShow(k0); }); } }
        }
        else if (a.indexOf('watched:') === 0) { // din „Mai târziu” la „Văzute”
          var wid = a.slice(8), wl = laterGet(), wx = null;
          wl = wl.filter(function (x) { if (x.id === wid) { wx = x; return false; } return true; });
          if (wx) seenInfo[wid] = { t: wx.t, img: wx.img, e: wx.e };
          laterSet(wl); seen[wid] = Date.now(); saveSeen(); seenInfoSave(); paintEps(); panelRefresh();
          fdToast('✓ Mutat la „Văzute” (' + Object.keys(seen).length + ').'); ovShow(ovKind);
        }
        else if (a.indexOf('unseen:') === 0) { toggleSeen(a.slice(7), false); fdToast('Scos din „Văzute”.'); panelRefresh(); }
      });
      document.body.appendChild(o);
    }
    var items = kind === 'newpg' ? ovItems(kind) : ovSort(ovItems(kind)), L = lang2();
    if (kind === 'seen') seenFill(items);
    var h = '<div style="display:flex;align-items:center;gap:8px;margin:0 2px 12px"><b style="flex:1;font-size:18px">' + (kind === 'later' ? '🔖 Mai târziu' : kind === 'seen' ? '✓ Văzute' : kind === 'search' ? '🔎 „' + esc(srch.q) + '”' : kind === 'newpg' ? (NPS[npg.sort] || NPS['new']) + ' · ' + esc(libKeyName(npg.key)) : '🔥 HOT acum') + ' <span style="background:#ffd400;color:#111;border-radius:9px;padding:1px 8px;font-size:14px">' + items.length + '</span></b>' +
      (kind === 'hot' ? '<button data-ov="refresh" style="background:rgba(255,255,255,.1);color:#fff;border:1px solid rgba(255,255,255,.25);border-radius:14px;padding:6px 10px">🔄</button>' : '') +
      '<button data-ov="close" style="background:#7c4dff;color:#fff;border:0;border-radius:14px;padding:7px 14px;font-weight:700">✕ Închide</button></div>';
    if (kind === 'hot') h += '<div style="color:#9f95c9;font-size:12px;margin:-6px 2px 10px">Site-ul pune flăcări doar pe filmele „fierbinți” de acum (câteva zeci) și le schimbă des. Lista se ia proaspăt de la site la câteva ore; cele mai fierbinți (🔥🔥🔥) primele.' + (hotBusy ? ' <b>Se actualizează…</b>' : '') + ' 📌 = pus de tine (🔥 pe poster). „✕ HOT” îl scoate din listă și nu mai revine.</div>';
    if (kind === 'newpg') {
      var hid = npg.items.length - items.length, f0 = (npg.page - 1) * NPP + 1;
      h += npgSortChips();
      h += '<div style="color:#9f95c9;font-size:12px;margin:-6px 2px 10px">Toate filmele din ' + esc(libKeyName(npg.key)) + (npg.total ? ' (' + fmt(npg.total) + ')' : '') + (npg.sort !== 'new' && npg.raw && npg.raw > npg.total ? ' din ' + fmt(npg.raw) + ' pe site (restul de ' + fmt(npg.raw - npg.total) + ' sunt ascunse: văzute / filtrul de episoade / limbă)' : '') + (npg.sort === 'epd' ? ', după numărul de episoade (cele mai multe întâi). ' : npg.sort === 'epa' ? ', după numărul de episoade (cele mai puține întâi). ' : npg.sort === 'az' ? ', în ordine alfabetică. ' : '') + (npg.sort === 'new' ? ', de la cel mai nou la cel mai vechi, cum le are site-ul. ' : '') +
        (npg.items.length ? 'Aici: filmele ' + fmt(f0) + '–' + fmt(f0 + npg.items.length - 1) + '.' : '') + (hid > 0 ? ' <b style="color:#ffd36e">' + hid + ' ascunse</b> (văzute / filtrul de episoade / limbă).' : '') + '</div>';
      h += '<div style="display:flex;flex-wrap:wrap;gap:10px;font-size:12.5px;margin:-4px 2px 10px;color:#e9e3ff"><span>Pe fiecare film:</span><span>👁 = Văzut</span><span>🔥 = HOT</span><span>🔖 = Mai târziu</span></div>';
      h += npgPager('top');
      if (npg.busy) h += '<div style="color:#cfc3ff;margin:30px 6px;text-align:center">' + (npg.sort === 'new' ? '⏳ Se încarcă pagina ' + fmt(npg.page) + '…' : '⏳ Iau toată lista categoriei ca s-o sortez: <b id="fd-npprog">' + (npg.prog || '…') + '</b> filme<br><span style="font-size:12px;color:#9f95c9">O singură dată pe zi (apoi se deschide imediat). Cu 📚 biblioteca descărcată nu mai așteaptă deloc.</span>') + '</div>';
      if (npg.err) h += '<div style="color:#ffb4b4;margin:20px 6px;text-align:center">' + npg.err + '</div>';
    }
    if (items.length > 1 && kind !== 'newpg') h += ovSortChips(kind);
    if (sortMode() === 'new' && items.length > 1 && kind !== 'newpg') { var nd = items.filter(function (x) { return !pubAt[x.id]; }).length; if (nd) h += '<div style="color:#ffd36e;font-size:12px;margin:-4px 2px 10px">' + (pubBusy ? '⏳ Aflu data apariției… ' : fmt(nd) + ' filme fără dată (sunt la coadă) — apasă „Cele mai noi” ca s-o aflu. ') + '</div>'; }
    if (kind === 'search') h += '<div style="color:#9f95c9;font-size:12px;margin:-6px 2px 10px">' + (srch.busy ? '⏳ Aduc toate rezultatele căutării… ' + fmt(items.length) + (srch.total ? ' / ' + fmt(Math.min(srch.total, 2000)) : '') : '✓ Toate rezultatele: ' + fmt(items.length) + (srch.total >= 1000 ? ' (site-ul dă cel mult 1.000)' : '')) + '. Site-ul arăta doar primele ~45.</div>';
    if (kind === 'later' && items.length) h += '<div style="color:#9f95c9;font-size:12px;margin:-6px 2px 10px">După ce vezi un film, apasă <b style="color:#4ade80">✓</b> pe el ca să-l muți la „Văzute”. <b>✕</b> îl scoate din listă.</div>';
    if (kind === 'seen' && items.length) h += '<div style="color:#9f95c9;font-size:12px;margin:-6px 2px 10px">Filmele marcate „văzut”, cele mai recente primele. Apasă pe unul ca să-l revezi; <b>✕</b> îl scoate din „Văzute”.</div>';
    if (!items.length && kind !== 'newpg') h += '<div style="color:#cfc3ff;margin:30px 6px;text-align:center">' + (kind === 'search' ? (srch.busy ? 'Caut…' : 'Niciun rezultat.') : kind === 'later' ? 'Lista e goală. Apasă 🔖 pe posterul unui film ca să-l pui aici.' : kind === 'seen' ? 'Încă nu ai filme văzute. Apasă 👁 pe posterul unui film (sau ✓ în „Mai târziu”).' : (hotBusy ? 'Caut filmele HOT…' : 'Niciun film HOT găsit. Apasă 🔄.')) + '</div>';
    h += '<div style="display:grid;grid-template-columns:repeat(' + (innerWidth >= 1600 ? '8,minmax(0,1fr)' : innerWidth >= 700 ? 'auto-fill,minmax(150px,1fr)' : '3,minmax(0,1fr)') + ');gap:14px 8px">';
    items.forEach(function (x) {
      h += '<div style="position:relative"><a href="/' + L + '/show/' + esc(x.id) + '" style="display:block;color:#fff;text-decoration:none">' +
        '<div style="position:relative;aspect-ratio:3/4;border-radius:12px;overflow:hidden;background:#221b3d">' + (x.img ? '<img src="' + esc(posterUrl(x.img)) + '" loading="lazy" style="width:100%;height:100%;object-fit:cover" alt="">' : '') +
        (x.e ? '<span class="fd-ep" style="position:absolute;right:6px;top:6px">' + x.e + ' EP</span>' : '') +
        (ageLabel(x.id) ? '<span style="position:absolute;left:6px;top:' + (x.h || x.m ? '32' : '6') + 'px;background:#2bb36b;color:#fff;font:800 11px system-ui,sans-serif;padding:2px 6px;border-radius:6px">' + ageLabel(x.id) + '</span>' : '') +
        (x.h || x.m ? '<span style="position:absolute;left:6px;top:6px;background:rgba(0,0,0,.7);border-radius:7px;padding:1px 5px;font-size:12px">' + (x.m ? '📌' : '') + new Array((x.h || (x.m ? 1 : 0)) + 1).join('🔥') + '</span>' : '') +
        (seen[x.id] && kind !== 'seen' ? '<span style="position:absolute;left:6px;bottom:6px;background:rgba(46,160,90,.95);border-radius:7px;padding:1px 6px;font-size:12px">✓ văzut</span>' : '') +
        '</div><div style="font-size:12px;line-height:1.25;margin-top:5px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden">' + esc(x.t) + '</div></a>' +
        (kind === 'hot' ? '<button data-ov="hotdel:' + esc(x.id) + '" title="Scoate din HOT" style="position:absolute;left:6px;bottom:calc(2.5em + 12px);height:30px;padding:0 8px;border-radius:15px;border:2px solid rgba(255,255,255,.85);background:rgba(0,0,0,.7);color:#fff;font:700 12px system-ui,sans-serif">✕ HOT</button>' : '') +
        (kind === 'later' ? '<button data-ov="del:' + esc(x.id) + '" style="position:absolute;right:6px;bottom:calc(2.5em + 12px);width:30px;height:30px;border-radius:50%;border:2px solid rgba(255,255,255,.85);background:rgba(0,0,0,.65);color:#fff;font-size:14px">✕</button>' +
          '<button data-ov="watched:' + esc(x.id) + '" title="Văzut" style="position:absolute;left:6px;bottom:calc(2.5em + 12px);height:30px;padding:0 7px;border-radius:15px;border:2px solid rgba(255,255,255,.85);background:rgba(22,163,74,.92);color:#fff;font-size:11px;font-weight:700">✓ Văzut</button>' :
          kind === 'seen' ? '<button data-ov="unseen:' + esc(x.id) + '" title="Scoate din Văzute" style="position:absolute;right:6px;bottom:calc(2.5em + 12px);width:30px;height:30px;border-radius:50%;border:2px solid rgba(255,255,255,.85);background:rgba(0,0,0,.65);color:#fff;font-size:14px">✕</button>' :
          '<button class="fd-later" data-id="' + esc(x.id) + '" style="position:absolute;right:6px;bottom:calc(2.5em + 12px);width:30px;height:30px;border-radius:50%;border:2px solid rgba(255,255,255,.85);background:' + (laterIds[x.id] ? 'rgba(245,158,11,.95)' : 'rgba(0,0,0,.65)') + ';color:#fff;font-size:14px">' + (laterIds[x.id] ? IC_BM_ON : IC_BM) + '</button>' +
          // pe pagina „Cele mai noi”: si 👁 Văzut si 🔥 HOT, ca pe posterele din liste
          (kind === 'newpg' ? '<button data-ov="seenset:' + esc(x.id) + '" title="Am văzut filmul" style="position:absolute;left:6px;bottom:calc(2.5em + 12px);width:30px;height:30px;padding:0;border-radius:50%;border:2px solid rgba(255,255,255,.85);background:rgba(0,0,0,.65);color:#fff;font-size:14px">' + IC_EYE + '</button>' +
            '<button data-ov="hottog:' + esc(x.id) + '" title="' + (isHot(x.id) ? 'E în HOT — atinge ca să-l scoți' : 'Pune-l în HOT') + '" style="position:absolute;right:42px;bottom:calc(2.5em + 12px);width:30px;height:30px;padding:0;border-radius:50%;border:2px solid rgba(255,255,255,.85);background:' + (isHot(x.id) ? 'rgba(234,88,12,.95)' : 'rgba(0,0,0,.65)') + ';color:#fff;font-size:14px;' + (isHot(x.id) ? '' : 'filter:grayscale(.6)') + '">🔥</button>' : '')) + '</div>';
    });
    o.innerHTML = h + '</div>' + (kind === 'newpg' && npg.items.length ? npgPager('bot') : '');
    o.style.display = '';
    // pagina „Cele mai noi”: dupa Inapoi de la un film revii si la locul din pagina
    if (kind === 'newpg' && npg.items.length) { try { var y0 = JSON.parse(sessionStorage.getItem('fd:npgY') || 'null'); if (y0 && y0.k === npg.key + '|' + npg.page) { sessionStorage.removeItem('fd:npgY'); o.scrollTop = y0.y; setTimeout(function () { o.scrollTop = y0.y; }, 300); } } catch (e) { } }
    if (!o.__npY) { o.__npY = 1; o.addEventListener('click', function (e) { if (ovKind === 'newpg' && e.target.closest && e.target.closest('a[href*="/show/"]')) try { sessionStorage.setItem('fd:npgY', JSON.stringify({ k: npg.key + '|' + npg.page, y: o.scrollTop })); } catch (x) { } }, true); }
    // tinem minte in adresa: dupa ce vezi un film, Inapoi te aduce tot aici
    var want = '#fd-' + kind;
    if (location.hash !== want) try { history.replaceState(history.state, '', location.pathname + location.search + want); } catch (e) { }
  }
  // filmele marcate „văzut” inainte sa tinem minte poza lor: le cautam in biblioteca (daca ai descarcat-o)
  var seenFillBusy = false;
  function seenFill(items) {
    if (seenFillBusy) return;
    var miss = items.filter(function (x) { return !x.img; }).map(function (x) { return x.id; });
    if (!miss.length) return;
    seenFillBusy = true;
    ltx('f', 'readonly', function (s) {
      var o = { v: {} };
      miss.slice(0, 3000).forEach(function (id) { var q = s.get(id); q.onsuccess = function () { if (q.result) o.v[id] = q.result; }; });
      return o;
    }).then(function (got) {
      var n = 0;
      Object.keys(got || {}).forEach(function (id) { var x = got[id]; seenInfo[id] = { t: x.title || id, img: (x.posters && x.posters.vertical) || '', e: x.episodeCount || 0 }; n++; });
      if (n) { seenInfoSave(); if (ovKind === 'seen') ovShow('seen'); }
    }, function () { });
  }
  function ovClose(clearHash) {
    var o = document.getElementById('fd-ov'); if (o) o.style.display = 'none';
    ovKind = '';
    if (clearHash && /^#fd-(later|hot|seen|search|newpg)$/.test(location.hash)) try { history.replaceState(history.state, '', location.pathname + location.search); } catch (e) { }
  }
  function ovSync() {
    var m = location.hash.match(/^#fd-(later|hot|seen|search|newpg)$/);
    if (m && m[1] === 'search' && srch.q !== searchQ()) { if (searchQ()) return searchAll(); m = null; }
    if (m && m[1] === 'newpg') { if (npg.key !== (keyOfPath(location.pathname) || 'all')) m = null; else if (!npg.items.length && !npg.busy) { npgOpen(npg.page); return; } }
    if (m && !isEpisode(location.pathname)) { if (ovKind !== m[1] || document.getElementById('fd-ov').style.display === 'none') ovShow(m[1]); }
    else if (ovKind) ovClose(false);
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
  // cate filme sunt incarcate pe pagina si cate mai sunt (null = pagina nu e o lista cu numar cunoscut)
  function loadedCounts() {
    if (isEpisode(location.pathname)) return null;
    var total = libActive() ? libTotal : (lastTotal || curCount);
    if (!total || !document.querySelector('ul[class*="_grid_"]')) return null;
    var shown = nCards(), kept = libActive() ? 0 : memN();
    var n = libActive() ? Math.min(total, libPageN * LPAGE) : Math.min(total, Math.max(shown, kept));
    var left = Math.max(0, total - n);
    // la capat site-ul da uneori cu 1-2 filme mai putin decat numara (filme scoase intre timp): lista e completa
    if (left <= 3 || (listDone[here()] && n >= listDone[here()])) left = 0;
    return { n: n, total: total, left: left, shown: shown, kept: kept };
  }
  var tabT = null, listDone = {};
  function tabSoon() { if (!tabT) tabT = setTimeout(function () { tabT = null; panelRefresh(); }, 700); }
  function panelRefresh() {
    var t = panelTab();
    if (!t) return;
    t.style.display = isEpisode(location.pathname) ? 'none' : '';
    var lc = loadedCounts();
    var tt = '⚙ ' + (epRange() ? '🎞 ' + epLabel(epRange()) + ' · ' : '') + (newCount ? newCount + ' NOI · ' : '') + (lc ? (lc.left > 0 ? fmt(lc.n) + ' / ' + fmt(lc.total) + ' · mai sunt ' + fmt(lc.left) : '✓ toate ' + fmt(lc.total)) : curCount !== null ? fmt(curCount) + ' filme' : 'FreeDrama');
    if (t.textContent !== tt) t.textContent = tt;
    var pn = document.getElementById('fd-panel');
    if (!panelOpen || isEpisode(location.pathname)) { if (pn) pn.style.display = 'none'; return; }
    if (!pn) {
      pn = el('div', 'position:fixed;left:0;right:0;bottom:0;z-index:2147483001;max-height:75vh;overflow:auto;background:#17122b;color:#fff;border-top:1px solid #6f55c8;' +
        'border-radius:16px 16px 0 0;padding:14px 14px 18px;font:14px system-ui,sans-serif;box-shadow:0 -6px 24px rgba(0,0,0,.6)');
      pn.id = 'fd-panel';
      pn.addEventListener('click', panelClick, true);
      pn.addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target && /^ep(min|max)$/.test(e.target.getAttribute('data-fd') || '')) { e.preventDefault(); panelClick({ target: pn.querySelector('[data-fd="ep:apply"]'), __late: true, preventDefault: function () { }, stopPropagation: function () { } }); } }, true);
      document.body.appendChild(pn);
    }
    pn.style.display = '';
    var m = sortMode(), nSeen = Object.keys(seen).length;
    var html = '<div style="display:flex;align-items:center;margin-bottom:8px"><b style="flex:1;font-size:16px">FreeDrama</b>' +
      '<button data-fd="close" style="background:none;border:0;color:#fff;font-size:20px;cursor:pointer">✕</button></div>' +
      (curCount !== null ? '<div style="margin-bottom:10px;color:#cfc3ff">🎬 Pe pagina asta: <b>' + fmt((loadedCounts() || {}).total || curCount) + '</b> filme' + (function () { var lc = loadedCounts(); if (!lc || libActive()) return '';
          return ' · încărcate <b>' + fmt(lc.n) + '</b>' + (lc.kept > lc.shown + 50 ? ' (ținute minte de data trecută: apar singure când derulezi sau apeși „Continuă”, fără să se mai descarce)' : '') +
            (lc.left ? ' · mai trebuie încărcate <b>' + fmt(lc.left) + '</b> (cca ' + secs(lc.left / 30) + ')' : ' · <b>✓ toate încărcate, nu mai e nevoie</b>'); })() + '</div>' : '') +
      (!isEpisode(here()) && !libActive() ? '<div style="margin:0 0 8px">' + chip(loadAll ? '⏳ Se încarcă… (Stop jos)' : (memN() > nCards() + 50 ? '⬇ Continuă de unde ai rămas (' + fmt(memN()) + ' ținute minte)' : nCards() > 60 ? '⬇ Continuă încărcarea (de la ' + fmt(nCards()) + ')' : '⬇ Încarcă toate filmele de aici') + (curCount ? ' (cca ' + secs(Math.max(0, curCount - Math.max(nCards(), memN())) / 30) + ')' : ''), true, 'all:go') +
        ((lastTotal || curCount || 0) > 4000 && !loadAll ? chip('⬇ Următoarele 2.000', false, 'all:2000') : '') +
        chip('🗑 Golește memoria listelor', false, 'all:clear') + '</div>' +
        '<div style="color:#9f95c9;font-size:11px;margin:-4px 0 8px">Filmele încărcate rămân ținute minte (30 de zile, până golești memoria), și când schimbi secțiunea, ieși din aplicație sau site-ul schimbă ordinea a doua zi: când revii, apar deodată, fără să le mai descarci. Prima pagină vine mereu proaspătă de la site, iar filmele noi primesc NOU.' + ((lastTotal || curCount || 0) > 15000 ? ' <b style="color:#ffd36e">Pentru toate cele ' + fmt(lastTotal || curCount) + ' de filme e mai ușor cu Biblioteca (mai jos): o descarci o dată, rămâne pe telefon și se actualizează singură.</b>' : '') + '</div>' : '') +
      libPanel() +
      (missEps >= 3 ? '<div style="color:#ffb4b4;font-size:11px;margin:4px 0">Diagnostic episoade: ' + missEps + ' filme fără număr · ' + Object.keys(eps).length + ' știute · ' + (epsDiag ? 'câmpuri: ' + epsDiag.replace(/</g, '') : 'niciun film citit din site') + ' · ' + (ofetch === window.fetch ? 'fără interceptare' : 'interceptare ok') + '</div>' : '') +
      '<div style="color:#9f95c9;font-size:12px;margin:6px 0 2px">SORTARE</div>' +
      chip('Ordinea site-ului', !m, 'sort:') + chip('Episoade ↓', m === 'desc', 'sort:desc') + chip('Episoade ↑', m === 'asc', 'sort:asc') +
      chip('Cele mai noi', m === 'new', 'sort:new') + chip('Alfabetic A–Z', m === 'az', 'sort:az') + (libActive() ? chip('Cele mai văzute', m === 'views', 'sort:views') : '') +
      (function () { var f = m && sortFzs[here() + '|' + m]; return f && f.seq ? chip('↻ Ordonează din nou (' + fmt(f.seq) + ' filme încărcate după, puse la coadă)', true, 'sort:again') : ''; })() +
      '<div style="color:#9f95c9;font-size:11px;margin:2px 0 4px">Standard: „Cele mai noi” (după cât de recent a apărut filmul pe platformă; pe date mobile se aplică doar când apeși tu, ca să nu consume date). Ordinea se face doar când alegi o sortare sau deschizi o listă, apoi rămâne fixă: filmele care se mai încarcă se pun la coadă, nu se amestecă (pentru ele: „↻ Ordonează din nou”). Se aplică și în bibliotecă, „Mai târziu”, „Văzute”, HOT.</div>' +
      (function () { var r = epRange() || [0, 0], ist = 'width:64px;padding:6px 8px;border-radius:10px;border:1px solid rgba(255,255,255,.25);background:rgba(255,255,255,.08);color:#fff;font-size:14px';
        return '<div style="color:#9f95c9;font-size:12px;margin:10px 0 2px">🎞 NUMĂR DE EPISOADE' + (epRange() ? ' · acum: <b style="color:#fff">' + epLabel(epRange()) + '</b>' : '') + '</div>' +
          '<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin:2px 0 6px">de la <input type="number" inputmode="numeric" min="0" data-fd="epmin" placeholder="—" value="' + (r[0] || '') + '" style="' + ist + '"> până la <input type="number" inputmode="numeric" min="0" data-fd="epmax" placeholder="—" value="' + (r[1] || '') + '" style="' + ist + '">' + chip('Aplică', true, 'ep:apply') + '</div>' +
          chip('Oricâte', !epRange(), 'ep:set:0-0') + chip('până la 30', false, 'ep:set:0-30') + chip('30–60', false, 'ep:set:30-60') + chip('60–100', false, 'ep:set:60-100') + chip('peste 100', false, 'ep:set:100-0') +
          '<div style="color:#9f95c9;font-size:11px;margin:2px 0 4px">Ascunde filmele din afara intervalului (în liste, bibliotecă și listele tale). Merge împreună cu orice sortare, de ex. „Cele mai noi” + 25–52.</div>'; })() +
      '<div style="color:#9f95c9;font-size:12px;margin:10px 0 2px">🔖 LISTELE MELE · 🔥 HOT</div>' +
      chip(selMode ? '☑ Selectez… (bara de jos)' : '☑ Selectează mai multe filme', selMode, 'sel:on') + chip('🔖 Mai târziu (' + ovItems('later').length + ')', true, 'ov:later') + chip('✓ Văzute (' + Object.keys(seen).length + ')', true, 'ov:seen') + chip('🔥 HOT acum (' + ovItems('hot').length + ')', true, 'ov:hot') +
      (libActive() ? '' : chip('Toate filmele', !onlyHot(), 'hot:0') + chip('🔥 Doar HOT pe pagina asta', onlyHot(), 'hot:1')) +
      '<div style="color:#9f95c9;font-size:11px;margin:2px 0 4px">🔥 pe poster pune / scoate filmul din HOT (cele puse de tine rămân, cele scoase nu mai revin). 🔖 pe poster pune / scoate filmul din „Mai târziu”. HOT = filmele cu flăcări de acum, luate proaspăt de la site. „Doar HOT” ascunde restul filmelor din lista deschisă.</div>' +
      '<div style="color:#9f95c9;font-size:12px;margin:10px 0 2px">LIMBĂ</div>' +
      chip('Toate limbile', !onlyEnRo(), 'lang:0') + chip('Doar ce înțeleg (EN / RO)', onlyEnRo(), 'lang:1') +
      '<div style="color:#9f95c9;font-size:11px;margin:2px 0 4px">Rămân filmele vorbite în engleză / română și cele cu subtitrare separată (pe care site-ul ți-o arată în română). Dispar cele în altă limbă cu subtitrarea scrisă direct în imagine; pe fiecare poster scrie limba: „🔊 EN · 💬 sub EN” (verde = vorbit în engleză/română, albastru = altă limbă cu subtitrare separată, roșu „🚫” = altă limbă cu subtitrarea scrisă în imagine).</div>' +
      '<div style="color:#9f95c9;font-size:12px;margin:10px 0 2px">FILME VĂZUTE (' + nSeen + ')</div>' +
      '<div style="color:#9f95c9;font-size:11px;margin:2px 0 4px">Filmele marcate 👁 „văzut” dispar de peste tot (categorii, căutare, bibliotecă, „Mai târziu”, HOT) și rămân doar în lista „✓ Văzute”. Scoase de acolo, apar din nou.</div>' + chip('✓ Deschide „Văzute”', true, 'ov:seen') +
      '<div style="color:#9f95c9;font-size:12px;margin:10px 0 2px">FILME NOI</div>' +
      chip('🆕 ' + (newCount ? newCount + ' filme noi de la ultima vizită' : 'Vezi filmele noi'), !!newCount, 'new') +
      (newCount ? chip('Le-am văzut', false, 'newok') : '') + chip('🔄 Verifică acum', false, 'newcheck') +
      '<div style="color:#9f95c9;font-size:12px;margin:10px 0 2px">AȘEZARE</div>' +
      chip('Grilă de 3', layoutId() === 'grid3', 'layout:grid3') + chip('Listă', layoutId() === 'list', 'layout:list') + chip('Postere mari', layoutId() === 'big', 'layout:big') +
      chip('Ca pe site', layoutId() === '', 'layout:') +
      '<div style="color:#9f95c9;font-size:12px;margin:10px 0 2px">ASPECT</div>' +
      chip('✨ Aurora', themeId() === 'aurora', 'theme:aurora') + chip('Ocean', themeId() === 'ocean', 'theme:ocean') + chip('Cinema', themeId() === 'cinema', 'theme:cinema') + chip('Trandafir', themeId() === 'rose', 'theme:rose') +
      chip('Luminos', themeId() === 'light', 'theme:light') + chip('Original (site)', themeId() === '', 'theme:') +
      '<div style="color:#9f95c9;font-size:12px;margin:10px 0 2px">APLICAȚII (' + (apps.length || '…') + ') — alegi oricâte</div>' +
      (appsOpen ? appsPicker() : chip('Alege aplicațiile', false, 'apps:open')) +
      '<div style="color:#9f95c9;font-size:12px;margin:10px 0 2px">🌐 SITE-URILE MELE</div>' + mySites() +
      '<div style="color:#9f95c9;font-size:12px;margin:10px 0 2px">NOTIFICĂRI</div>' +
      chip('🔔 Pornite', notifOn(), 'notif:1') + chip('Oprite', !notifOn(), 'notif:0') +
      '<div style="color:#8d84b5;font-size:11.5px;margin-top:6px">Aplicația verifică din oră în oră dacă au apărut filme noi și îți trimite o notificare (și cu aplicația închisă).</div>';
    var ae = document.activeElement; // nu rescriem panoul cat scrii numarul de episoade
    if (pn.__html !== html && !(ae && ae.tagName === 'INPUT' && ae.type === 'number' && pn.contains(ae))) { pn.__html = html; pn.innerHTML = html; }
  }
  // ---- aplicatiile: oricate (filtrul site-ului are o limita de 20; prin adresa paginii le primeste pe toate)
  var appsOpen = false, appsSel = {};
  function appsPicker() {
    if (!apps.length) return '<div style="color:#8d84b5;font-size:12px">Deschide o dată „Categorii” pe site ca să încarc lista de aplicații.</div>';
    var h = '<div style="display:flex;gap:6px;margin:4px 0">' + chip('Toate', false, 'apps:all') + chip('Niciuna', false, 'apps:none') + '</div><div style="max-height:34vh;overflow:auto;border:1px solid rgba(255,255,255,.12);border-radius:10px;padding:4px 8px">';
    apps.forEach(function (a) {
      var on = !!appsSel[a.s], c = counts_['app:' + a.s];
      h += '<label style="display:flex;align-items:center;gap:8px;padding:5px 0;border-bottom:1px solid rgba(255,255,255,.06)"><input type="checkbox" data-fd="app:' + a.s + '"' + (on ? ' checked' : '') +
        '><span style="flex:1">' + String(a.n).replace(/[<>&]/g, '') + '</span>' + (c !== undefined ? '<small style="color:#9f95c9">' + fmt(c) + '</small>' : '') + '</label>';
    });
    var n = Object.keys(appsSel).length;
    return h + '</div><div style="margin-top:6px">' + chip('Arată filmele din ' + n + (n === 1 ? ' aplicație' : ' aplicații'), n > 0, 'apps:go') + chip('Închide lista', false, 'apps:close') + '</div>';
  }
  // ---- site-urile tale: le deschizi aici, in aplicatie
  // site-urile din celelalte doua aplicatii (DramaFren + ReelFren), puse o singura data in lista ta
  var OTHER_SITES = [
    'https://idrama.dramafren.org/', 'https://dramafren.org/', 'https://v2.dramafren.org/', 'https://idramav2.dramafren.org/',
    'https://dramabox.dramafren.org/', 'https://dramawave.dramafren.org/', 'https://flickreels.dramafren.org/', 'https://goodshort.dramafren.org/',
    'https://netshort.dramafren.org/', 'https://reelshort.dramafren.org/', 'https://shortwave.dramafren.org/', 'https://stardusttv.dramafren.org/',
    'https://starshort.dramafren.org/', 'https://flextv.dramafren.org/', 'https://kalostv.dramafren.org/', 'https://dramabite.dramafren.org/',
    'https://viglo.dramafren.org/', 'https://radreel.dramafren.org/', 'https://shortmax.shorttw.live/index.php', 'https://reelfren.net/explore'
  ];
  function hostOfU(u) { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return ''; } }
  function addSites(list) {
    var l = sitesList(), have = {}, n = 0;
    l.forEach(function (u) { have[hostOfU(u)] = 1; });
    list.forEach(function (u) {
      if (!u) return;
      if (!/^https?:/i.test(u)) u = 'https://' + u;
      var h = hostOfU(u);
      if (!h || have[h] || /(^|\.)freedrama\.ai$/.test(h)) return;
      have[h] = 1; l.push(u); n++;
    });
    try { localStorage.setItem('fd:sites', JSON.stringify(l)); } catch (e) { }
    return n;
  }
  try { if (!localStorage.getItem('fd:sitesSeeded')) { addSites(OTHER_SITES); localStorage.setItem('fd:sitesSeeded', '1'); } } catch (e) { }
  // din fisierul de backup al DramaFren / ReelFren (exact site-urile tale de acolo)
  function importSitesFromBackup() {
    var inp = document.createElement('input');
    inp.type = 'file'; inp.accept = '.json,application/json,text/plain'; inp.style.display = 'none';
    inp.onchange = function () {
      var f = inp.files && inp.files[0];
      if (!f) return;
      var rd = new FileReader();
      rd.onload = function () {
        var o = null;
        try { o = JSON.parse(String(rd.result || '')); } catch (e) { }
        var list = ((o && o.hub && o.hub.sites) || []).filter(function (x) { return x && !x.api; }).map(function (x) { return x.url || ('https://' + x.host + '/'); });
        var n = list.length ? addSites(list) : -1;
        fdToast(n < 0 ? 'Fișierul ales nu e un backup DramaFren / ReelFren.' : n ? 'Am adăugat ' + n + ' site-uri din backup.' : 'Toate site-urile din backup erau deja în listă.');
        var pn = document.getElementById('fd-panel'); if (pn) pn.__html = '';
        panelRefresh();
      };
      rd.readAsText(f);
      inp.remove();
    };
    document.body.appendChild(inp);
    inp.click();
  }
  function fdToast(t, ms) {
    var e = document.getElementById('fd-toast');
    if (!e) { e = el('div', 'position:fixed;left:50%;bottom:90px;transform:translateX(-50%);z-index:2147483002;background:rgba(0,0,0,.88);color:#fff;padding:10px 16px;border-radius:12px;font:14px system-ui,sans-serif;max-width:90vw'); e.id = 'fd-toast'; document.body.appendChild(e); }
    e.textContent = t; e.style.display = '';
    clearTimeout(e.__t); e.__t = setTimeout(function () { e.style.display = 'none'; }, ms || 3500);
  }
  function sitesList() { try { return JSON.parse(localStorage.getItem('fd:sites') || '[]') || []; } catch (e) { return []; } }
  // site-urile pe familii: DramaFren (*.dramafren.org), ReelFren, ShortMax, ale tale; o familie se dezactiveaza dintr-o atingere
  function familyOf(u) {
    var h = hostOfU(u);
    if (/(^|\.)dramafren\.org$/.test(h)) return 'DramaFren';
    if (/(^|\.)reelfren\.net$/.test(h)) return 'ReelFren';
    if (/(^|\.)shorttw\.live$/.test(h)) return 'ShortMax';
    return 'Site-urile tale';
  }
  function famOff() { try { return JSON.parse(localStorage.getItem('fd:famOff') || '{}') || {}; } catch (e) { return {}; } }
  function mySites() {
    var l = sitesList(), off = famOff(), fams = {}, order = ['DramaFren', 'ReelFren', 'ShortMax', 'Site-urile tale'], h = '';
    l.forEach(function (u, i) { var f = familyOf(u); (fams[f] = fams[f] || []).push([u, i]); });
    order.forEach(function (f) {
      var list = fams[f];
      if (!list) return;
      var isOff = !!off[f];
      h += '<div style="margin:8px 0 2px;padding:8px;border:1px solid rgba(255,255,255,.12);border-radius:12px;' + (isOff ? 'opacity:.6' : '') + '">' +
        '<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap"><b style="flex:1">' + f + ' · ' + list.length + (list.length === 1 ? ' site' : ' site-uri') + '</b>' +
        chip(isOff ? 'Dezactivat' : 'Activ', !isOff, 'fam:toggle:' + f) + chip('🗑 Șterge grupul', false, 'fam:del:' + f) + '</div>';
      if (!isOff) list.forEach(function (x) {
        h += '<div style="display:flex;align-items:center;gap:6px;padding:3px 0"><span style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:13px">' + String(x[0]).replace(/^https?:\/\//, '').replace(/[<>&"]/g, '') + '</span>' +
          chip('Deschide', false, 'site:open:' + x[1]) + chip('🗑', false, 'site:del:' + x[1]) + '</div>';
      });
      h += '</div>';
    });
    h += '<div style="margin:6px 0">' + chip('➕ Toate din DramaFren + ReelFren', false, 'site:others') + chip('📂 Din backup DramaFren / ReelFren', false, 'site:backup') + '</div>';
    return h + '<div style="display:flex;gap:6px;margin-top:4px"><input id="fd-site-in" placeholder="https://..." style="flex:1;min-width:0;background:rgba(255,255,255,.08);color:#fff;border:1px solid rgba(255,255,255,.2);border-radius:10px;padding:8px">' +
      chip('➕ Adaugă', false, 'site:add') + '</div>';
  }
  function openSite(u) {
    try {
      var x = new URL(/^https?:/i.test(u) ? u : 'https://' + u);
      sendBridge('fd:allow:' + x.hostname); // aplicatia il lasa sa se deschida (altfel: "link extern blocat")
      setTimeout(function () { location.href = x.href; }, 150);
    } catch (e) { }
  }

  function panelClick(e) {
    var b = e.target.closest('[data-fd]');
    if (!b) return;
    if (b.tagName === 'INPUT' && !e.__late) {
      // casuta: lasam bifa sa se schimbe, apoi citim starea ei
      e.stopPropagation();
      if (b.type === 'checkbox') setTimeout(function () { panelClick({ target: b, __late: true, preventDefault: function () { }, stopPropagation: function () { } }); }, 0);
      return;
    }
    if (!e.__late) { e.preventDefault(); e.stopPropagation(); }
    var a = b.getAttribute('data-fd');
    if (a.indexOf('app:') === 0) { // casuta unei aplicatii (lasam bifa sa se schimbe)
      var sl = a.slice(4); if (b.checked) appsSel[sl] = 1; else delete appsSel[sl];
      var go = document.querySelector('#fd-panel [data-fd="apps:go"]'); if (go) go.textContent = 'Arată filmele din ' + Object.keys(appsSel).length + ' aplicații';
      return;
    }
    if (a === 'close') panelOpen = false;
    else if (a.indexOf('lib:') === 0) { libClick(a); }
    else if (a.indexOf('theme:') === 0) { try { localStorage.setItem('fd:theme', a.slice(6)); } catch (x) { } applyTheme(); }
    else if (a.indexOf('layout:') === 0) { try { localStorage.setItem('fd:layout', a.slice(7)); } catch (x) { } applyTheme(); if (!a.slice(7)) location.reload(); else paintEps(); }
    else if (a === 'apps:open') { appsOpen = true; if (!apps.length) ofetch.call(window, '/api/taxonomy', { credentials: 'include' }).then(function (r) { return r.json(); }).then(function (d) { learnNames(d); panelRefresh(); }, function () { }); }
    else if (a === 'apps:close') appsOpen = false;
    else if (a === 'apps:all') apps.forEach(function (x) { appsSel[x.s] = 1; });
    else if (a === 'apps:none') appsSel = {};
    else if (a === 'apps:go') {
      var sel = Object.keys(appsSel);
      if (sel.length) {
        var lg = (location.pathname.match(/^\/([a-z]{2})(\/|$)/) || [])[1] || 'ro'; panelOpen = false;
        // toate aplicatiile = fara filtru (site-ul nu incarca pagina cu zeci de aplicatii in filtru)
        location.href = '/' + lg + '/categories' + (sel.length >= apps.length || sel.length > 20 && sel.length >= apps.length - 5 ? '' : '?apps=' + encodeURIComponent(sel.join(',')));
      }
    }
    else if (a === 'site:add') {
      var inp = document.getElementById('fd-site-in'), v = inp && inp.value.trim();
      if (v) { var l = sitesList(); l.push(/^https?:/i.test(v) ? v : 'https://' + v); try { localStorage.setItem('fd:sites', JSON.stringify(l)); } catch (x) { } }
      var pn0 = document.getElementById('fd-panel'); if (pn0) pn0.__html = '';
    }
    else if (a.indexOf('fam:toggle:') === 0) { var fo = famOff(), fn = a.slice(11); if (fo[fn]) delete fo[fn]; else fo[fn] = 1; try { localStorage.setItem('fd:famOff', JSON.stringify(fo)); } catch (x) { } }
    else if (a.indexOf('fam:del:') === 0) {
      var fd = a.slice(8), keep = sitesList().filter(function (u) { return familyOf(u) !== fd; });
      if (confirm('Ștergi toate site-urile ' + fd + ' din listă?')) { try { localStorage.setItem('fd:sites', JSON.stringify(keep)); } catch (x) { } }
    }
    else if (a === 'site:others') { var na = addSites(OTHER_SITES); fdToast(na ? 'Am adăugat ' + na + ' site-uri.' : 'Erau deja toate în listă.'); var pnx = document.getElementById('fd-panel'); if (pnx) pnx.__html = ''; }
    else if (a === 'site:backup') { importSitesFromBackup(); }
    else if (a.indexOf('site:open:') === 0) { var u = sitesList()[+a.slice(10)]; if (u) { panelOpen = false; openSite(u); } }
    else if (a.indexOf('site:del:') === 0) { var l2 = sitesList(); l2.splice(+a.slice(9), 1); try { localStorage.setItem('fd:sites', JSON.stringify(l2)); } catch (x) { } }
    else if (a === 'sort:again') { sortCommand(); paintEps(); panelRefresh(); fdToast('Ordonez din nou toată lista de pe ecran.'); }
    else if (a === 'ep:apply' || a.indexOf('ep:set:') === 0) {
      var r0;
      if (a === 'ep:apply') {
        var i1 = document.querySelector('#fd-panel [data-fd="epmin"]'), i2 = document.querySelector('#fd-panel [data-fd="epmax"]');
        var v1 = Math.max(0, parseInt(i1 && i1.value, 10) || 0), v2 = Math.max(0, parseInt(i2 && i2.value, 10) || 0);
        if (v1 && v2 && v1 > v2) { var tv = v1; v1 = v2; v2 = tv; }
        r0 = v1 || v2 ? [v1, v2] : null;
      } else { var pr = a.slice(7).split('-'); r0 = +pr[0] || +pr[1] ? [+pr[0] || 0, +pr[1] || 0] : null; }
      try { if (r0) localStorage.setItem(EPK, JSON.stringify(r0)); else localStorage.removeItem(EPK); } catch (x) { }
      if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
      fdToast(r0 ? 'Arăt doar filmele cu ' + epLabel(r0).replace('ep.', 'episoade') : 'Arăt filmele cu orice număr de episoade.');
      if (libActive()) return libGo(1);
      paintEps(); panelRefresh(); if (ovKind && document.getElementById('fd-ov') && document.getElementById('fd-ov').style.display !== 'none') ovShow(ovKind);
    }
    else if (a.indexOf('sort:') === 0) {
      try { localStorage.setItem(SK, a.slice(5) || 'site'); } catch (x) { }
      sortCommand();
      if (libActive()) return libGo(1); // in biblioteca: sortarea e peste toate filmele -> pagina 1
      // lista mare de pe prima pagina (toate filmele): cea mai noua ordine o are deja pagina "Aparitii noi" a site-ului
      // „Cele mai noi”: pe toata categoria, pe pagini de cate 100 (nu doar cele cateva sute incarcate pe ecran)
      // „Cele mai noi” / „Episoade” / „A–Z”: pe TOATA categoria, pe pagini de cate 100 (nu doar filmele incarcate pe ecran)
      var fullS = { 'sort:new': 'new', 'sort:desc': 'epd', 'sort:asc': 'epa', 'sort:az': 'az' }[a];
      if (fullS && keyOfPath(location.pathname)) { npgOpen(1, fullS); return; }
      paintEps(); var sc = scroller(); if (sc) sc.scrollTop = 0;
    } else if (a === 'sel:on') { panelOpen = false; panelRefresh(); if (selMode) selStop(); else selStart();
    } else if (a === 'ov:later' || a === 'ov:hot' || a === 'ov:seen') { panelOpen = false; panelRefresh(); ovShow(a.slice(3)); if (a === 'ov:hot') hotRefresh(false);
    } else if (a.indexOf('hot:') === 0) { try { localStorage.setItem('fd:onlyHot', a.slice(4)); } catch (x) { } paintEps(); panelRefresh();
    } else if (a.indexOf('lang:') === 0) { try { localStorage.setItem(LK, a.slice(5)); } catch (x) { } sendBridge('fd:enro:' + a.slice(5)); if (libActive()) return libGo(1); paintEps(); }
    else if (a.indexOf('seen:') === 0) { try { localStorage.setItem('fd:showSeen', a.slice(5)); } catch (x) { } if (libActive()) return libGo(libPageN || 1); paintEps(); }
    else if (a === 'all:go') {
      panelOpen = false;
      var big = (lastTotal || curCount || 0) > 15000;
      if (!big || confirm('Lista are ' + fmt(lastTotal || curCount) + ' filme: durează mult (cca ' + secs((lastTotal || curCount) / 30) + ') și un telefon poate rămâne fără memorie pe la câteva zeci de mii de filme într-o singură pagină. Pornesc oricum? (Poți apăsa Stop oricând; mai ușor: pe categorii / aplicații sau „Următoarele 2.000”.)')) setTimeout(function () { startAll(false); }, 50);
    }
    else if (a === 'all:2000') { panelOpen = false; setTimeout(function () { startAll(false, 2000); }, 50); }
    else if (a === 'all:off') { var am = allLists(); delete am[here()]; try { localStorage.setItem(ALLK, JSON.stringify(am)); } catch (x) { } }
    else if (a === 'all:clear') { dbClear(); fdToast('Am golit memoria listelor.'); }
    else if (a === 'new') { panelOpen = false; var lang = (location.pathname.match(/^\/([a-z]{2})(\/|$)/) || [])[1] || 'ro'; location.href = '/' + lang + '/new'; }
    else if (a === 'newok') markNewKnown();
    else if (a === 'newcheck') checkNew(true);
    else if (a.indexOf('notif:') === 0) { try { localStorage.setItem('fd:notif', a.slice(6)); } catch (x) { } sendBridge('fd:notif:' + a.slice(6)); }
    panelRefresh();
  }

  var mo = null, epsT = null;
  function start() {
    try { var aa = sessionStorage.getItem('fd:autoAll'); if (aa) { sessionStorage.removeItem('fd:autoAll'); if (aa === here()) setTimeout(function () { startAll(false); }, 2500); } } catch (e) { }
    fullTitles();
    panelRefresh();
    sendBridge('fd:notif:' + (notifOn() ? '1' : '0')); // aplicatia porneste / opreste verificarea din ora in ora
    sendBridge('fd:enro:' + (onlyEnRo() ? '1' : '0'));
    checkNew(false);
    libStart();
    ovSync();
    setTimeout(function () { hotRefresh(false); }, 20000);
    if (/\/new\/?$/.test(location.pathname)) setTimeout(function () { if (/\/new\/?$/.test(location.pathname)) markNewKnown(); }, 12000);
    setInterval(function () { checkNew(false); }, 5 * 60 * 1000);
    // daca site-ul nu poate incarca filtrul cu multe aplicatii, trecem singuri pe „toate aplicatiile”
    setInterval(function () {
      if (!/[?&]apps=/.test(location.search) || !document.body) return;
      if (!/nu s-a putut încărca|couldn.t load|failed to load|could not be loaded/i.test(document.body.innerText || '')) return;
      var n = (decodeURIComponent((location.search.match(/[?&]apps=([^&]*)/) || [])[1] || '').split(',')).length;
      try { sessionStorage.setItem('fd:appsFail', String(n)); } catch (x) { }
      location.replace(location.pathname);
    }, 2500);
    try { var af = sessionStorage.getItem('fd:appsFail'); if (af) { sessionStorage.removeItem('fd:appsFail'); setTimeout(function () { fdToast('Site-ul nu poate filtra ' + af + ' aplicații deodată, așa că îți arăt filmele din toate aplicațiile.'); }, 1500); } } catch (x) { }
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
        if (!t || !(t.closest('#fd-tab,#fd-panel,#fd-load,#fd-toast,#fd-libbar,#fd-libpg,#fd-ov,.fd-ep,.fd-new,.fd-noro,.fd-lang,.fd-seen,.fd-later,.fd-n') ||
            [].some.call(recs[i].addedNodes, function (n) { return n.nodeType === 1 && /^fd-/.test(n.id || n.className || ''); }))) ours = false;
      }
      if (ours) return;
      if (loadAll) { if (!epsT) epsT = setTimeout(function () { epsT = null; paintEps(); }, 1500); return; } // cat se incarca: rar
      counts(); clearTimeout(epsT); epsT = setTimeout(function () { epsT = null; paintEps(); }, 250);
    });
    mo.observe(document.body, { childList: true, subtree: true });
    setTimeout(function () { restore(here()); }, 600);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
