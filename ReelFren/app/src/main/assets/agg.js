/*
 * DramaFren: strange filmele de pe orice site (pagina + raspunsurile JSON ale site-ului),
 * descopera alte site-uri din meniuri si, in modul "robot" (window.__dfCrawl), deruleaza
 * singur pagina si trece prin paginile urmatoare. Totul se trimite aplicatiei (RFBridge).
 */
(function () {
  if (window.__dfAgg) return;
  window.__dfAgg = 1;
  if (window.top !== window) {
    // playerul e adesea intr-un iframe: in verificarea unui film anuntam pagina de sus cand video-ul chiar ruleaza
    // (setarea __dfCheck e pusa de un script care ruleaza dupa acesta: ne uitam putin mai tarziu)
    setTimeout(function () { if (window.__dfCheck) watchPlaysInFrame(); }, 50);
    return;
  }
  var HOST = location.hostname.toLowerCase();
  if (HOST === 'appassets.androidplatform.net') return;

  function send(msg) { try { if (window.RFBridge) window.RFBridge.postMessage(msg); } catch (e) { } }

  // ---------- utilitare ----------
  function abs(u) { try { return new URL(u, location.href).href; } catch (e) { return ''; } }
  function normImg(u) {
    try {
      var x = new URL(u, location.href);
      var p = x.pathname.replace(/-\d{2,4}x\d{2,4}(?=\.\w+$)/, '');
      return (x.hostname + p).toLowerCase();
    } catch (e) { return String(u || '').toLowerCase(); }
  }
  function goodImgUrl(s) {
    if (typeof s !== 'string' || s.length < 8 || s.length > 2000) return false;
    if (/^data:|\.svg(\?|$)|\.gif(\?|$)/i.test(s)) return false;
    return /^(https?:)?\/\//i.test(s) || /^\/[^\/]/.test(s);
  }
  function clean(t) { return String(t || '').replace(/\s+/g, ' ').trim().slice(0, 200); }
  var EP_RE = /(\d{1,4})\s*(?:EPs?\b|Episodes?|Episódios?|Episodios?|Episoden|集|話|Tập|Bölüm|Ep\.)/i;
  var EP_RE2 = /(?:Total|All|全)\s*[:：]?\s*(\d{1,4})|(?:EP|Ep|Episode)\s*[\.:]?\s*(?:1\s*[-~\/]\s*)?(\d{1,4})\s*(?:\/|of)?/;
  // un an (ex. "(2026) - Series") nu e numar de episoade
  function okEps(n) { n = +n || 0; return n > 0 && n < 1500 && !(n >= 1950 && n <= 2100) ? n : 0; }
  function epsFromText(t) {
    if (!t) return 0;
    var m = t.match(EP_RE);
    if (m && okEps(m[1])) return +m[1];
    m = t.match(EP_RE2);
    if (m) return okEps(m[1] || m[2]);
    return 0;
  }

  // ---------- 1. date din raspunsurile JSON ale site-ului ----------
  var jsonItems = {};       // normImg -> {img,title,eps}
  var jsonCount = 0, jsonKeys = null, apiUrls = [];
  var IMG_KEY = /cover|poster|thumb|image|img|pic|photo|vertical/i;
  var BAD_IMG_KEY = /banner|avatar|icon|logo|background|bg_?|horizontal/i;
  var TITLE_KEY = /^(title|name|bookname|book_name|dramaname|drama_name|shortplayname|short_play_name|seriesname|series_name|videoname|video_name|playletname|playlet_name|showname|filmname|movie_name|moviename)$/i;
  var EPS_KEY = /^(episodes?_?(count|num|total|cnt)|(total|all)_?(episodes?|chapters?|eps)(_?(count|num))?|chapter_?(count|num|total|cnt)|eps(_?count)?|episodecount|chaptercount|episodenum|chapternum|totalepisode|totalchapter|ep_?count|ep_?total|series_?count|video_?count|count_?episodes?|lastepisode|last_episode|max_?episode|updateepisode|update_episode)$/i;

  function pickImg(o) {
    var best = '', bestScore = -1;
    for (var k in o) {
      var v = o[k];
      if (!IMG_KEY.test(k)) continue;
      var s = '';
      if (typeof v === 'string') s = v;
      else if (Array.isArray(v) && v.length) s = typeof v[0] === 'string' ? v[0] : (v[0] && (v[0].url || v[0].src)) || '';
      else if (v && typeof v === 'object') s = v.url || v.src || v.cover || '';
      if (!goodImgUrl(s)) continue;
      var score = BAD_IMG_KEY.test(k) ? 0 : (/cover|poster|vertical/i.test(k) ? 3 : 2);
      if (score > bestScore) { best = s; bestScore = score; }
    }
    return best;
  }
  function pickTitle(o) {
    for (var k in o) if (TITLE_KEY.test(k) && typeof o[k] === 'string' && o[k].trim()) return clean(o[k]);
    for (var k2 in o) if (/title|name/i.test(k2) && !/author|actor|tag|genre|categ|user|nick|file|type|lang|channel|platform/i.test(k2)
      && typeof o[k2] === 'string' && o[k2].trim().length > 1) return clean(o[k2]);
    return '';
  }
  function pickEps(o) {
    var best = 0;
    for (var k in o) {
      var v = o[k];
      if (EPS_KEY.test(k)) {
        var n = typeof v === 'number' ? v : parseInt(v, 10);
        if (n > best && okEps(n)) best = n;
      } else if (/^(episodes|chapters|episode_list|episodelist|chapterlist|chapter_list|videos)$/i.test(k) && Array.isArray(v) && v.length > best) {
        best = v.length;
      } else if (typeof v === 'string' && /episode|集|eps/i.test(v) && v.length < 40) {
        var e = epsFromText(v);
        if (e > best) best = e;
      }
    }
    return best;
  }
  // etichetele filmului puse de site (gen, categorie, limba, tara...): pentru genuri si filtre mai sigure
  var TAG_KEY = /genre|tag|categor|label|theme|style|lang|region|country|area|origin|kind|badge|corner|dub/i;
  function addTag(list, v) {
    if (typeof v !== 'string') return;
    v = clean(v);
    if (v.length < 2 || v.length > 30 || /^https?:|^\d+$/.test(v)) return;
    v = v.toLowerCase();
    if (list.indexOf(v) < 0 && list.length < 15) list.push(v);
  }
  function pickTags(o) {
    var tags = [];
    for (var k in o) {
      // camp de tip "isAI": true / "aigc": 1 = film facut cu AI
      if (/^(is_?)?(ai|aigc)(_?(drama|video|flag|tag|content))?$/i.test(k) && (o[k] === true || o[k] === 1 || o[k] === '1')) addTag(tags, 'ai');
      if (!TAG_KEY.test(k)) continue;
      var v = o[k];
      if (typeof v === 'string') v.split(/[,|\/;]/).forEach(function (x) { addTag(tags, x); });
      else if (Array.isArray(v)) v.slice(0, 15).forEach(function (x) {
        if (typeof x === 'string') addTag(tags, x);
        else if (x && typeof x === 'object') addTag(tags, x.title || x.name || x.tagName || x.tag_name || x.genreName || x.label || x.value || x.text || '');
      });
      else if (v && typeof v === 'object') addTag(tags, v.title || v.name || v.label || v.value || '');
    }
    return tags;
  }
  function mergeTags(a, b) { (b || []).forEach(function (t) { if (a.indexOf(t) < 0 && a.length < 15) a.push(t); }); return a; }

  function scan(obj, depth) {
    if (!obj || depth > 9) return 0;
    var found = 0;
    if (Array.isArray(obj)) {
      for (var i = 0; i < obj.length && i < 2000; i++) found += scan(obj[i], depth + 1);
      return found;
    }
    if (typeof obj !== 'object') return 0;
    var img = pickImg(obj), title = img ? pickTitle(obj) : '';
    if (img && title) {
      var key = normImg(img), eps = pickEps(obj), tags = pickTags(obj);
      var prev = jsonItems[key];
      if (!prev) { jsonItems[key] = { img: abs(img), title: title, eps: eps, tags: tags }; jsonCount++; found++; }
      else { if (eps > prev.eps) prev.eps = eps; mergeTags(prev.tags, tags); }
      if (!jsonKeys) jsonKeys = Object.keys(obj).slice(0, 40);
    }
    for (var k in obj) {
      var v = obj[k];
      if (v && typeof v === 'object') found += scan(v, depth + 1);
    }
    return found;
  }
  var pageApis = {}; // url -> true (raspunsuri cu liste de filme si parametru de pagina)
  function onJson(url, text) {
    if (!text || text.length < 20) return;
    var c = text.charAt(0);
    if (c !== '{' && c !== '[') return;
    var data;
    try { data = JSON.parse(text); } catch (e) { return; }
    var n = scan(data, 0);
    if (n > 0) {
      if (apiUrls.length < 8 && apiUrls.indexOf(url) < 0) apiUrls.push(url);
      if (n >= 4 && /[?&](page|pageNo|page_no|pageNum|page_num|p|pg|offset|start|current)=\d+/i.test(url)) pageApis[url] = true;
      dirty = true;
    }
  }
  try {
    var ofetch = window.fetch;
    if (ofetch) {
      window.fetch = function (input, init) {
        var p = ofetch.apply(this, arguments);
        try {
          var url = abs(typeof input === 'string' ? input : (input && input.url) || '');
          p.then(function (r) {
            try {
              var ct = (r.headers.get('content-type') || '');
              if (/json|text\/plain|javascript/i.test(ct) || ct === '') r.clone().text().then(function (t) { onJson(url, t); }).catch(function () { });
            } catch (e) { }
          }).catch(function () { });
        } catch (e) { }
        return p;
      };
    }
    var XO = XMLHttpRequest.prototype.open, XS = XMLHttpRequest.prototype.send;
    XMLHttpRequest.prototype.open = function (m, u) { this.__dfUrl = abs(u); return XO.apply(this, arguments); };
    XMLHttpRequest.prototype.send = function () {
      var x = this;
      x.addEventListener('load', function () {
        try {
          if (x.responseType === '' || x.responseType === 'text') onJson(x.__dfUrl, x.responseText);
          else if (x.responseType === 'json' && x.response) onJson(x.__dfUrl, JSON.stringify(x.response));
        } catch (e) { }
      });
      return XS.apply(this, arguments);
    };
  } catch (e) { }

  // ---------- 2. filmele din pagina (postere) ----------
  function imgSrc(im) {
    var s = im.getAttribute('data-src') || im.getAttribute('data-original') || im.getAttribute('data-lazy-src')
      || im.getAttribute('data-lazy') || im.currentSrc || im.src || '';
    if (!goodImgUrl(s) && im.srcset) s = im.srcset.split(',')[0].trim().split(' ')[0];
    if (!goodImgUrl(s)) return '';
    s = abs(s);
    try { if (new URL(s).pathname.length < 5) return ''; } catch (e) { return ''; } // nu e o imagine (ex. adresa site-ului)
    return s;
  }
  function cardOf(im) {
    var el = im, best = null;
    for (var i = 0; i < 7 && el && el !== document.body; i++, el = el.parentElement) {
      if (el.tagName === 'A' && el.getAttribute('href')) return el;
      if (el.getAttribute && el.getAttribute('onclick')) return el;
      if (!best && el.querySelectorAll && el.querySelectorAll('img').length === 1 && el.textContent.trim().length > 2 && i >= 1) best = el;
    }
    // cardul poate avea linkul in alta parte (titlul)
    if (best) {
      var a = best.querySelector('a[href]');
      if (a) return a.closest('a');
      var up = best.parentElement;
      if (up && up.querySelectorAll('img').length === 1) { a = up.querySelector('a[href]'); if (a) return a; }
    }
    return best;
  }
  function titleOf(card, im) {
    var h = card.querySelector('h1,h2,h3,h4,h5,[class*=title],[class*=name]');
    var t = h && clean(h.textContent);
    if (!t && card.getAttribute('title')) t = clean(card.getAttribute('title'));
    if (!t) t = clean(im.alt || im.title);
    if (!t) {
      var lines = (card.innerText || '').split('\n').map(clean).filter(function (x) { return x.length > 2 && !/^\d+$/.test(x) && !EP_RE.test(x); });
      lines.sort(function (a, b) { return b.length - a.length; });
      t = lines[0] || '';
    }
    return t;
  }
  var domItems = {}; // key -> item
  function harvestDom() {
    var imgs = document.images, added = 0;
    for (var i = 0; i < imgs.length; i++) {
      var im = imgs[i];
      if (im.__dfSeen === 2) continue;
      var src = imgSrc(im);
      if (!src) continue;
      // marimea reala (daca s-a incarcat) sau cea din pagina; posterele sunt verticale
      var w = im.naturalWidth, h = im.naturalHeight;
      if (!w || !h) { w = im.offsetWidth; h = im.offsetHeight; if (w < 40 || h < 40) w = h = 0; }
      if (w && h && (w < 60 || h < w * 1.05)) { if (im.naturalWidth) im.__dfSeen = 2; continue; } // nu e poster (iconita, banner lat)
      if (/logo|icon|avatar|flag|banner|sprite|placeholder|loading/i.test(src)) { im.__dfSeen = 2; continue; }
      var card = cardOf(im);
      if (!card) continue;
      if (card.closest('header,nav') || (!w && card.closest(NAV))) continue; // marime necunoscuta (imaginile oprite la robot) intr-un meniu: nu e film
      var key = normImg(src);
      var href = card.tagName === 'A' ? abs(card.getAttribute('href')) : '';
      if (href && (/^javascript:/i.test(href) || href.split('#')[0] === location.href.split('#')[0])) href = '';
      var oc = !href && card.getAttribute('onclick') ? card.getAttribute('onclick').slice(0, 300) : '';
      var title = titleOf(card, im);
      var eps = epsFromText(card.innerText || '');
      var j = jsonItems[key];
      if (j) { if (!title || title.length < 3) title = j.title; if (j.eps > eps) eps = j.eps; }
      if (!title) continue;
      // etichetele scurte de pe card (ex. "18+", "Romance", "Dubbed")
      var tags = [];
      var tg = card.querySelectorAll('[class*=tag],[class*=badge],[class*=label],[class*=genre],[class*=corner]');
      for (var q = 0; q < tg.length && q < 8; q++) addTag(tags, tg[q].textContent);
      if (j) mergeTags(tags, j.tags);
      // insigna "AI" pe card (text scurt separat: "AI", "AI Drama", "AIGC")
      (card.innerText || '').split('\n').forEach(function (line) {
        if (/^\s*(ai|aigc|ai ?drama|ai ?series|ai ?short|ai ?movie|ai ?video|ai版|ai短剧)\s*$/i.test(line)) addTag(tags, 'ai');
      });
      if (pageIsAi()) addTag(tags, 'ai');
      var it = domItems[key];
      if (!it) { domItems[key] = it = { key: key, img: src, title: title, eps: eps, href: href, oc: oc, tags: tags }; added++; dirty = true; }
      else {
        mergeTags(it.tags || (it.tags = []), tags);
        if (eps > it.eps || (!it.href && href)) { it.eps = Math.max(eps, it.eps); it.href = it.href || href; dirty = true; }
      }
      im.__dfSeen = 2;
    }
    return added;
  }

  // ---------- 3. alte site-uri (meniuri) si paginile urmatoare ----------
  var SOCIAL = /(^|\.)(facebook|fb|twitter|x|t|telegram|whatsapp|wa|pinterest|instagram|youtube|youtu|tiktok|discord|google|gstatic|apple|play\.google|reddit|linkedin|tumblr|vk|ok|weibo|line|gmpg|wordpress|wp|gravatar|cloudflare|jsdelivr|bit|tinyurl|linktr|patreon|paypal|ko-fi|buymeacoffee|dmca|creativecommons|apps\.apple|microsoft|bing|yandex|baidu)\.[a-z.]+$/i;
  var NAV = 'header,nav,aside,footer,[class*=menu],[class*=Menu],[class*=nav],[id*=menu],[id*=nav],[class*=drawer],[class*=sidebar],[class*=side-bar],[role=navigation]';
  function baseDomain(h) { var p = h.split('.'); return p.slice(-2).join('.'); }
  var sites = {}, pages = {};
  var PAGE_RE = /\/page\/\d+\/?$|[?&](page|pg|p|paged|pageNo|page_no)=\d+/i;
  function harvestLinks() {
    var as = document.querySelectorAll('a[href]');
    for (var i = 0; i < as.length; i++) {
      var a = as[i], u;
      try { u = new URL(a.getAttribute('href'), location.href); } catch (e) { continue; }
      if (!/^https?:$/.test(u.protocol)) continue;
      var h = u.hostname.toLowerCase();
      if (h !== HOST) {
        if (SOCIAL.test(h)) continue;
        var inNav = !!a.closest(NAV);
        if (inNav || baseDomain(h) === baseDomain(HOST)) {
          if (!sites[h]) { sites[h] = { url: u.origin + u.pathname + u.search, host: h, label: clean(a.textContent).slice(0, 40) }; dirty = true; }
        }
      } else if (PAGE_RE.test(u.pathname + u.search) || (a.closest(NAV) && u.pathname.length > 1 && !a.querySelector('img'))
          || /(^|[\/_\-?=&])(ai|aigc)([\/_\-?=&]|$)|ai[-_]?(drama|series|shorts?)/i.test(u.pathname + u.search)) { // si sectiunea AI a site-ului
        var pu = u.origin + u.pathname + u.search;
        if (!pages[pu]) { pages[pu] = 1; dirty = true; }
      }
    }
  }

  // ---------- 4. trimiterea catre aplicatie ----------
  var dirty = false, sentKeys = {}, sentSites = {}, sentPages = {}, done = false;
  // pagina / tab-ul site-ului e sectiunea de filme facute cu AI (adresa sau titlul / tab-ul activ)
  var aiPage = null, aiPageAt = '';
  function pageIsAi() {
    if (aiPageAt === location.href && aiPage !== null) return aiPage;
    aiPageAt = location.href;
    var u = decodeURIComponent(location.pathname + location.search + location.hash).toLowerCase();
    var on = /(^|[\/_\-?=&#.])(ai|aigc)([\/_\-?=&#.]|$)|ai[-_ ]?(drama|series|short|movie|video|channel)s?/.test(u);
    if (!on) {
      var h = document.querySelector('h1,h2,[class*=active][class*=tab],[aria-selected=true],[class*=current]');
      on = !!(h && /^\s*(ai|aigc|ai ?(drama|series|shorts?|movies?|videos?|channel))s?\s*$/i.test(clean(h.textContent)));
    }
    aiPage = on;
    return on;
  }

  function report(final) {
    if (IS_FD) return fdReport(final);
    harvestDom(); harvestLinks();
    var items = [];
    for (var k in domItems) {
      var it = domItems[k];
      if (jsonItems[k]) mergeTags(it.tags || (it.tags = []), jsonItems[k].tags);
      var sig = it.eps + '|' + (it.href ? 1 : 0) + '|' + it.title.length + '|' + (it.tags || []).length;
      if (sentKeys[k] === sig) continue;
      sentKeys[k] = sig;
      items.push(it);
    }
    // filme gasite doar in JSON (ex. paginile urmatoare citite de robot): se deschid cautandu-le pe site
    for (var j in jsonItems) {
      if (domItems[j]) continue;
      var ji = jsonItems[j], s2 = ji.eps + '|j|' + ji.tags.length;
      if (sentKeys[j] === s2) continue;
      sentKeys[j] = s2;
      items.push({ key: j, img: ji.img, title: ji.title, eps: ji.eps, href: ji.href || '', oc: '', tags: ji.tags });
    }
    var st = [], pg = [];
    for (var h in sites) if (!sentSites[h]) { sentSites[h] = 1; st.push(sites[h]); }
    for (var p in pages) if (!sentPages[p]) { sentPages[p] = 1; if (!IS_FD) pg.push(p); } // freedrama.ai: lista vine toata din API
    if (!items.length && !st.length && !pg.length && !final) return;
    var msg = { url: location.href, host: HOST, title: document.title, items: items, sites: st, pages: pg, done: !!final, busy: fdBusy > 0 };
    if (extra) for (var ek in extra) msg[ek] = extra[ek];
    if (final || !window.__dfDiagSent) {
      window.__dfDiagSent = 1;
      msg.diag = {
        cf: /just a moment|attention required|un moment/i.test(document.title),
        domCards: Object.keys(domItems).length, jsonItems: jsonCount, jsonKeys: jsonKeys,
        apis: apiUrls, images: document.images.length, links: document.links.length
      };
    }
    send('hub:report:' + JSON.stringify(msg));
  }

  // ---------- 4b. FreeDrama New: freedrama.ai are toata lista in API-ul lui (cate 50 de filme, ~71.000 + 18+):
  // robotul o citeste direct de acolo (titlu, poster vertical, episoade, categorii, link-ul filmului)
  var IS_FD = /(^|\.)freedrama\.ai$/.test(HOST), fdBusy = 0, fdItems = {}, fdSent = {};
  // modul cerut de aplicatie: „new” = doar filmele aparute de data trecuta (a / p = cate erau in liste atunci),
  // altfel = toata lista (si aplicatia scoate filmele care nu mai sunt pe site)
  var FD_Q = location.search + location.hash;
  var FD_MODE = (FD_Q.match(/[?&#]fdmode=(\w+)/) || [])[1] || 'full';
  var FD_LAST = { '': +((FD_Q.match(/[?&#]a=(\d+)/) || [])[1] || 0), '&mark=porn': +((FD_Q.match(/[?&#]p=(\d+)/) || [])[1] || 0) };
  // lista intreaga intrerupta data trecuta (ecran stins, aplicatia inchisa): continuam de unde a ramas (ra / rp)
  var FD_START = { '': +((FD_Q.match(/[?&#]ra=(\d+)/) || [])[1] || 0), '&mark=porn': +((FD_Q.match(/[?&#]rp=(\d+)/) || [])[1] || 0) };
  var fdRes = {}; // lista -> { total, got, ok, start, off }
  function fdAdd(x) {
    if (!x || !x.path || !x.title) return;
    var id = (String(x.path).match(/\/show\/([^/?#]+)/) || [])[1];
    var img = (x.posters && (x.posters.vertical || x.posters.share)) || '';
    if (!id || !img) return;
    img = String(img).replace(/^https:\/\/cdn\.freedrama\.ai\/public\//, 'https://freedrama.ai/i/w360/public/');
    var key = 'freedrama.ai/show/' + id, tags = [];
    (x.categories || []).forEach(function (c) { if (c && c.name) addTag(tags, c.name); });
    if (x.category && x.category.name) addTag(tags, x.category.name);
    (x.marks || []).forEach(function (m) { addTag(tags, m === 'porn' ? '18+' : m); });
    if (x.hot) addTag(tags, 'HOT');
    var eps = okEps(x.episodeCount), prev = fdItems[key];
    if (!prev) { fdItems[key] = { key: key, img: img, title: clean(x.title), eps: eps, href: abs('/ro' + x.path), oc: '', tags: tags }; dirty = true; }
    else { if (eps > prev.eps) { prev.eps = eps; dirty = true; } mergeTags(prev.tags, tags); }
  }
  // o lista a site-ului (toate filmele / 18+), cate 50, de la cele mai noi; maxPages: doar inceputul (filmele noi)
  function fdImport(extraQ, maxPages) {
    // fara pauze cu setTimeout intre pagini: in pagina ascunsa (robotul) telefonul incetineste temporizatoarele
    // (cel mult o data pe minut), asa ca fiecare pagina porneste direct cand vine raspunsul celei dinainte; 3 deodata
    var start = maxPages ? 0 : FD_START[extraQ] || 0;
    var f = ofetch || window.fetch, nextOff = start, got = 0, pages = 0, stop = false, alive = 0, failed = false, hi = start;
    var R = fdRes[extraQ] = { total: 0, got: 0, ok: false, start: start, off: start };
    var W = extraQ ? 1 : 3;
    fdBusy++;
    function workerEnd(err) {
      if (err) failed = true;
      if (--alive > 0) return;
      R.got = got; R.ok = !failed; fdBusy--; dirty = true;
      if (fdBusy === 0) report(true); // gata: trimitem tot acum, fara sa asteptam pasii (incetiniti) ai paginii
    }
    function worker() {
      var fails = 0, off = -1;
      function go() {
        if (stop) return workerEnd(false);
        if (off < 0) {
          if (R.total && nextOff >= R.total) { stop = true; return workerEnd(false); }
          if (maxPages && pages >= maxPages) { stop = true; return workerEnd(false); }
          off = nextOff; nextOff += 50; pages++;
        }
        // o cerere care nu primeste raspuns (site-ul limiteaza cererile, conexiune agatata) se abandoneaza dupa 25 s
        var ac = window.AbortController ? new AbortController() : null, tm = ac ? setTimeout(function () { ac.abort(); }, 25000) : 0, gone = false;
        function once(fn) { return function (x) { if (gone) return; gone = true; clearTimeout(tm); fn(x); }; }
        f('/api/public/read/catalogue?locale=ro-RO&surface=web&sort=new&limit=50' + extraQ + '&offset=' + off, { credentials: 'include', headers: { Accept: 'application/json' }, signal: ac ? ac.signal : undefined })
          .then(function (r) { return r.ok ? r.json() : null; })
          .then(once(function (d) {
            if (!d) return retry();
            fails = 0;
            var res = d.results || [];
            if (typeof d.total === 'number') R.total = d.total;
            // „doar cele noi”: cate pagini trebuie citite = cu cat a crescut lista de data trecuta (+1 de siguranta)
            if (maxPages === 'auto' && R.total) maxPages = FD_LAST[extraQ] ? Math.min(40, Math.ceil(Math.max(0, R.total - FD_LAST[extraQ]) / 50) + 1) : 0;
            res.forEach(fdAdd); got += res.length; R.got = got;
            hi = Math.max(hi, off + 50); R.off = Math.max(start, hi - 50 * W);
            if (!res.length || off > 200000) stop = true;
            off = -1;
            if (Date.now() - fdLastRep > 1500) report(false);
            go();
          }), once(retry));
      }
      function retry() {
        if (++fails > 8) { stop = true; return workerEnd(true); }
        setTimeout(go, Math.min(30000, 3000 * fails)); // site-ul cere pauza (prea multe cereri): asteptam tot mai mult
      }
      alive++;
      go();
    }
    for (var w = 0; w < W; w++) worker();
  }

  var fdLastRep = 0, fdDoneSent = false;
  function fdReport(final) {
    if (fdDoneSent) return; // „gata” a plecat deja (cand s-a terminat citirea)
    var items = [];
    for (var k in fdItems) {
      var it = fdItems[k], sig = it.eps + '|' + it.tags.length;
      if (fdSent[k] === sig) continue;
      fdSent[k] = sig; items.push(it);
      if (items.length >= 3000) break; // mesaje nu prea mari: restul pleaca la urmatorul raport (o data pe secunda)
    }
    var more = false; for (var k2 in fdItems) { var it2 = fdItems[k2]; if (fdSent[k2] !== it2.eps + '|' + it2.tags.length) { more = true; break; } }
    var all = fdRes[''] || {}, porn = fdRes['&mark=porn'] || {};
    var fin = !!final && !more;
    if (!items.length && !fin && !(fdBusy > 0 && Date.now() - fdLastRep > 4000)) return;
    fdLastRep = Date.now();
    if (fin) fdDoneSent = true;
    send('hub:report:' + JSON.stringify({ url: location.href, host: HOST, title: document.title, items: items, sites: [], pages: [], done: fin, busy: fdBusy > 0 || more,
      fd: { mode: FD_MODE === 'new' && FD_LAST[''] > 0 ? 'new' : 'full', a: all.total || 0, p: porn.total || 0,
        g: (all.got || 0) + (porn.got || 0), ao: Math.min(all.off || 0, all.total || 0), po: Math.min(porn.off || 0, porn.total || 0), end: !!(all.ok && porn.ok),
        // lista completa citita pana la capat (fara pauze / erori): abia atunci aplicatia poate scoate filmele disparute
        ok: !!(all.ok && porn.ok && !all.start && !porn.start && all.got >= all.total * 0.98 && porn.got >= porn.total * 0.98 && all.total > 1000) } }));
    if (final && more) report(true); // restul imediat (fara temporizator: in fundal ar intarzia)
  }

  // ---------- 5. robotul: deruleaza, apasa "mai mult", citeste paginile API urmatoare ----------
  var crawlStarted = false;
  function crawl() {
    crawlStarted = true;
    if (IS_FD) {
      var fdNew = FD_MODE === 'new' && FD_LAST[''] > 0;
      fdImport('', fdNew ? 'auto' : 0); fdImport('&mark=porn', fdNew ? 'auto' : 0);
    }
    var rounds = 0, still = 0, lastCount = -1, apiDone = {}, replaying = 0;
    var MORE = /^(load more|show more|more|view more|see more|mai mult|xem thêm|lihat lebih|muat lebih|ver más|cargar más|mais|carregar mais|더보기|もっと見る|加载更多|查看更多|next|next page|next ›|next »|next →|›|»|>|>>|→|▶|▸|❯|⟩|older|următoarea|siguiente|próxima|berikutnya|tiếp)$/i;
    // butonul spre pagina urmatoare poate fi doar o sageata (fara text): ne uitam si la aria-label / title / clasa
    function isMore(b) {
      if (b.disabled || b.getAttribute('aria-disabled') === 'true' || /disabled/i.test(b.className || '')) return false;
      var t = clean(b.textContent);
      if (t.length < 20 && MORE.test(t)) return true;
      if (t.length <= 2) {
        var lab = (b.getAttribute('aria-label') || '') + ' ' + (b.getAttribute('title') || '') + ' ' + (typeof b.className === 'string' ? b.className : '');
        return /(^|[^a-z])(next|more)([^a-z]|$)|chevron-right|arrow-right|page-next|pagination-next/i.test(lab);
      }
      return false;
    }
    function step() {
      if (done) return;
      if (/just a moment|attention required/i.test(document.title)) { // verificarea Cloudflare: asteptam
        if (++rounds > 20) { done = true; report(true); return; }
        return setTimeout(step, 1000);
      }
      rounds++;
      window.scrollTo(0, document.documentElement.scrollHeight);
      var bs = document.querySelectorAll('button,a,[role=button],div[class*=more],span[class*=more]');
      for (var i = 0; i < bs.length; i++) {
        var b = bs[i];
        if (b.offsetParent && isMore(b)) {
          if (b.tagName === 'A') { var hh = b.getAttribute('href') || ''; if (hh && hh.charAt(0) !== '#' && !/^javascript/i.test(hh)) continue; }
          try { b.click(); } catch (e) { }
          break;
        }
      }
      replayApis();
      harvestDom();
      var count = Object.keys(domItems).length + jsonCount;
      if (count === lastCount) still++; else { still = 0; lastCount = count; }
      report(false);
      // gata cand nu mai apar filme noi (3 secunde) si nu mai citim pagini din API
      if ((still >= 3 && !replaying && !fdBusy) || (rounds > 150 && !fdBusy) || rounds > 3600) {
        done = true;
        setTimeout(function () { report(true); }, 300);
        return;
      }
      setTimeout(step, 1000);
    }
    // listele din API cu numar de pagina: cerem si paginile urmatoare (pana nu mai vin filme noi)
    function replayApis() {
      Object.keys(pageApis).forEach(function (u) {
        if (apiDone[u]) return;
        apiDone[u] = 1;
        var m = u.match(/([?&](?:page|pageNo|page_no|pageNum|page_num|p|pg|offset|start|current)=)(\d+)/i);
        if (!m) return;
        var isOffset = /offset|start/i.test(m[1]);
        var lim = u.match(/[?&](?:limit|size|pageSize|page_size|per_page|count|num)=(\d+)/i);
        var stepN = isOffset ? (lim ? +lim[1] : 20) : 1;
        var n = +m[2], misses = 0, pagesRead = 0;
        replaying++;
        (function next() {
          if (pagesRead++ > 300 || misses >= 2) { replaying--; return; }
          n += stepN;
          var nu = u.replace(m[0], m[1] + n);
          apiDone[nu] = 1;
          var before = jsonCount;
          var f = ofetch || window.fetch;
          f(nu, { credentials: 'include' }).then(function (r) { return r.text(); }).then(function (t) {
            var data; try { data = JSON.parse(t); } catch (e) { misses++; return next(); }
            scan(data, 0);
            if (jsonCount === before) misses++; else { misses = 0; dirty = true; }
            next();
          }).catch(function () { misses++; setTimeout(next, 300); });
        })();
      });
    }
    setTimeout(step, 1200);
  }

  // ---------- cautare in campul de cautare al site-ului ----------
  var SEARCH_SEL = 'input[type=search],input[placeholder*=earch i],input[placeholder*=cari i],input[placeholder*=busca i],input[placeholder*=tìm i],'
    + 'input[name*=search i],input[id*=search i],input[class*=search i],input[name=s],input[name=q],input[name=keyword],input[name=kw]';
  function visible(el) { return !!(el.offsetParent || el.getClientRects().length); }
  function searchInput(allowPlain) {
    var l = document.querySelectorAll(SEARCH_SEL);
    for (var i = 0; i < l.length; i++) if (visible(l[i])) return l[i];
    if (!allowPlain) return null;
    var t = document.querySelectorAll('input[type=text],input:not([type])');
    for (var j = 0; j < t.length; j++) if (visible(t[j]) && !/https?:|url|link|email|mail/i.test((t[j].placeholder || '') + ' ' + (t[j].name || ''))) return t[j];
    return null;
  }
  function siteSearch(text) {
    var inp = searchInput(false);
    if (!inp) {
      // campul apare doar dupa ce apesi fila "Search Title" sau lupa
      var cands = document.querySelectorAll('button,a,[role=tab],[role=button],li,span,div');
      for (var i = 0; i < cands.length && !inp; i++) {
        var c = cands[i], t = clean(c.textContent);
        if (t.length > 25 || !/^(search|search title|search drama|search by title|cauta|cari|buscar|tìm kiếm|搜索)$/i.test(t)) continue;
        if (c.children.length > 2) continue;
        try { c.click(); } catch (e) { }
        inp = searchInput(false);
      }
      if (!inp) {
        var icon = document.querySelector('[class*=search i]:not(input),[aria-label*=earch i],[title*=earch i]');
        if (icon) { try { icon.click(); } catch (e) { } inp = searchInput(false); }
      }
      if (!inp) inp = searchInput(true);
    }
    if (!inp) return false;
    try { inp.focus(); } catch (e) { }
    var setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
    setter.call(inp, text);
    inp.dispatchEvent(new Event('input', { bubbles: true }));
    inp.dispatchEvent(new Event('change', { bubbles: true }));
    ['keydown', 'keypress', 'keyup'].forEach(function (t) {
      inp.dispatchEvent(new KeyboardEvent(t, { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true }));
    });
    var btn = (inp.form && inp.form.querySelector('button,[type=submit]')) || (inp.parentElement && inp.parentElement.querySelector('button'))
      || (inp.parentElement && inp.parentElement.parentElement && inp.parentElement.parentElement.querySelector('button'));
    if (btn) { try { btn.click(); } catch (e) { } }
    else if (inp.form) { try { inp.form.requestSubmit ? inp.form.requestSubmit() : inp.form.submit(); } catch (e) { } }
    return true;
  }

  // ---------- 7. cautare pe site pentru lista din aplicatie (window.__dfSearch = {q, tok}) ----------
  var extra = null;
  function searchMode() {
    var o = window.__dfSearch, q = String(o.q || '');
    var mark = 'dfsearch_' + o.tok, rounds = 0, still = 0, last = -1, submitted = false;
    try { submitted = !!sessionStorage.getItem(mark); } catch (e) { }
    // filmele care erau deja pe pagina inainte de cautare (pe site-urile fara pagina de rezultate) nu sunt rezultate
    var baseline = null;
    function hits() {
      var h = [];
      for (var k in domItems) if (!baseline || !baseline[k]) h.push(k);
      for (var j in jsonItems) if (!domItems[j] && (!baseline || !baseline[j])) h.push(j);
      return h.slice(0, 300);
    }
    function urlHasQ() {
      var u;
      try { u = decodeURIComponent(location.href.replace(/\+/g, ' ')); } catch (e) { u = location.href; }
      return u.toLowerCase().indexOf(q.toLowerCase()) >= 0;
    }
    function learnUrl() {
      // adresa paginii de rezultate, cu {q} in locul cuvintelor cautate: data viitoare mergem direct acolo
      var h = location.href, forms = [encodeURIComponent(q), encodeURIComponent(q).replace(/%20/g, '+'), q.replace(/ /g, '+'), q.replace(/ /g, '-'), q];
      for (var i = 0; i < forms.length; i++) {
        var at = h.toLowerCase().indexOf(forms[i].toLowerCase());
        if (at >= 0) return h.slice(0, at) + '{q}' + h.slice(at + forms[i].length);
      }
      return '';
    }
    function finish(fail) {
      if (done) return;
      done = true;
      extra = { search: q, searchUrl: urlHasQ() ? learnUrl() : '', hits: hits() };
      if (fail) extra.fail = fail; // site-ul n-a raspuns (eroare / verificare): aplicatia il mai incearca o data la final
      report(true);
    }
    function step() {
      if (done) return;
      if (/just a moment|attention required/i.test(document.title)) { if (++rounds > 8) return finish('cf'); return setTimeout(step, 1000); }
      rounds++;
      if (!submitted && !urlHasQ()) {
        if (rounds > 5) { extra = { search: q, hits: [] }; done = true; report(true); return; } // pagina nu are cautare
        harvestDom();
        baseline = {};
        for (var bk in domItems) baseline[bk] = 1;
        for (var bj in jsonItems) baseline[bj] = 1;
        if (siteSearch(q)) {
          submitted = true;
          try { sessionStorage.setItem(mark, '1'); } catch (e) { }
          still = 0; last = -1;
        }
        return setTimeout(step, 800);
      }
      harvestDom();
      // serverul site-ului a raspuns cu eroare (ex. "The API returned HTTP 502"): nu mai asteptam
      if (submitted && !hits().length && isErrorPage()) return finish('err');
      var c = Object.keys(domItems).length + jsonCount;
      if (c === last) still++; else { still = 0; last = c; }
      extra = { search: q, hits: hits() };
      report(false);
      // gata cand nu mai apar filme noi ~2 secunde (cat timp apar, continuam)
      if (still >= 3 || rounds > 22) return finish();
      if (rounds % 2 === 0) window.scrollTo(0, document.documentElement.scrollHeight);
      setTimeout(step, 700);
    }
    setTimeout(step, 600);
  }

  // ---------- 6. deschiderea unui film ales din lista (pagina fara link direct) ----------
  function openRequested() {
    var o = window.__dfOpen;
    if (!o) return;
    var mark = 'dfopen_' + o.tok;
    try { if (sessionStorage.getItem(mark)) return; sessionStorage.setItem(mark, '1'); } catch (e) { }
    var target = o.key, tries = 0, searched = false;
    function findCard() {
      var imgs = document.images;
      for (var i = 0; i < imgs.length; i++) {
        var s = imgSrc(imgs[i]);
        if (s && normImg(s) === target) return cardOf(imgs[i]) || imgs[i];
      }
      if (o.oc) {
        var els = document.querySelectorAll('[onclick]');
        for (var j = 0; j < els.length; j++) if (els[j].getAttribute('onclick').slice(0, 300) === o.oc) return els[j];
      }
      return null;
    }
    function trySearch() {
      searched = true;
      return o.title ? siteSearch(o.title) : false;
    }
    function tick() {
      if (/just a moment/i.test(document.title)) return setTimeout(tick, 1000);
      var c = findCard();
      if (c) { try { c.scrollIntoView({ block: 'center' }); } catch (e) { } c.click(); return; }
      tries++;
      if (o.oc && tries === 10) { try { (new Function(o.oc))(); return; } catch (e) { } }
      if (!searched && tries === 6) trySearch();
      if (tries < 12 && !searched) window.scrollTo(0, document.documentElement.scrollHeight);
      if (tries < 40) setTimeout(tick, 700);
    }
    setTimeout(tick, 800);
  }

  // ---------- pagina de eroare a site-ului (filmul nu e disponibil acolo) ----------
  var BROKEN = /anda akan dialihkan|akan dialihkan ke|you will be redirected to|you are being redirected to|redirecting you to|data not found|no cache available|drama not found|video not found|series not found|content not found|not available in your region|no episodes? (found|available)|episode not found|failed to load (data|drama|video)|the resource requested could not be found|404 not found|page not found|this page (could not|can't|cannot) be found/i;
  function checkBroken() {
    if (window.__dfCrawl || window.__dfSearch || window.__dfCheck || window.__dfBrokenSent) return;
    var t = (document.body && document.body.innerText) || '';
    // pagina de eroare a serverului (ex. "404 Not Found"): titlul o spune chiar daca textul e scurt sau gol
    var is404 = /^\s*(404|not found)\b/i.test(document.title || '') || /^\s*404\s+not found/i.test(t);
    if (!is404 && (t.length > 4000 || !BROKEN.test(t))) return;
    var v = document.querySelector('video');
    if (v && (v.currentSrc || v.src)) return;
    window.__dfBrokenSent = 1;
    send('hub:broken:' + location.href);
  }

  // ---------- 8. verificare in pagina ascunsa (window.__dfCheck = {tok, mode: 'site' | 'film', eps}) ----------
  // pagina de eroare a serverului / site cazut (nu e site de filme)
  var ERRPAGE = /host error|web server is down|origin is unreachable|connection timed out|bad gateway|service (temporarily )?unavailable|error code:? ?5\d\d|cloudflare.{0,40}\b5(02|20|21|22|23|24|25|26)\b|\b5(02|20|21|22|23|24|25|26)\b.{0,40}cloudflare|404 not found|the resource requested could not be found|page not found|account (has been )?suspended|domain (is )?(for sale|expired|parked)|this site can.?t be reached|server not found|dns_probe|api returned (http )?[45]\d\d|check the token or server access|failed to fetch data from (the )?(api|server)/i;
  function isErrorPage() {
    var body = ((document.body && document.body.innerText) || '');
    var t = (document.title || '') + ' ' + body.slice(0, 3000);
    return ERRPAGE.test(t) || (body.length < 4000 && BROKEN.test(body));
  }
  // pagina de verificare Cloudflare (dupa text, in orice varianta, sau dupa elementele ei)
  var CF_TXT = /just a moment|attention required|verify(ing)? (that )?you are (a )?human|un moment|checking (your browser|if the site connection is secure)|performing security verification|security check|needs to review the security of your connection|enable javascript and cookies to continue|ddos protection/i;
  function isChallenge() {
    if (CF_TXT.test(document.title + ' ' + ((document.body && document.body.innerText) || '').slice(0, 1500))) return true;
    return !!document.querySelector('iframe[src*="challenges.cloudflare.com"],script[src*="challenge-platform"],#challenge-form,#challenge-running,#cf-challenge-running,.cf-turnstile,#turnstile-wrapper,[name="cf-turnstile-response"]');
  }
  function sendCheck(o) { send('hub:check:' + JSON.stringify(o)); }

  // site: merge (are filme / pagina normala), cere verificare Cloudflare, sau e cazut
  function checkSite(o) {
    var start = Date.now();
    (function tick() {
      var cf = isChallenge(), err = !cf && isErrorPage();
      harvestDom();
      var cards = Object.keys(domItems).length + jsonCount, el = Date.now() - start;
      if (err || cards >= 3 || (cf && el > 1500) || el > 15000) {
        report(false);
        sendCheck({ tok: o.tok, kind: 'site', host: HOST, cf: cf, err: err, cards: cards, title: document.title.slice(0, 80) });
        return;
      }
      setTimeout(tick, 1000);
    })();
  }

  // video-urile care chiar ruleaza (cate unul pe fiecare adresa de video), in pagina si in iframe-urile playerului
  var plays = 0, playSeen = {};
  function countPlay(key) { if (!key || playSeen[key]) return; playSeen[key] = 1; plays++; }
  function nudgeVideos(doc) {
    var vs = doc.querySelectorAll('video');
    for (var i = 0; i < vs.length; i++) {
      var v = vs[i];
      try { v.muted = true; v.volume = 0; } catch (e) { }
      if (v.paused && (v.currentSrc || v.src || v.querySelector('source'))) { try { var p = v.play(); if (p && p.catch) p.catch(function () { }); } catch (e) { } }
      if (v.currentTime > 0.3) countPlay((v.currentSrc || v.src || 'v') + '#' + Math.floor(v.duration || 0));
    }
  }
  function watchPlaysInFrame() {
    var sent = {};
    setInterval(function () {
      if (!document.documentElement) return;
      var vs = document.querySelectorAll('video');
      for (var i = 0; i < vs.length; i++) {
        var v = vs[i];
        try { v.muted = true; v.volume = 0; } catch (e) { }
        if (v.paused && (v.currentSrc || v.src)) { try { var p = v.play(); if (p && p.catch) p.catch(function () { }); } catch (e) { } }
        var key = (v.currentSrc || v.src || 'v') + '#' + Math.floor(v.duration || 0);
        if (v.currentTime > 0.3 && !sent[key]) { sent[key] = 1; try { window.top.postMessage({ dfPlay: key }, '*'); } catch (e) { } }
      }
    }, 700);
  }

  var PLAY_TXT = /^(start watching|watch now|watch|play now|play|continue watching|resume|▶|►|episode 0*1|ep\.? ?0*1|e0*1|0*1|vizioneaz[aă]|ver ahora|assistir)$/i;
  // cuvinte intregi (nu "block", "clock"...), cautate doar in clase / etichete / numele pozelor, nu in tot codul
  var LOCK_RX = /(^|[^a-z])(locked|lock|vip|unlock|coins?|premium|paid|purchase|subscribe)([^a-z]|$)/i;
  function visibleEl(el) { var r = el.getBoundingClientRect(); return r.width > 4 && r.height > 4 && getComputedStyle(el).visibility !== 'hidden'; }
  function clickable(el) { return (el.closest && el.closest('a,button,[role=button],[onclick],li,div')) || el; }
  // lista de episoade de pe pagina: elemente al caror text e doar un numar ("001", "12", "EP 3", "Episode 4")
  function episodeList() {
    var els = document.querySelectorAll('a,button,li,span,div,[role=button],[role=tab]'), map = {}, locked = 0;
    for (var i = 0; i < els.length && i < 6000; i++) {
      var e = els[i];
      if (e.children.length > 3) continue;
      var m = clean(e.textContent).match(/^(?:ep\.?\s*|episode\s*|e)?0*(\d{1,4})$/i);
      if (!m || !visibleEl(e)) continue;
      var n = +m[1];
      if (!n || n > 3000) continue;
      if (!map[n] || map[n].contains(e)) map[n] = e;
    }
    var nums = Object.keys(map).map(Number).sort(function (a, b) { return a - b; });
    // o lista adevarata incepe cu 1 si e (aproape) continua
    if (!nums.length || nums[0] !== 1 || nums.length < Math.min(3, nums[nums.length - 1]) * 0.5) return { nums: [], map: {}, locked: 0 };
    function isLocked(n) {
      var box = map[n].closest('a,button,li,[role=button],[role=tab]') || map[n].parentElement || map[n];
      var par = box.parentElement;
      var sig = (typeof box.className === 'string' ? box.className : '') + ' ' + (box.getAttribute('aria-label') || '') + ' ' + (box.getAttribute('title') || '')
        + ' ' + (par && typeof par.className === 'string' && par.children.length <= 3 ? par.className : '');
      var sub = box.querySelectorAll('*');
      for (var j = 0; j < sub.length && j < 30; j++) {
        var c = sub[j].getAttribute('class'), al = sub[j].getAttribute('alt'), src = sub[j].getAttribute('src') || sub[j].getAttribute('href') || sub[j].getAttribute('xlink:href');
        sig += ' ' + (c || '') + ' ' + (al || '') + ' ' + (src ? src.split('/').pop() : '');
      }
      return /🔒/.test(box.textContent) || LOCK_RX.test(sig.replace(/[-_.]/g, ' '));
    }
    nums.forEach(function (n) { if (isLocked(n)) locked++; });
    // episodul 1 tocmai a pornit: daca si el pare "blocat", semnul gasit nu inseamna blocare (ex. o clasa comuna)
    if (locked && isLocked(nums[0])) locked = 0;
    return { nums: nums, map: map, locked: locked };
  }
  function clickPlay(tries) {
    var els = document.querySelectorAll('button,a,[role=button],div,span');
    for (var i = 0; i < els.length; i++) {
      var e = els[i];
      if (e.children.length > 2 || !visibleEl(e)) continue;
      var t = clean(e.textContent) || e.getAttribute('aria-label') || e.getAttribute('title') || '';
      if (!PLAY_TXT.test(t.trim())) continue;
      var a = e.closest('a[href]');
      if (a) { try { if (new URL(a.href).hostname.split('.').slice(-2).join('.') !== HOST.split('.').slice(-2).join('.')) continue; } catch (x) { continue; } }
      try { clickable(e).click(); } catch (x) { }
      return true;
    }
    // un buton de play fara text (pictograma) peste player
    var ic = document.querySelector('[class*=play i]:not(video),[aria-label*=play i]');
    if (ic && tries % 2 === 1) { try { ic.click(); } catch (x) { } return true; }
    return false;
  }

  // butonul cu ultima pagina a listei de episoade ("51-100", "101-150"...)
  function clickLastRange() {
    var els = document.querySelectorAll('a,button,li,span,div,[role=tab]'), best = null, bestEnd = 0;
    for (var i = 0; i < els.length && i < 6000; i++) {
      var e = els[i];
      if (e.children.length > 2 || !visibleEl(e)) continue;
      var m = clean(e.textContent).match(/^(?:ep\.?\s*)?(\d{1,4})\s*[-–~]\s*(\d{1,4})$/i);
      if (!m || +m[2] <= +m[1] || +m[2] <= bestEnd) continue;
      best = e; bestEnd = +m[2];
    }
    if (!best) return false;
    try { clickable(best).click(); } catch (x) { return false; }
    return true;
  }

  // film: porneste episodul 1, apoi ultimul episod din lista; episoadele blocate (VIP / monede) = incomplet
  function checkFilm(o) {
    var key = 'dfchk_' + o.tok, st;
    try { st = JSON.parse(sessionStorage.getItem(key) || 'null'); } catch (e) { st = null; }
    if (!st) st = { phase: 'ep1', at: Date.now(), clicks: 0, info: null };
    function save() { try { sessionStorage.setItem(key, JSON.stringify(st)); } catch (e) { } }
    function finish(res, why) {
      if (st.done) return;
      st.done = 1; save();
      sendCheck({ tok: o.tok, kind: 'film', res: res, why: why || '', info: st.info });
    }
    window.addEventListener('message', function (ev) { if (ev.data && ev.data.dfPlay) countPlay(ev.data.dfPlay); });
    var base = 0, phaseStart = Date.now(), lastClick = 0;
    function tick() {
      if (st.done) return;
      if (isChallenge()) return setTimeout(tick, 1500);
      if (isErrorPage()) return finish('bad', 'pagina de eroare a site-ului');
      nudgeVideos(document);
      var now = Date.now();
      if (st.phase === 'ep1') {
        if (plays > 0) {
          var L = episodeList();
          var lmax = L.nums.length ? L.nums[L.nums.length - 1] : 0;
          // serial lung cu lista pe pagini ("1-50", "51-100"): deschidem ultima pagina a listei
          if (o.eps > 3 && lmax && lmax < o.eps * 0.8 && !st.rangeTried) {
            st.rangeTried = 1; save();
            if (clickLastRange()) return setTimeout(tick, 1500);
          }
          st.info = { listed: L.nums.length, max: L.nums.length ? L.nums[L.nums.length - 1] : 0, locked: L.locked };
          if (L.locked > 0) return finish('inc', L.locked + ' episoade blocate (VIP / monede)');
          // lista vizibila mai scurta decat numarul de episoade: de obicei e doar impartita pe pagini; nu e o dovada
          // ca lipsesc episoade, deci filmul (care porneste) e bun
          if (o.eps > 3 && st.info.max && st.info.max < o.eps * 0.8) return finish('ok', 'lista arată ' + st.info.max + ' din ' + o.eps + ' episoade');
          if (st.info.max < 2) return finish('ok', '');
          // ultimul episod: daca nu porneste, serialul se opreste pe drum
          st.phase = 'last'; save();
          base = plays; phaseStart = now;
          try { clickable(L.map[st.info.max]).click(); } catch (e) { }
          return setTimeout(tick, 1000);
        }
        if (now - lastClick > 3000 && st.clicks < 5) { lastClick = now; st.clicks++; save(); clickPlay(st.clicks); }
        if (now - st.at > 25000) return finish('bad', 'episodul 1 nu porneste');
        return setTimeout(tick, 1000);
      }
      // faza 'last' (si dupa o eventuala trecere pe alta pagina)
      if (plays > base) return finish('ok', '');
      if (now - phaseStart > 20000) return finish('inc', 'ultimul episod nu porneste');
      if (now - lastClick > 5000 && plays === 0) { lastClick = now; clickPlay(1); }
      setTimeout(tick, 700);
    }
    setTimeout(tick, 1500);
  }

  // ---------- pornire ----------
  function boot() {
    // film fara link direct: intai il deschidem din lista site-ului, apoi il verificam pe pagina lui
    var waitOpen = false;
    if (window.__dfCheck && window.__dfOpen) {
      try { waitOpen = !sessionStorage.getItem('dfopen_' + window.__dfOpen.tok); } catch (e) { }
    }
    openRequested();
    report(false);
    if (window.__dfCheck) {
      if (window.__dfCheck.mode === 'site') checkSite(window.__dfCheck);
      else if (window.__dfCheck.mode === 'film') {
        // daca site-ul deschide filmul fara sa schimbe pagina, verificam aici dupa cateva secunde
        if (waitOpen) setTimeout(function () { checkFilm(window.__dfCheck); }, 9000);
        else checkFilm(window.__dfCheck);
      }
    }
    if (window.__dfSearch) searchMode();
    // pagina de eroare a site-ului ("Data Not Found / No Cache Available"...): o cautam 30 s de la deschidere,
    // si din nou cand site-ul schimba pagina fara reincarcare (ex. din lista site-ului in pagina filmului)
    var brokenHref = '', brokenUntil = 0;
    setInterval(function () {
      if (location.href !== brokenHref) { brokenHref = location.href; window.__dfBrokenSent = 0; brokenUntil = Date.now() + 30000; }
      if (Date.now() < brokenUntil) checkBroken();
    }, 2500);
    setInterval(function () {
      if (window.__dfSearch) return;
      if (window.__dfCrawl && !crawlStarted) crawl();
      if (!crawlStarted) { dirty = false; report(false); }
    }, 2000);
    setTimeout(function () { if (window.__dfCrawl && !crawlStarted) crawl(); }, 300);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
