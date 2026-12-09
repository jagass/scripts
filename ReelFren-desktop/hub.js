// DramaFren pe desktop: lista comuna de filme de pe toate site-urile (aceeasi logica ca Hub.java din
// aplicatia Android). Primeste filmele gasite de agg.js, descopera site-uri noi, grupeaza posterele
// identice (dHash) pastrand varianta cu cele mai multe episoade, conduce robotul si cautarea pe site-uri.
'use strict';
const fs = require('fs');
const path = require('path');

// configurabile: ReelFren foloseste aceeasi lista, doar cu reelfren.net (vezi Hub.configure)
let APP = 'DramaFren', FAMILY = 'dramafren.org';
let SEEDS = [
  'https://idrama.dramafren.org/', 'https://dramafren.org/', 'https://dramabox.dramafren.org/',
  'https://dramawave.dramafren.org/', 'https://flickreels.dramafren.org/', 'https://goodshort.dramafren.org/',
  'https://netshort.dramafren.org/', 'https://radreel.dramafren.org/', 'https://shortmax.dramafren.org/',
  'https://stardusttv.dramafren.org/', 'https://viglo.dramafren.org/',
];
let MAX_PAGES_PER_HOST = 150;
const SAME_DIST = 5;
const DEEP_WORDS = ['ceo', 'love', 'wife', 'husband', 'marriage', 'divorce', 'revenge', 'billionaire', 'boss', 'heir',
  'secret', 'baby', 'mafia', 'alpha', 'werewolf', 'vampire', 'princess', 'queen', 'king', 'doctor',
  'rich', 'return', 'reborn', 'betray', 'contract', 'pregnant', 'twins', 'daughter', 'son', 'mother',
  'bride', 'ex', 'regret', 'hidden', 'fake', 'destiny', 'dragon', 'god', 'war', 'lucky',
  'sweet', 'hate', 'fall', 'night', 'heart', 'girl', 'man', 'life', 'family', 'the'];
// teme cautate imediat dupa cele de 18+: sotia il insala, el o pierde si incearca s-o recucereasca etc.
const CHEAT_WORDS = ['cheating wife', 'unfaithful', 'cheated', 'betrayed', 'betrayal', 'win her back', 'win you back', 'wife he lost', 'regret', 'too late', 'ex-wife', 'ex husband', 'after divorce', 'divorce', 'remarry', 'chasing my ex', 'begging', 'his regret', 'lost her', 'second chance', 'cheat', 'mistress', 'affair', 'she left', 'come back to me'];
const ROMANCE_WORDS = ['passion', 'desire', 'seduce', 'seduction', 'lust', 'steamy', 'forbidden', 'affair', 'one night',
  'night stand', 'temptation', 'tempt', 'sinful', 'sin', 'bed', 'hot', 'kiss', 'lover', 'mistress',
  'obsession', 'obsessed', 'addicted', 'dirty', 'pleasure', 'sexy', 'intimate', 'erotic', 'crave',
  'possess', 'possessive', 'touch', 'naughty', 'wild', 'lingerie', 'spicy', 'night with', 'hookup',
  'bad boy', 'stepbrother', 'bodyguard', 'professor', 'my boss', 'secret lover', 'dangerous', 'claim',
  'pregnant by', 'contract lover', 'sugar daddy', 'heat', 'mate', 'submit', 'dominant', 'taboo'];

// varianta care merge e aleasa prima; cele stricate / incomplete ultimele
function rank(it) { return it.bad || it.chk === 2 || it.chk === 3 ? 0 : it.chk === 1 ? 2 : 1; }
const RECHECK_MS = 3 * 24 * 3600 * 1000;
const FULL_RX = /full (movie|episodes?|drama|version|series)|complete (series|drama|episodes?)|all episodes|\bfull\s*$|\(full\)|\[full\]/i;
// titlul pentru lista de blocate: doar litere mici si cifre (la fel ca in lista din aplicatie)
function blockTitle(t) { return String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim(); }
function hostOf(url) { try { return new URL(url).hostname.toLowerCase(); } catch (e) { return ''; } }
function baseOf(host) { const p = String(host || '').split('.'); return p.length <= 2 ? host : p.slice(-2).join('.'); }

// amprenta pe 64 de biti, tinuta ca 16 caractere hex; comparatia pe doua jumatati de 32 de biti
function pop32(x) { x -= (x >>> 1) & 0x55555555; x = (x & 0x33333333) + ((x >>> 2) & 0x33333333); return (((x + (x >>> 4)) & 0x0f0f0f0f) * 0x01010101) >>> 24; }
function parts(hex) { return [parseInt(hex.slice(0, 8), 16) >>> 0, parseInt(hex.slice(8, 16), 16) >>> 0]; }
function bits(hex) { const p = parts(hex); return pop32(p[0]) + pop32(p[1]); }
function dist(a, b) { const x = parts(a), y = parts(b); return pop32((x[0] ^ y[0]) >>> 0) + pop32((x[1] ^ y[1]) >>> 0); }

class Hub {
  /**
   * owner: { createCrawler(), createSearcher(), loadWith(view, startJs, url), destroyHidden(view), closeTop(),
   *          toCatalog(msg), openUrl(url, openJs), allowHost(host), copyText(text), toast(text), fetchImage(url, referer) -> Promise<Buffer>,
   *          hashImage(buffer) -> Promise<hex|null> }
   */
  constructor(dir, owner) {
    this.owner = owner;
    this.file = path.join(dir, 'hub.json');
    this.sites = new Map();
    this.items = new Map();
    this.diag = new Map();
    // robot
    this.crawler = null; this.crawling = false; this.queue = []; this.visited = new Set(); this.perHost = new Map();
    this.current = ''; this.crawlPageAt = 0; this.pagesDone = 0; this.newThisRun = 0; this.timeout = null;
    // cautare
    this.searchers = []; this.searcherJob = new Map(); this.searcherFound = new Map(); this.searcherTimeout = new Map();
    this.searchQueue = []; this.deepEmpty = new Map(); this.searchQ = ''; this.searchTok = '';
    this.searchHits = new Set(); this.hitsQ = ''; this.searching = false; this.deep = false;
    this.searchTotal = 0; this.searchDone = 0; this.searchFound = 0; this.retryQueue = []; this.failedSites = new Set();
    // amprente
    this.hashing = 0; this.hashQueue = []; this.hashActive = 0;
    this.pushTimer = null; this.saveTimer = null; this.lastPush = 0;
    this.lastOpened = ''; this.lastOpenAt = 0;
    this.prog = new Map(); this.lastProgPush = 0;
    // "Verifica toate": site-urile deschise pe rand pentru verificarea Cloudflare
    this.verifyQueue = []; this.verifyHost = ''; this.verifyTotal = 0; this.verifyDone = 0; this.verifyTimer = null;
    // verificari in pagini ascunse
    this.workers = []; this.workerTask = new Map(); this.workerTimeout = new Map(); this.tasks = [];
    this.taskMode = ''; this.taskTotal = 0; this.taskDone = 0; this.nOk = 0; this.nBad = 0; this.nInc = 0; this.discoverPhase = 0;
    this.blockedKeys = new Set(); this.blockedTitles = new Set(); this.blockedHashes = new Set();
    this.siteFails = new Map(); this.cfSites = []; this.deadSites = []; this.revived = []; this.newSites = new Set(); this.keptNew = [];
    this.load();
    SEEDS.forEach((s) => this.addSite(s, '', false));
    this.removeJunkSites();
    // stare veche gresita: site cu filme marcat "niciun film gasit"
    const withItems = new Set([...this.items.values()].map((it) => it.host));
    for (const s of this.sites.values()) if (s.status === 'gol' && withItems.has(s.host)) s.status = 'ok';
    for (const h of this.sites.keys()) owner.allowHost(h);
    for (const it of this.items.values()) if (it.hs === 0 || it.hs === 3) { it.hs = 0; this.queueHash(it); }
    // FreeDrama New: lista se actualizeaza singura (filme noi la deschidere / din ora in ora; toata lista o data la 3 zile
    // cand calculatorul e in priza, ca sa scoatem filmele care nu mai sunt pe site)
    this.fdFile = path.join(dir, 'fdsync.json'); this.fdRun = false; this.fdSeen = new Set(); this.fdInfo = null;
    if (FAMILY === 'freedrama.ai') { setTimeout(() => this.fdAuto(), 15000); setInterval(() => this.fdAuto(), 30 * 60000); }
  }

  fdSync() { try { return JSON.parse(fs.readFileSync(this.fdFile, 'utf8')) || {}; } catch (e) { return {}; } }
  fdAuto() {
    if (FAMILY !== 'freedrama.ai' || this.crawling || this.searching || !SEEDS.length) return;
    const sy = this.fdSync(), now = Date.now(), lf = sy.full || 0, ln = sy.new || 0, a = sy.a || 0, p = sy.p || 0;
    let mode = null;
    const hard = this.owner.canWorkHard ? this.owner.canWorkHard() : true;
    if (!lf || !a) mode = 'full';
    else if (hard && now - lf > 3 * 24 * 3600000) mode = 'full';
    else if (now - ln > 3600000) mode = 'new';
    if (!mode) return;
    if (!this.crawler) this.crawler = this.owner.createCrawler();
    this.crawling = true;
    this.queue = []; this.visited.clear(); this.perHost.clear(); this.pagesDone = 0; this.newThisRun = 0;
    this.reportedThisRun = new Set();
    this.fdRun = true; this.fdSeen = new Set(); this.fdInfo = null;
    const seed = SEEDS[0];
    const resume = mode === 'full' ? '&ra=' + Math.max(0, (sy.ra || 0) - 500) + '&rp=' + Math.max(0, (sy.rp || 0) - 100) : '';
    this.queue.push(seed + (seed.indexOf('?') >= 0 ? '&' : '?') + 'fdmode=' + mode + '&a=' + a + '&p=' + p + resume);
    this.next();
  }
  fdFinish() {
    const sy = this.fdSync(), now = Date.now();
    let removed = 0;
    const fi = this.fdInfo;
    if (fi) {
      if (fi.a > 0) sy.a = fi.a;
      if (fi.p > 0) sy.p = fi.p;
      const full = fi.mode === 'full';
      if (full && fi.ok && this.fdSeen.size > 1000) {
        for (const [k, it] of this.items) if (/freedrama\.ai$/.test(it.host) && !this.fdSeen.has(k)) { this.items.delete(k); removed++; }
      }
      // lista intreaga citita pana la capat (si daca a continuat de unde ramasese): de acum doar filmele noi
      if (full && fi.end) { sy.full = now; delete sy.ra; delete sy.rp; }
      if (!full || fi.end) sy.new = now;
    }
    try { fs.writeFileSync(this.fdFile, JSON.stringify(sy)); } catch (e) { }
    this.fdRun = false; this.fdSeen = new Set();
    this.scheduleSave();
    const n = this.newThisRun;
    const m = 'FreeDrama: ' + (n === 1 ? '1 film nou' : n + ' filme noi') + (removed > 0 ? ' · ' + removed + ' scoase (nu mai sunt pe site)' : '') + '.';
    if ((n > 0 || removed > 0) && this.owner.notifyDone) this.owner.notifyDone(m);
    return m;
  }

  // ---------------------------------------------------------------- date
  addSite(url, label, fromCrawl) {
    const h = hostOf(url);
    if (!h) return null;
    if (this.blockedSites && this.blockedSites.has(h)) return null; // sters de tine
    let s = this.sites.get(h);
    if (s) return s;
    s = { host: h, url, label: label || '', status: '', searchUrl: '', on: true, count: 0 };
    this.sites.set(h, s);
    this.owner.allowHost(h);
    if (this.taskMode === 'discover' && this.discoverPhase === 1) this.newSites.add(h);
    if (fromCrawl && this.crawling) this.enqueue(url);
    return s;
  }

  onReport(json, from, wantedUrl, openedAt) {
    const fromCrawler = from != null && from === this.crawler;
    const fromSearch = from != null && this.searchers.includes(from);
    let r;
    try { r = JSON.parse(json); } catch (e) { return; }
    const host = r.host || '', page = r.url || '';
    if (fromCrawler && this.reportedThisRun) this.reportedThisRun.add(host);
    let site = this.sites.get(host);
    if (!site) {
      if (!host.endsWith(FAMILY)) return;
      site = this.addSite('https://' + host + '/', '', false);
      if (!site) return;
    }
    const now = Date.now();
    const want = fromCrawler ? this.current : (fromSearch ? null : wantedUrl);
    if (fromCrawler) openedAt = this.crawlPageAt;
    if (want && now - openedAt < 60000) {
      const ws = this.sites.get(hostOf(want));
      if (ws && ws !== site && ws.status !== 'ok' && ws.status !== 'mutat:' + host) {
        ws.status = 'mutat:' + host; this.scheduleSave(); this.schedulePush();
      }
    }
    let changed = false;
    const its = Array.isArray(r.items) ? r.items : [];
    for (const o of its) {
      if (!o) continue;
      const n = o.key || '', img = o.img || '', title = String(o.title || '').trim();
      if (!n || !img || !title) continue;
      if (this.blockedKeys.has(host + '|' + n) || this.blockedTitles.has(blockTitle(title))) continue; // sters de tine: nu se mai preia
      const k = host + '|' + n;
      let it = this.items.get(k);
      const eps = +o.eps || 0, href = o.href || '', oc = o.oc || '';
      const tags = Array.isArray(o.tags) ? o.tags.slice(0, 15).join('|') : '';
      if (!it) {
        it = { k, host, n, img, title, eps, href, oc, page, t: now, h: '', hs: 0, bad: false, tags, chk: 0, chkAt: 0, chkWhy: '' };
        this.items.set(k, it);
        this.newThisRun++;
        if (fromSearch) { this.searchFound++; this.searcherFound.set(from, (this.searcherFound.get(from) || 0) + 1); }
        changed = true;
        this.queueHash(it);
      } else {
        if (eps > it.eps) { it.eps = eps; changed = true; }
        if (!it.href && href) { it.href = href; changed = true; }
        if (!it.oc && oc) it.oc = oc;
        if (it.title.length < 3 && title.length >= 3) { it.title = title; changed = true; }
        // etichetele noi se adauga la cele vechi (ex. "ai" gasit mai tarziu in sectiunea AI a site-ului)
        if (tags) {
          const all = new Set(String(it.tags || '').split('|').filter(Boolean));
          const before = all.size;
          tags.split('|').forEach((t) => t && all.add(t));
          if (all.size !== before && [...all].join('|').length < 400) { it.tags = [...all].join('|'); changed = true; }
        }
      }
    }
    for (const o of (Array.isArray(r.sites) ? r.sites : [])) {
      if (o && o.host && !this.sites.has(o.host)) { this.addSite(o.url, o.label, true); changed = true; }
    }
    if (fromCrawler && this.crawling) (r.pages || []).forEach((p) => this.enqueue(p));
    if (r.diag) {
      const d = Object.assign({}, r.diag, { url: page, title: r.title || '' });
      this.diag.set(host, d);
      if (d.cf) site.status = 'cf';
      else if ((d.domCards || 0) + (d.jsonItems || 0) > 0) site.status = 'ok';
      else if (r.done) site.status = [...this.items.values()].some((it) => it.host === host) ? 'ok' : 'gol'; // pagina fara postere != site gol
      else if (site.status === 'cf') site.status = '';
      if (this.verifyHost && !fromCrawler && !fromSearch && !d.cf
        && (host === this.verifyHost || hostOf(wantedUrl || '') === this.verifyHost)) {
        const vh = this.verifyHost;
        setTimeout(() => this.verifyNext(vh, true), 1500);
      }
    }
    if (its.length > 0 && site.status !== 'ok') { site.status = 'ok'; changed = true; }
    const job = fromSearch ? this.searcherJob.get(from) : null;
    if (job && Array.isArray(r.hits) && !this.deep && job.q === this.hitsQ) {
      const before = this.searchHits.size;
      r.hits.forEach((h) => this.searchHits.add(host + '|' + h));
      if (this.searchHits.size !== before) changed = true;
    }
    if (fromSearch && r.done && job) {
      if (host === job.site.host) {
        const su = r.searchUrl || '';
        if (su && su.indexOf('{q}') >= 0 && hostOf(su) === host && su !== site.searchUrl) { site.searchUrl = su; changed = true; }
      }
      clearTimeout(this.searcherTimeout.get(from));
      this.searcherTimeout.delete(from);
      const bad = !!r.fail;
      setTimeout(() => this.jobDone(from, bad), 200);
    }
    if (changed) { this.scheduleSave(); this.schedulePush(); }
    // FreeDrama New: cat timp robotul inca aduce filme din lista mare a site-ului, pagina primeste timp
    if (this.fdRun && fromCrawler && /freedrama\.ai$/.test(host)) {
      (r.items || []).forEach((o) => { if (o && o.key) this.fdSeen.add(host + '|' + o.key); });
      if (r.fd) {
        this.fdInfo = r.fd;
        // cat a citit din lista intreaga: daca se intrerupe, data viitoare continua de aici
        if (r.fd.mode === 'full' && !r.fd.end) {
          const sy = this.fdSync();
          if ((r.fd.ao || 0) > (sy.ra || 0) || (r.fd.po || 0) > (sy.rp || 0)) {
            sy.ra = Math.max(r.fd.ao || 0, sy.ra || 0); sy.rp = Math.max(r.fd.po || 0, sy.rp || 0);
            try { fs.writeFileSync(this.fdFile, JSON.stringify(sy)); } catch (e) { }
          }
        }
        if (Date.now() - (this.fdStatusAt || 0) > 3000) { this.fdStatusAt = Date.now(); this.pushStatus(); }
      }
    }
    if (fromCrawler && this.crawling && r.busy && !r.done) {
      // pagina mai primeste timp doar cat chiar avanseaza (FreeDrama: filme citite); blocata 3 minute: trecem mai departe
      const g = r.fd ? (r.fd.g || 0) : -1;
      if (g !== this.busyG) { this.busyG = g; this.busyAt = Date.now(); }
      if (g < 0 || Date.now() - (this.busyAt || 0) < 180000) { clearTimeout(this.timeout); this.timeout = setTimeout(() => this.next(), 120000); }
    }
    if (fromCrawler && this.crawling && r.done) {
      clearTimeout(this.timeout);
      this.timeout = setTimeout(() => this.next(), 400);
    }
  }

  // domeniile "de familie": cele de pornire + cele ale site-urilor care chiar au dat filme
  knownBases() {
    const b = new Set(SEEDS.map((s) => baseOf(hostOf(s))));
    for (const it of this.items.values()) b.add(baseOf(it.host));
    return b;
  }
  // mutarea pe alta adresa: doar spre un domeniu cunoscut (altfel e de obicei o reclama, ex. llmsitoken.com)
  acceptMove(toHost) { return !!toHost && this.knownBases().has(baseOf(toHost.toLowerCase())); }
  // scoate site-urile adaugate gresit dintr-o reclama: domeniu necunoscut, venite dintr-o "mutare", fara filme
  removeJunkSites() {
    const known = this.knownBases(), withItems = new Set([...this.items.values()].map((it) => it.host));
    const junk = [...this.sites.values()].filter((s) => this.sites.has(s.label) && !withItems.has(s.host)
      && s.status !== 'ok' && !known.has(baseOf(s.host))).map((s) => s.host);
    for (const h of junk) {
      this.sites.delete(h);
      for (const s of this.sites.values()) if (s.status === 'mutat:' + h) s.status = '';
    }
    if (junk.length) this.scheduleSave();
  }

  onMoved(fromUrl, toUrl) {
    const to = hostOf(toUrl);
    const from = this.sites.get(hostOf(fromUrl || ''));
    if (from && from.host !== to && from.status !== 'ok') from.status = 'mutat:' + to;
    if (!to || this.sites.has(to)) { this.scheduleSave(); this.schedulePush(); return; }
    const s = this.addSite(toUrl, from ? from.host : '', false);
    if (s) { s.url = toUrl; this.scheduleSave(); this.schedulePush(); }
  }

  // ---------------------------------------------------------------- robot
  enqueue(url) {
    if (!url || !/^http/.test(url)) return;
    url = url.split('#')[0];
    if (this.visited.has(url) || this.queue.includes(url)) return;
    const h = hostOf(url), s = this.sites.get(h);
    if (!s || !s.on) return;
    const c = this.perHost.get(h) || 0;
    if (c >= MAX_PAGES_PER_HOST) return;
    this.perHost.set(h, c + 1);
    this.queue.push(url);
  }
  startCrawl() {
    if (this.crawling) return;
    if (!this.crawler) this.crawler = this.owner.createCrawler();
    this.crawling = true;
    this.queue = []; this.visited.clear(); this.perHost.clear(); this.pagesDone = 0; this.newThisRun = 0;
    this.reportedThisRun = new Set();
    if (FAMILY === 'freedrama.ai') { this.fdRun = true; this.fdSeen = new Set(); this.fdInfo = null; } // „Caută filme” = toata lista
    for (const s of this.sites.values()) if (s.on && !s.api) this.enqueue(s.url);
    this.refreshSources(false); // sursele oficiale (YouTube / Dailymotion) se actualizeaza odata cu "Cauta filme"
    this.next();
  }
  stopCrawl() {
    if (!this.crawling) return;
    this.crawling = false;
    this.fdRun = false; this.fdSeen = new Set(); // oprit de tine: nu scoatem nimic
    clearTimeout(this.timeout);
    if (this.crawler) this.owner.loadWith(this.crawler, null, 'about:blank');
    this.pushStatus('Oprit. ' + this.newThisRun + ' filme noi.');
  }
  next() {
    clearTimeout(this.timeout);
    if (!this.crawling) return;
    const url = this.queue.shift();
    if (!url) {
      this.crawling = false;
      if (this.crawler) this.owner.loadWith(this.crawler, null, 'about:blank');
      // site-urile pornite de la care nu a venit nicio pagina: probabil cazute
      for (const s of this.sites.values()) if (s.on && !s.api && !s.status && !(this.reportedThisRun || new Set()).has(s.host)) s.status = 'nr';
      this.scheduleSave();
      this.pushStatus(this.fdRun ? this.fdFinish() : 'Gata: ' + this.pagesDone + ' pagini, ' + this.newThisRun + ' filme noi.');
      this.pushData();
      return;
    }
    this.visited.add(url);
    this.current = url; this.crawlPageAt = Date.now(); this.pagesDone++;
    this.owner.loadWith(this.crawler, 'window.__dfCrawl=1;', url);
    this.pushStatus(null);
    this.timeout = setTimeout(() => this.next(), 120000);
  }

  // ---------------------------------------------------------------- cautare pe site-uri
  // fara site-urile cazute ("nr") si cele blocate de verificarea Cloudflare ("cf"): doar consuma timp
  searchableSites() { return [...this.sites.values()].filter((s) => s.on && !s.api && !String(s.status).startsWith('mutat:') && s.status !== 'nr' && s.status !== 'cf'); }
  search(q) {
    q = String(q || '').trim();
    if (q.length < 2) return;
    if (this.searching && !this.deep && q.toLowerCase() === this.searchQ.toLowerCase()) return;
    this.cancelSearch();
    this.searchQ = q; this.hitsQ = q; this.searchHits.clear();
    this.searchableSites().forEach((s) => this.searchQueue.push({ site: s, q }));
    this.startSearch(false);
  }
  deepSearch(romanceOnly) {
    this.cancelSearch();
    this.searchQ = ''; this.deepEmpty.clear();
    const l = this.searchableSites();
    // ordinea: intai cuvintele de 18+, apoi temele "a inselat-o / vrea s-o recucereasca", apoi restul genurilor
    const words = [...new Set(ROMANCE_WORDS.concat(CHEAT_WORDS, romanceOnly ? [] : DEEP_WORDS))];
    words.forEach((w) => l.forEach((s) => this.searchQueue.push({ site: s, q: w })));
    this.startSearch(true);
  }
  startSearch(isDeep) {
    this.deep = isDeep; this.searchTok = Date.now().toString(36); this.searching = true;
    this.searchTotal = this.searchQueue.length; this.searchDone = 0; this.searchFound = 0; this.retryQueue = []; this.failedSites = new Set();
    const n = Math.min(this.owner.power ? this.owner.power() : 5, this.searchTotal); // site-uri cautate in paralel
    while (this.searchers.length < n) this.searchers.push(this.owner.createSearcher());
    this.searchers.slice().forEach((w) => this.nextSearch(w));
    this.pushStatus(null);
  }
  cancelSearch() {
    this.retryQueue = [];
    this.searching = false; this.deep = false; this.searchQueue = [];
    for (const t of this.searcherTimeout.values()) clearTimeout(t);
    this.searcherTimeout.clear(); this.searcherJob.clear(); this.searcherFound.clear();
    this.searchers.forEach((w) => this.owner.destroyHidden(w));
    this.searchers = [];
  }
  stopSearch() {
    if (!this.searching) return;
    const found = this.searchFound;
    this.cancelSearch();
    this.pushStatus('Căutare oprită: ' + found + ' filme noi.');
    this.pushData();
  }
  // failed = a expirat / site-ul a dat eroare: il mai incercam o data la final (nu renuntam la niciun site)
  jobDone(w, failed) {
    const j = this.searcherJob.get(w);
    if (j && failed) {
      if (!j.tries) { j.tries = 1; this.retryQueue.push(j); }
      else this.failedSites.add(j.site.host);
    }
    this.searchDone++;
    this.nextSearch(w);
    this.pushStatus(null);
  }
  nextSearch(w) {
    clearTimeout(this.searcherTimeout.get(w));
    this.searcherTimeout.delete(w);
    if (!this.searching) return;
    let j = this.searchQueue.shift();
    if (!j && this.retryQueue.length) {
      // a doua tura: site-urile lente sau cu eroare, inca o data (45 s de asteptare)
      this.searchQueue.push(...this.retryQueue);
      this.searchTotal += this.retryQueue.length;
      this.retryQueue = [];
      j = this.searchQueue.shift();
      for (const o of this.searchers.slice()) if (o !== w && !this.searcherJob.has(o)) setTimeout(() => { if (!this.searcherJob.has(o)) this.nextSearch(o); }, 0);
    }
    if (!j) {
      this.searcherJob.delete(w);
      if (this.searcherJob.size === 0 && !this.retryQueue.length) {
        const q = this.deep ? 'căutarea adâncă' : 'căutarea „' + this.searchQ + '”';
        const found = this.searchFound;
        const failed = [...this.failedSites];
        this.cancelSearch();
        const miss = failed.length ? ' ' + failed.length + (failed.length === 1 ? ' site n-a' : ' site-uri n-au') + ' răspuns nici a doua oară: ' + failed.join(', ') + '.' : '';
        this.pushStatus('Gata ' + q + ' pe toate site-urile: ' + found + ' filme noi.' + miss);
        if (failed.length) this.owner.toast('Gata ' + q + ': ' + found + ' filme noi.' + miss + ' Încearcă-le mai târziu.');
        if (this.owner.notifyDone) this.owner.notifyDone('Gata ' + q + ': ' + found + ' filme noi.' + miss);
        this.pushData();
      }
      return;
    }
    this.searcherJob.set(w, j);
    this.searcherFound.set(w, 0);
    const s = j.site;
    const url = s.searchUrl ? s.searchUrl.replace('{q}', encodeURIComponent(j.q).replace(/%20/g, '+')) : s.url;
    this.owner.loadWith(w, 'window.__dfSearch=' + JSON.stringify({ q: j.q, tok: this.searchTok + s.host + j.q }) + ';', url);
    this.searcherTimeout.set(w, setTimeout(() => this.jobDone(w, true), j.tries ? 45000 : 25000));
  }

  /** Pagina ascunsa a ramas la verificarea Cloudflare: marcam site-ul si trecem mai departe. */
  skipStuck(view, url) {
    const s = this.sites.get(hostOf(url));
    if (s && s.status !== 'ok') { s.status = 'cf'; this.scheduleSave(); this.schedulePush(); }
    if (view === this.crawler && this.crawling) this.next();
    else if (this.searchers.includes(view) && this.searcherJob.has(view)) {
      clearTimeout(this.searcherTimeout.get(view)); this.searcherTimeout.delete(view);
      this.jobDone(view, true);
    }
  }

  pushStatus(text) {
    const cur = this.searcherJob.size ? this.searcherJob.values().next().value : null;
    this.owner.toCatalog('hub:status:' + JSON.stringify({
      crawling: this.crawling, host: this.crawling ? hostOf(this.current) : '', done: this.pagesDone,
      left: this.queue.length, added: this.newThisRun, hashing: this.hashing, text: text || '',
      fdo: this.fdRun && this.fdInfo ? (this.fdInfo.ao || 0) + (this.fdInfo.po || 0) : undefined,
      fdt: this.fdRun && this.fdInfo ? (this.fdInfo.a || 0) + (this.fdInfo.p || 0) : undefined,
      searching: this.searching, deep: this.deep, sq: this.deep ? (cur ? cur.q : '') : this.searchQ,
      sdone: this.searchDone, stotal: this.searchTotal, sfound: this.searchFound,
      verifying: !!this.verifyHost || this.verifyQueue.length > 0, vhost: this.verifyHost,
      vdone: this.verifyDone, vtotal: this.verifyTotal,
      task: this.taskMode, tdone: this.taskDone, ttotal: this.taskTotal, tgood: this.nOk, tbad: this.nBad, tinc: this.nInc,
    }));
  }

  // ---------------------------------------------------------------- amprenta posterelor
  // posterele filmelor sterse de tine: aceeasi poza (pe orice site) nu se mai preia
  hashBlocked(hex) {
    if (!this.blockedHashes || !this.blockedHashes.size || !hex) return false;
    const pc = (x) => { x -= (x >>> 1) & 0x55555555; x = (x & 0x33333333) + ((x >>> 2) & 0x33333333); return Math.imul((x + (x >>> 4)) & 0x0f0f0f0f, 0x01010101) >>> 24; };
    const p = String(hex).padStart(16, '0'), a1 = parseInt(p.slice(0, 8), 16), a2 = parseInt(p.slice(8), 16);
    const bits = pc(a1) + pc(a2);
    if (bits < 6 || bits > 58) return false;
    for (const b of this.blockedHashes) {
      const q = String(b).padStart(16, '0');
      if (pc((a1 ^ parseInt(q.slice(0, 8), 16)) >>> 0) + pc((a2 ^ parseInt(q.slice(8), 16)) >>> 0) <= 5) return true;
    }
    return false;
  }
  queueHash(it) {
    if (FAMILY === 'freedrama.ai') return; // FreeDrama New nu grupeaza dublurile: fara descarcarea a zeci de mii de postere
    if (it.hs !== 0) return;
    it.hs = 3; this.hashing++;
    this.hashQueue.push(it);
    this.pumpHash();
  }
  pumpHash() {
    while (this.hashActive < 3 && this.hashQueue.length) {
      const it = this.hashQueue.shift();
      this.hashActive++;
      this.owner.fetchImage(it.img, 'https://' + it.host + '/')
        .then((buf) => this.owner.hashImage(buf))
        .then((hex) => { it.h = hex || ''; it.hs = hex ? 1 : 2; if (hex && this.hashBlocked(hex)) this.items.delete(it.k); })
        .catch(() => { it.hs = 2; })
        .then(() => { this.hashActive--; this.hashing--; this.scheduleSave(); this.schedulePush(); this.pumpHash(); });
    }
  }

  // ---------------------------------------------------------------- grupare
  buildGroups() {
    const list = [...this.items.values()];
    const n = list.length;
    const parent = new Int32Array(n);
    for (let i = 0; i < n; i++) parent[i] = i;
    const find = (x) => { while (parent[x] !== x) { parent[x] = parent[parent[x]]; x = parent[x]; } return x; };
    const union = (a, b) => { a = find(a); b = find(b); if (a !== b) parent[b] = a; };
    const byImg = new Map();
    const bands = Array.from({ length: 8 }, () => new Map());
    const keepDup = FAMILY === 'freedrama.ai'; // FreeDrama New: fiecare film de pe site ramane separat, si dublurile
    for (let i = 0; i < n && !keepDup; i++) {
      const it = list[i];
      const prev = byImg.get(it.n);
      byImg.set(it.n, i);
      if (prev !== undefined) union(prev, i);
      if (it.hs !== 1) continue;
      const b = bits(it.h);
      if (b < 6 || b > 58) continue;
      for (let k = 0; k < 8; k++) {
        const key = it.h.substr(k * 2, 2);
        let bucket = bands[k].get(key);
        if (!bucket) { bucket = []; bands[k].set(key, bucket); }
        for (let j = Math.max(0, bucket.length - 400); j < bucket.length; j++) {
          if (dist(list[bucket[j]].h, it.h) <= SAME_DIST) union(bucket[j], i);
        }
        bucket.push(i);
      }
    }
    const groups = new Map();
    for (let i = 0; i < n; i++) {
      const r = find(i);
      if (!groups.has(r)) groups.set(r, []);
      groups.get(r).push(list[i]);
    }
    for (const s of this.sites.values()) s.count = 0;
    const out = [];
    for (const g of groups.values()) {
      let best = null, first = Infinity;
      for (const it of g) {
        const s = this.sites.get(it.host);
        if (s) s.count++;
        if (s && !s.on) continue;
        first = Math.min(first, it.t);
        if (!best || rank(it) > rank(best) || (rank(it) === rank(best) && (it.eps > best.eps || (it.eps === best.eps && it.href && !best.href)))) best = it;
      }
      if (!best) continue;
      const ks = best.hs === 1 ? ['h' + best.h] : [];
      const al = [];
      for (const it of g) {
        ks.push(it.k);
        if (it === best) continue;
        const s = this.sites.get(it.host);
        if (s && !s.on) continue;
        al.push([it.k, it.host, it.eps, it.title]);
      }
      const o = { k: best.k, ti: best.title, im: best.img, ep: best.eps, ho: best.host, t: first, ks };
      const bs = this.sites.get(best.host);
      if (bs && bs.api) o.hl = bs.label;
      if (best.bad) o.bd = 1;
      if (best.chk) { o.ck = best.chk; if (best.chkWhy) o.cw = best.chkWhy; }
      if (!best.href && !best.oc) o.nl = 1; // doar poza: nu are link de deschis
      const tg = [];
      for (const it of g) for (const t of String(it.tags || '').split('|')) if (t && !tg.includes(t) && tg.length < 25) tg.push(t);
      if (tg.length) o.tg = tg.join('|');
      if (al.length) o.al = al;
      out.push(o);
    }
    return out;
  }
  sitesJson() {
    return [...this.sites.values()].map((s) => ({ host: s.host, url: s.url, label: s.label, on: s.on, n: s.count, st: s.status, api: s.api || '' }));
  }
  schedulePush() {
    clearTimeout(this.pushTimer);
    const base = this.searching ? (this.deep ? 10000 : 2500) : this.crawling ? 15000 : 3000;
    this.pushTimer = setTimeout(() => this.pushData(), Math.max(800, base - (Date.now() - this.lastPush)));
  }
  pushData() {
    clearTimeout(this.pushTimer);
    this.lastPush = Date.now();
    const o = { groups: this.buildGroups(), sites: this.sitesJson(), items: this.items.size, hq: this.hitsQ, hits: [...this.searchHits] };
    this.owner.toCatalog('hub:data:' + JSON.stringify(o));
    this.pushProgress();
    this.pushStatus(null);
  }

  // ---------------------------------------------------------------- comenzi din lista
  onCommand(cmd) {
    if (cmd === 'get') this.pushData();
    else if (cmd.startsWith('search:')) this.search(cmd.slice(7));
    else if (cmd === 'deep') this.deepSearch(false);
    else if (cmd === 'deepromance') this.deepSearch(true);
    else if (cmd === 'searchstop') this.stopSearch();
    else if (cmd === 'crawl') this.startCrawl();
    else if (cmd === 'stop') this.stopCrawl();
    else if (cmd === 'pg') this.pushProgress();
    else if (cmd.startsWith('resume:')) { if (this.searching) this.stopSearch(); this.resume(cmd.slice(7)); }
    else if (cmd.startsWith('pgdel:')) { this.prog.delete(cmd.slice(6)); this.scheduleSave(); this.pushProgress(); }
    else if (cmd.startsWith('idlecheck:')) {
      if (!this.busy() && this.owner.canWorkHard && this.owner.canWorkHard()) {
        try { const ks = JSON.parse(cmd.slice(10)); if (ks.length) { this.owner.toast('Calculatorul e la priză: verific în fundal filmele neverificate.'); this.startFilmCheck(ks); } } catch (e) { }
      }
    }
    else if (cmd.startsWith('open:')) { if (this.searching) this.stopSearch(); const it = this.items.get(cmd.slice(5)); if (it) this.openItem(it); }
    else if (cmd === 'sitesall:on' || cmd === 'sitesall:off') {
      const on = cmd.endsWith(':on');
      let n = 0;
      for (const s of this.sites.values()) if (!s.api && s.on !== on) { s.on = on; n++; }
      this.owner.toast(on ? 'Am pornit ' + n + ' site-uri.' : 'Am oprit ' + n + ' site-uri. Filmele lor rămân salvate.');
      this.scheduleSave(); this.pushData();
    }
    else if (cmd.startsWith('site:')) {
      const p = cmd.split(':');
      const act = p[1], s = this.sites.get(p.slice(2).join(':'));
      if (!s) return;
      if (act === 'on') s.on = true;
      else if (act === 'off') s.on = false;
      else if (act === 'open') { this.owner.openUrl(s.url, null); return; }
      else if (act === 'del') {
        (this.blockedSites = this.blockedSites || new Set()).add(s.host);
        this.sites.delete(s.host);
        const before = this.searchQueue.length;
        this.searchQueue = this.searchQueue.filter((j) => j.site.host !== s.host);
        this.retryQueue = (this.retryQueue || []).filter((j) => j.site.host !== s.host);
        this.searchTotal -= before - this.searchQueue.length;
        this.queue = this.queue.filter((u) => hostOf(u) !== s.host);
        for (const [k, it] of this.items) if (it.host === s.host) this.items.delete(k);
      }
      this.scheduleSave(); this.pushData();
    } else if (cmd.startsWith('addsite:')) {
      let url = cmd.slice(8).trim();
      if (!/^http/.test(url)) url = 'https://' + url;
      if (this.blockedSites) this.blockedSites.delete(hostOf(url));
      const s = this.addSite(url, '', false);
      if (s) { s.on = true; this.owner.toast('Site adăugat: ' + s.host); }
      this.scheduleSave(); this.pushData();
    } else if (cmd === 'diag') {
      this.owner.copyText(this.diagText());
      this.owner.toast('Diagnosticul e copiat. Lipește-l în chat.');
    } else if (cmd === 'verify') {
      this.startSiteCheck();
    } else if (cmd === 'verifycf') {
      const l = [...this.sites.values()].filter((s) => s.on && !s.api && s.status === 'cf').map((s) => s.host);
      if (!l.length) this.owner.toast('Niciun site nu cere verificare acum.');
      else if (!this.busy()) this.startVisibleVerify(l);
    } else if (cmd === 'discover') {
      this.startDiscover();
    } else if (cmd.startsWith('checkfilms:')) {
      try { this.startFilmCheck(JSON.parse(cmd.slice(11))); } catch (e) { }
    } else if (cmd.startsWith('recheckfilms:')) {
      try { this.startFilmCheck(JSON.parse(cmd.slice(13)), true); } catch (e) { }
    } else if (cmd.startsWith('setok:')) {
      try { JSON.parse(cmd.slice(6)).forEach((k) => { const it = this.items.get(k); if (it) { it.chk = 1; it.chkAt = Date.now(); it.chkWhy = 'repus de tine'; it.bad = false; } }); } catch (e) { }
      this.scheduleSave(); this.pushData();
    } else if (cmd.startsWith('block:') || cmd.startsWith('unblock:')) {
      // filmele sterse de tine (asiatice: dupa titlu + chei; dubluri: cheile copiilor) nu se mai preiau la cautari
      const add = cmd.startsWith('block:');
      try {
        const b = JSON.parse(cmd.slice(add ? 6 : 8));
        (b.k || []).forEach((k) => (add ? this.blockedKeys.add(k) : this.blockedKeys.delete(k)));
        (b.t || []).map(blockTitle).filter(Boolean).forEach((t) => (add ? this.blockedTitles.add(t) : this.blockedTitles.delete(t)));
        (b.h || []).forEach((h) => (add ? this.blockedHashes.add(h) : this.blockedHashes.delete(h)));
        if (add) for (const [k, it] of this.items) if (this.blockedKeys.has(k) || this.blockedTitles.has(blockTitle(it.title)) || (it.hs === 1 && this.hashBlocked(it.h))) this.items.delete(k);
      } catch (e) { }
      this.scheduleSave(); this.pushData();
    } else if (cmd.startsWith('backup:')) {
      this.backup(cmd.slice(7));
    } else if (cmd.startsWith('restore:')) {
      this.restore(cmd.slice(8));
    } else if (cmd.startsWith('ytkey:')) {
      this.ytKey = cmd.slice(6).trim(); this.scheduleSave();
      this.owner.toast(this.ytKey ? 'Cheia YouTube e salvată.' : 'Cheia YouTube a fost ștearsă.');
      this.pushSources();
    } else if (cmd.startsWith('src:find:')) {
      this.findSources(cmd.slice(9).trim());
    } else if (cmd.startsWith('src:add:')) {
      try { this.addSource(JSON.parse(cmd.slice(8))); } catch (e) { }
    } else if (cmd.startsWith('src:delall:')) {
      // sterge toate sursele de un fel (dm = Dailymotion, yt = YouTube), cu filmele lor
      const type = cmd.slice(11), del = [...this.sites.values()].filter((s) => s.api === type).map((s) => s.host);
      del.forEach((h) => this.removeSite(h));
      this.owner.toast(del.length ? 'Am șters ' + del.length + ' surse ' + (type === 'dm' ? 'Dailymotion' : 'YouTube') + ', cu filmele lor.' : 'Nu ai nicio sursă de acest fel.');
      this.scheduleSave(); this.pushData(); this.pushSources();
    } else if (cmd === 'src:refresh') {
      this.refreshSources(true);
    } else if (cmd === 'src:get') {
      this.pushSources();
    } else if (cmd === 'taskstop') {
      this.stopTasks(true);
    } else if (cmd === 'verifystop') {
      this.stopVerify(); this.owner.toast('Am oprit verificarea site-urilor.');
    } else if (cmd === 'clear' || cmd.startsWith('clear:')) {
      // filmele de la "De vazut" / "Vazute" (cheile trimise de lista) raman
      let keep = new Set();
      if (cmd.startsWith('clear:')) { try { keep = new Set(JSON.parse(cmd.slice(6))); } catch (e) { } }
      for (const k of [...this.items.keys()]) if (!keep.has(k)) this.items.delete(k);
      this.scheduleSave(); this.pushData();
    }
  }

  // ---------------------------------------------------------------- verifica toate site-urile
  // deschide vizibil, o singura data fiecare, site-urile care cer verificarea Cloudflare
  startVisibleVerify(hosts) {
    this.stopVerify();
    this.verifyQueue = hosts.slice();
    this.verifyTotal = this.verifyQueue.length; this.verifyDone = 0;
    if (!this.verifyTotal) return;
    this.owner.toast(this.verifyTotal + ' site-uri cer verificare. Le deschid pe rând: bifează căsuța când apare; trec singur la următorul.');
    this.verifyOpenNext();
  }

  // ---------------------------------------------------------------- verificari in pagini ascunse
  // "films": filmele (episodul 1 si ultimul pornesc, fara episoade blocate); "sites": site-urile (cele cazute
  // de doua ori se sterg); "discover": site-urile noi din meniurile celor care merg (raman doar cele cu filme)
  busy() {
    if (!this.taskMode && !this.verifyHost && !this.verifyQueue.length) return false;
    this.owner.toast('O verificare rulează deja. Atinge bara de stare ca s-o oprești.');
    return true;
  }
  startTasks(mode) {
    this.taskMode = mode; this.taskTotal = this.tasks.length; this.taskDone = 0; this.nOk = 0; this.nBad = 0; this.nInc = 0;
    const n = Math.min(this.taskMode === 'films' ? 4 : 2, this.tasks.length);
    while (this.workers.length < n) this.workers.push(this.owner.createChecker());
    for (const w of this.workers.slice()) this.nextTask(w);
    this.pushStatus(null);
  }
  nextTask(w) {
    clearTimeout(this.workerTimeout.get(w)); this.workerTimeout.delete(w); this.workerTask.delete(w);
    if (!this.taskMode) return;
    const t = this.tasks.shift();
    if (!t) { if (!this.workerTask.size) this.onTasksDrained(); return; }
    t.tok = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    this.workerTask.set(w, t);
    let js, url;
    if (t.kind === 'film') {
      js = 'window.__dfCheck=' + JSON.stringify({ tok: t.tok, mode: 'film', eps: t.it.eps }) + ';';
      if (t.it.href) url = t.it.href;
      else {
        js += 'window.__dfOpen=' + JSON.stringify({ tok: t.tok, key: t.it.n, title: t.it.title, oc: t.it.oc }) + ';';
        url = t.it.page || 'https://' + t.it.host + '/';
      }
    } else {
      js = 'window.__dfCheck=' + JSON.stringify({ tok: t.tok, mode: 'site' }) + ';';
      url = t.site.url;
    }
    this.owner.loadWith(w, js, url);
    this.workerTimeout.set(w, setTimeout(() => this.onTaskResult(w, t, null), t.kind === 'film' ? 55000 : 30000));
    this.pushStatus(null);
  }
  onCheck(from, json) {
    const t = this.workerTask.get(from);
    if (!t) return;
    let r;
    try { r = JSON.parse(json); } catch (e) { return; }
    if (r.tok !== t.tok) return;
    if (t.kind !== 'film' && r.cf && !t.cfSeen) { t.cfSeen = true; return; } // Cloudflare poate trece singur
    this.onTaskResult(from, t, r);
  }
  onTaskResult(w, t, r) {
    if (this.workerTask.get(w) !== t) return;
    this.taskDone++;
    const now = Date.now();
    if (t.kind === 'film') {
      const it = t.it, res = r ? (r.res || 'bad') : 'bad';
      it.chk = res === 'ok' ? 1 : res === 'inc' ? 3 : 2;
      it.chkWhy = r ? (r.why || '') : 'nu s-a încărcat în 70 s';
      it.chkAt = now;
      if (it.chk === 1) this.nOk++; else if (it.chk === 3) this.nInc++; else this.nBad++;
      if (it.chk !== 1) {
        for (const a of this.sameDrama(it)) {
          if (a.chk === 1 || (a.chk && now - a.chkAt < RECHECK_MS) || this.queued(a)) continue;
          this.tasks.unshift({ kind: 'film', it: a }); this.taskTotal++;
          break;
        }
      }
      this.scheduleSave(); this.schedulePush();
    } else {
      // pe Windows, pagina de verificare Cloudflare nu primeste scripturi: o recunoastem dupa raspunsul serverului
      // fara raspuns: daca site-ul ceruse deja verificare Cloudflare, il tratam tot asa (nu il scoatem din lista)
      const cf = r ? !!r.cf : (t.cfSeen || this.owner.isChallenge(w) || t.site.status === 'cf');
      const err = r ? !!r.err : !cf;
      this.onSiteResult(t, cf, err, r ? (r.cards || 0) : 0);
    }
    this.nextTask(w);
  }
  queued(it) {
    return this.tasks.some((t) => t.it === it) || [...this.workerTask.values()].some((t) => t.it === it);
  }
  onSiteResult(t, cf, err, cards) {
    const s = t.site;
    if (!this.sites.has(s.host) || t.kind === 'home') return;
    const isNew = this.taskMode === 'discover';
    if (cf) {
      s.status = 'cf';
      if (isNew) this.keptNew.push(s.host + ' (cere verificare)'); else this.cfSites.push(s.host);
    } else if (err) {
      const f = (this.siteFails.get(s.host) || 0) + 1;
      this.siteFails.set(s.host, f);
      if (f < 2) { this.tasks.push({ kind: 'site', site: s }); this.taskTotal++; }
      else { s.status = 'nr'; this.deadSites.push(s.host); this.nBad++; }
    } else if (isNew && !cards) {
      this.deadSites.push(s.host);
    } else {
      if (!s.on && s.status === 'nr' && !isNew) { s.on = true; this.revived.push(s.host); } // cazut mai demult, acum merge
      s.status = cards > 0 || [...this.items.values()].some((it) => it.host === s.host) ? 'ok' : 'gol';
      this.nOk++;
      if (isNew) this.keptNew.push(s.host);
    }
    this.scheduleSave(); this.schedulePush();
  }
  removeSite(host) {
    this.sites.delete(host);
    for (const [k, it] of this.items) if (it.host === host) this.items.delete(k);
  }
  onTasksDrained() {
    const mode = this.taskMode;
    if (mode === 'discover' && this.discoverPhase === 1) {
      this.discoverPhase = 2;
      // site-urile noi din meniuri + cele adaugate mai demult din meniuri, dar niciodata confirmate (fara filme)
      const seeds = new Set(SEEDS.map(hostOf)), withItems = new Set([...this.items.values()].map((it) => it.host));
      for (const s of this.sites.values())
        if (!s.api && !seeds.has(s.host) && !withItems.has(s.host) && (this.newSites.has(s.host) || !s.status || s.status === 'nr' || s.status === 'gol')) {
          this.newSites.add(s.host);
          this.tasks.push({ kind: 'site', site: s });
        }
      if (this.tasks.length) {
        this.taskTotal += this.tasks.length;
        const n = Math.min(this.taskMode === 'films' ? 4 : 2, this.tasks.length);
        while (this.workers.length < n) this.workers.push(this.owner.createChecker());
        for (const w of this.workers.slice()) if (!this.workerTask.has(w)) this.nextTask(w);
        return;
      }
    }
    this.stopTasks(false);
    if (mode === 'films') {
      this.owner.toast('Verificare gata: ' + this.nOk + ' merg, ' + this.nInc + ' incomplete, ' + this.nBad + ' nu merg.');
      if (this.owner.notifyDone) this.owner.notifyDone('Verificarea filmelor e gata: ' + this.nOk + ' merg.');
    } else if (mode === 'sites') {
      // site cazut: il oprim (filmele lui raman salvate, doar nu se vad); daca isi revine, il pornim la loc
      for (const h of this.deadSites) { const s = this.sites.get(h); if (s) { s.on = false; s.status = 'nr'; } }
      let msg = this.nOk + ' site-uri merg.';
      if (this.revived.length) msg += ' Și-au revenit (pornite la loc): ' + this.revived.join(', ') + '.';
      if (this.deadSites.length) msg += ' Căzute, oprite (filmele lor rămân salvate): ' + this.deadSites.join(', ') + '.';
      if (this.cfSites.length) msg += ' ' + this.cfSites.length + ' cer verificare manuală: sunt la finalul listei de site-uri.';
      this.owner.toast(msg);
      // site-urile care cer verificare manuala nu se deschid singure: le afisam la final, le deschizi tu
      if (this.cfSites.length) this.owner.toCatalog('hub:cflist:' + JSON.stringify(this.cfSites));
    } else if (mode === 'discover') {
      for (const h of this.deadSites) if (this.newSites.has(h)) this.removeSite(h);
      this.owner.toast(this.keptNew.length ? 'Site-uri noi adăugate: ' + this.keptNew.join(', ') + '.' : 'Niciun site nou cu filme.');
    }
    this.scheduleSave(); this.pushData();
  }
  stopTasks(byUser) {
    const was = this.taskMode;
    this.taskMode = ''; this.tasks = [];
    for (const t of this.workerTimeout.values()) clearTimeout(t);
    this.workerTimeout.clear(); this.workerTask.clear();
    for (const w of this.workers) this.owner.destroyHidden(w);
    this.workers = [];
    if (byUser && was) { this.owner.toast('Verificare oprită.'); this.scheduleSave(); this.pushData(); }
    this.pushStatus(null);
  }
  startSiteCheck() {
    if (this.busy()) return;
    this.tasks = []; this.siteFails.clear(); this.cfSites = []; this.deadSites = []; this.revived = [];
    for (const s of this.sites.values())
      if (!s.api && !String(s.status).startsWith('mutat:') && (s.on || s.status === 'nr')) this.tasks.push({ kind: 'site', site: s });
    if (!this.tasks.length) { this.owner.toast('Niciun site pornit.'); return; }
    this.owner.toast('Verific ' + this.tasks.length + ' site-uri în fundal. Cele căzute le scot din listă; cele cu verificare Cloudflare le deschid la final.');
    this.startTasks('sites');
  }
  startDiscover() {
    if (this.busy()) return;
    this.tasks = []; this.newSites.clear(); this.keptNew = []; this.deadSites = []; this.siteFails.clear();
    this.discoverPhase = 1;
    const withItems = new Set([...this.items.values()].map((it) => it.host));
    for (const s of this.sites.values())
      if (s.on && !s.api && !String(s.status).startsWith('mutat:') && (s.status === 'ok' || withItems.has(s.host))) this.tasks.push({ kind: 'home', site: s });
    if (!this.tasks.length) { this.owner.toast('Niciun site care merge, din care să citesc meniurile.'); return; }
    this.owner.toast('Caut site-uri noi în meniurile celor ' + this.tasks.length + ' site-uri care merg…');
    this.startTasks('discover');
  }
  startFilmCheck(keys, force) {
    if (this.busy()) return;
    this.tasks = [];
    const now = Date.now();
    for (const k of keys) {
      const it = this.items.get(k);
      if (!it || (!force && it.chk && now - it.chkAt < RECHECK_MS)) continue;
      const src = this.sites.get(it.host);
      if (src && src.api) continue; // sursa oficiala: merge (playerul YouTube / Dailymotion)
      this.tasks.push({ kind: 'film', it });
    }
    if (!this.tasks.length) { this.owner.toast('Filmele de aici sunt deja verificate.'); return; }
    this.startTasks('films');
  }
  verifyOpenNext() {
    clearTimeout(this.verifyTimer);
    let s = null;
    while (this.verifyQueue.length && !s) { s = this.sites.get(this.verifyQueue.shift()); if (!s) this.verifyDone++; }
    if (!s) {
      this.verifyHost = '';
      this.owner.toast('Gata: am trecut prin toate cele ' + this.verifyTotal + ' site-uri.');
      this.pushStatus(null); this.pushData();
      return;
    }
    this.verifyHost = s.host;
    this.owner.openUrl(s.url, null);
    this.verifyTimer = setTimeout(() => this.verifyNext(s.host, false), 45000);
    this.pushStatus(null);
  }
  verifyNext(h, ok) {
    if (!h || h !== this.verifyHost) return;
    clearTimeout(this.verifyTimer);
    this.verifyHost = ''; this.verifyDone++;
    if (!ok) this.owner.toast(h + ' nu a trecut verificarea în 45 de secunde. Trec la următorul.');
    this.owner.closeTop();
    setTimeout(() => this.verifyOpenNext(), 500);
  }
  stopVerify() {
    this.verifyQueue = []; clearTimeout(this.verifyTimer); this.verifyHost = ''; this.pushStatus(null);
  }
  // ---------------------------------------------------------------- surse oficiale (YouTube / Dailymotion)
  // Canalele oficiale ale studiourilor: fiecare playlist = un serial; plus filmele complete ("Full Movie").
  async getJson(url) {
    const r = await fetch(url, { headers: { Accept: 'application/json' } });
    const o = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error((o.error && (o.error.message || o.error)) || 'eroare ' + r.status);
    return o;
  }
  pushSources() {
    const list = [...this.sites.values()].filter((s) => s.api).map((s) => ({ host: s.host, label: s.label, n: s.count, on: s.on }));
    this.owner.toCatalog('hub:srcs:' + JSON.stringify({ hasKey: !!this.ytKey, list }));
  }
  async findSources(q) {
    if (q.length < 2) return;
    const key = this.ytKey, res = [];
    let err = '';
    this.owner.toast('Caut canalele „' + q + '”…');
    if (key) {
      try {
        const r = await this.getJson('https://www.googleapis.com/youtube/v3/search?part=snippet&type=channel&maxResults=8&q=' + encodeURIComponent(q) + '&key=' + encodeURIComponent(key));
        const ids = (r.items || []).map((x) => x.id && x.id.channelId).filter(Boolean);
        if (ids.length) {
          const ch = await this.getJson('https://www.googleapis.com/youtube/v3/channels?part=snippet,statistics&id=' + ids.join(',') + '&key=' + encodeURIComponent(key));
          for (const c of ch.items || []) {
            const sn = c.snippet || {}, st = c.statistics || {};
            res.push({ type: 'yt', id: c.id, title: sn.title || '', handle: sn.customUrl || '', subs: +st.subscriberCount || 0, videos: +st.videoCount || 0,
              thumb: (sn.thumbnails && sn.thumbnails.default && sn.thumbnails.default.url) || '' });
          }
        }
      } catch (e) { err = 'YouTube: ' + e.message; }
    }
    try {
      const r = await this.getJson('https://api.dailymotion.com/users?search=' + encodeURIComponent(q) + '&limit=8&fields=id,screenname,username,avatar_120_url,videos_total,followers_total,verified');
      for (const u of r.list || []) res.push({ type: 'dm', id: u.id, title: u.screenname || '', handle: u.username || '', subs: u.followers_total || 0, videos: u.videos_total || 0, verified: !!u.verified, thumb: u.avatar_120_url || '' });
    } catch (e) { err += (err ? ' · ' : '') + 'Dailymotion: ' + e.message; }
    this.owner.toCatalog('hub:srcfound:' + JSON.stringify({ q, list: res, err, hasKey: !!key }));
  }
  addSource(c) {
    if (!c.id || !['yt', 'dm'].includes(c.type)) return;
    const host = (c.type === 'yt' ? 'youtube-' : 'dailymotion-') + String(c.id).toLowerCase();
    const s = { host, api: c.type, sid: c.id, label: (c.type === 'yt' ? 'YouTube · ' : 'Dailymotion · ') + c.title,
      url: c.type === 'yt' ? 'https://m.youtube.com/channel/' + c.id : 'https://www.dailymotion.com/' + (c.handle || c.id),
      status: 'ok', on: true, searchUrl: '', count: 0 };
    this.sites.set(host, s);
    this.scheduleSave();
    this.owner.toast('Adăugat: ' + s.label + '. Import serialele…');
    this.importSource(s, true);
  }
  refreshSources(byUser) {
    const l = [...this.sites.values()].filter((s) => s.on && s.api);
    l.forEach((s) => this.importSource(s, false));
    if (byUser) this.owner.toast(l.length ? 'Actualizez ' + l.length + ' surse oficiale…' : 'Nu ai nicio sursă oficială adăugată.');
  }
  async importSource(s, announce) {
    const key = this.ytKey, found = [];
    if (s.api === 'yt' && !key) { if (announce) this.owner.toast('Pentru YouTube pune întâi cheia API (📺 Surse oficiale).'); return; }
    let err = '';
    const thumb = (sn) => { const t = (sn && sn.thumbnails) || {}; for (const q of ['high', 'medium', 'standard', 'default']) if (t[q]) return t[q].url; return ''; };
    try {
      if (s.api === 'yt') {
        let page = '';
        for (let p = 0; p < 10; p++) {
          const r = await this.getJson('https://www.googleapis.com/youtube/v3/playlists?part=snippet,contentDetails&maxResults=50&channelId=' + encodeURIComponent(s.sid) + '&key=' + encodeURIComponent(key) + (page ? '&pageToken=' + encodeURIComponent(page) : ''));
          for (const x of r.items || []) {
            const cnt = (x.contentDetails && x.contentDetails.itemCount) || 0;
            if (cnt < 2) continue;
            found.push({ n: 'pl-' + x.id, title: (x.snippet || {}).title || '', img: thumb(x.snippet), eps: cnt, href: 'https://m.youtube.com/playlist?list=' + x.id });
          }
          page = r.nextPageToken || '';
          if (!page) break;
        }
        const up = s.sid.startsWith('UC') ? 'UU' + s.sid.slice(2) : '';
        page = '';
        for (let p = 0; up && p < 6; p++) {
          const r = await this.getJson('https://www.googleapis.com/youtube/v3/playlistItems?part=snippet&maxResults=50&playlistId=' + up + '&key=' + encodeURIComponent(key) + (page ? '&pageToken=' + encodeURIComponent(page) : ''));
          for (const x of r.items || []) {
            const sn = x.snippet || {}, vid = sn.resourceId && sn.resourceId.videoId;
            if (!vid || !FULL_RX.test(sn.title || '')) continue;
            found.push({ n: 'v-' + vid, title: sn.title, img: thumb(sn), eps: 0, href: 'https://m.youtube.com/watch?v=' + vid });
          }
          page = r.nextPageToken || '';
          if (!page) break;
        }
      } else {
        for (let p = 1; p <= 5; p++) {
          const r = await this.getJson('https://api.dailymotion.com/user/' + encodeURIComponent(s.sid) + '/playlists?limit=100&page=' + p + '&fields=id,name,thumbnail_360_url,videos_total');
          for (const x of r.list || []) if ((x.videos_total || 0) >= 2) found.push({ n: 'pl-' + x.id, title: x.name, img: x.thumbnail_360_url || '', eps: x.videos_total, href: 'https://www.dailymotion.com/playlist/' + x.id });
          if (!r.has_more) break;
        }
        for (let p = 1; p <= 5; p++) {
          const r = await this.getJson('https://api.dailymotion.com/user/' + encodeURIComponent(s.sid) + '/videos?limit=100&page=' + p + '&fields=id,title,thumbnail_360_url,duration');
          for (const x of r.list || []) if ((x.duration || 0) >= 1800 || FULL_RX.test(x.title || '')) found.push({ n: 'v-' + x.id, title: x.title, img: x.thumbnail_360_url || '', eps: 0, href: 'https://www.dailymotion.com/video/' + x.id });
          if (!r.has_more) break;
        }
      }
    } catch (e) { err = e.message; }
    const now = Date.now();
    let added = 0;
    for (const f of found) {
      const k = s.host + '|' + f.n;
      let it = this.items.get(k);
      if (!it) { it = { k, host: s.host, n: f.n, img: '', title: '', eps: 0, href: '', oc: '', page: s.url, t: now, h: '', hs: 0, bad: false, tags: '' }; this.items.set(k, it); added++; }
      Object.assign(it, { title: f.title, img: f.img, eps: f.eps, href: f.href, chk: 1, chkAt: now, chkWhy: 'sursă oficială' });
    }
    s.status = err ? 'nr' : 'ok';
    this.scheduleSave(); this.pushData(); this.pushSources();
    if (announce || err) this.owner.toast(s.label + ': ' + (err ? 'nu am putut citi canalul (' + err + ').' : found.length + ' seriale / filme (' + added + ' noi).'));
  }

  openItem(it) {
    this.lastOpened = it.k; this.lastOpenAt = Date.now();
    const src = this.sites.get(it.host);
    if (src && src.api) {
      // sursa oficiala: playerul YouTube / Dailymotion in aplicatie (nu pagina site-ului)
      this.owner.openUrl(this.owner.appPage('play.html') + '?s=' + src.api + '&n=' + encodeURIComponent(it.n) + '&ti=' + encodeURIComponent(it.title), null);
      return;
    }
    if (it.href) { this.owner.openUrl(it.href, null); return; }
    const o = { tok: Date.now().toString(36), key: it.n, title: it.title, oc: it.oc };
    this.owner.openUrl(it.page || 'https://' + it.host + '/', 'window.__dfOpen=' + JSON.stringify(o) + ';');
  }
  sameDrama(it) {
    const l = [];
    for (const o of this.items.values()) {
      if (o === it || o.bad) continue;
      const s = this.sites.get(o.host);
      if (s && !s.on) continue;
      const same = o.n === it.n || (o.hs === 1 && it.hs === 1 && dist(o.h, it.h) <= SAME_DIST && bits(it.h) >= 6 && bits(it.h) <= 58);
      if (same) l.push(o);
    }
    return l.sort((a, b) => b.eps - a.eps);
  }
  onBroken(url) {
    let it = null;
    for (const o of this.items.values()) if (o.href && o.href === url) { it = o; break; }
    if (!it && Date.now() - this.lastOpenAt < 600000) {
      const l = this.items.get(this.lastOpened), h = hostOf(url);
      if (l && (h === l.host || h.endsWith('.' + l.host) || l.host.endsWith('.' + h))) it = l;
    }
    this.brokenHandled = this.brokenHandled || new Set();
    if (!it || this.brokenHandled.has(it.k + '|' + url)) return;
    this.brokenHandled.add(it.k + '|' + url);
    it.bad = true;
    this.scheduleSave(); this.schedulePush();
    const alts = this.sameDrama(it);
    this.owner.closeTop();
    if (alts.length) {
      this.owner.toast('Filmul nu e disponibil pe ' + it.host + '. Îl deschid de pe ' + alts[0].host + '.');
      this.openItem(alts[0]);
    } else {
      this.owner.toast('Filmul nu e disponibil pe ' + it.host + '. Îl caut pe celelalte site-uri…');
      this.owner.toCatalog('hub:setq:' + it.title);
      this.search(it.title);
    }
  }
  diagText() {
    const perSite = {};
    for (const s of this.sites.values()) perSite[s.host] = { on: s.on, n: s.count, st: s.status, url: s.url, diag: this.diag.get(s.host) };
    let noHash = 0, noLink = 0;
    for (const it of this.items.values()) { if (it.hs === 2) noHash++; if (!it.href) noLink++; }
    return JSON.stringify({ app: APP + ' desktop', items: this.items.size, sites: perSite, hashFailed: noHash, noLink }, null, 1);
  }

  // ---------------------------------------------------------------- salvare
  scheduleSave() { clearTimeout(this.saveTimer); this.saveTimer = setTimeout(() => this.saveNow(), 5000); }
  // ---- progres: Continua de unde ai ramas ----
  onProgress(url, ep, t, d) {
    const it = this.items.get(this.lastOpened);
    if (!it) return;
    const h = hostOf(url);
    if (h !== it.host && !h.endsWith('.' + it.host) && !it.host.endsWith('.' + h)) return;
    const p = this.prog.get(it.k) || { ep: 0, t: 0, d: 0, url: '', at: 0, eps: 0 };
    this.prog.delete(it.k);
    const epChanged = ep > 0 && ep !== p.ep;
    if (ep > 0) p.ep = ep;
    Object.assign(p, { t, d, url, at: Date.now(), eps: it.eps });
    this.prog.set(it.k, p);
    while (this.prog.size > 300) this.prog.delete(this.prog.keys().next().value);
    this.scheduleSave();
    if (epChanged || Date.now() - this.lastProgPush > 20000) this.pushProgress();
  }
  progJson() { const o = {}; for (const [k, p] of this.prog) o[k] = [p.ep, Math.round(p.t), Math.round(p.d), p.url, p.at, p.eps]; return o; }
  progFrom(o, onlyMissing) {
    for (const k of Object.keys(o || {})) {
      const a = o[k];
      if (!Array.isArray(a) || (onlyMissing && this.prog.has(k))) continue;
      this.prog.set(k, { ep: a[0] || 0, t: a[1] || 0, d: a[2] || 0, url: a[3] || '', at: a[4] || 0, eps: a[5] || 0 });
    }
  }
  pushProgress() { this.lastProgPush = Date.now(); this.owner.toCatalog('hub:pg:' + JSON.stringify(this.progJson())); }
  resume(k) {
    const it = this.items.get(k);
    if (!it) return;
    const p = this.prog.get(k);
    if (!p) { this.openItem(it); return; }
    const mins = Math.floor(p.t / 60) + ':' + String(Math.floor(p.t % 60)).padStart(2, '0');
    const done = p.d > 0 && p.t > p.d - 30;
    if (p.url && p.url !== it.href) {
      this.lastOpened = it.k; this.lastOpenAt = Date.now();
      this.owner.openUrl(p.url, done ? null : 'window.__dfResume={t:' + Math.max(0, Math.round(p.t) - 3) + '};');
      this.owner.toast(done ? 'Ai terminat episodul ' + (p.ep || '') + '. Treci la următorul.' : 'Continui' + (p.ep ? ' episodul ' + p.ep : '') + ' de la ' + mins + '.');
    } else {
      this.openItem(it);
      if (p.ep) this.owner.toast('Ai rămas la episodul ' + p.ep + (done ? ' (terminat)' : ', minutul ' + mins) + '. Alege-l din lista de episoade.');
    }
  }
  dataJson(withKey) {
    const o = {
      sites: [...this.sites.values()].map((s) => ({ host: s.host, url: s.url, label: s.label, on: s.on, st: s.status, su: s.searchUrl, api: s.api || '', sid: s.sid || '' })),
      bk: [...this.blockedKeys], bt: [...this.blockedTitles], bh: [...(this.blockedHashes || [])], bs: [...(this.blockedSites || [])],
      items: [...this.items.values()].map((it) => [it.k, it.host, it.n, it.img, it.title, it.eps, it.href, it.oc, it.page, it.t,
        it.hs === 1 ? it.h : (it.hs === 2 ? 'x' : ''), it.bad ? 1 : 0, it.tags || '', it.chk || 0, it.chkAt || 0, it.chkWhy || '']),
    };
    if (withKey) o.yt = this.ytKey || '';
    o.pg = this.progJson();
    o.ckv = 2;
    return o;
  }
  static siteFrom(x) {
    return { host: x.host, url: x.url || '', label: x.label || '', on: x.on !== false, status: x.st || '', searchUrl: x.su || '', count: 0, api: x.api || '', sid: x.sid || '' };
  }
  static itemFrom(a) {
    const h = a[10] || '';
    return { k: a[0], host: a[1], n: a[2], img: a[3], title: a[4], eps: (a[5] >= 1950 && a[5] <= 2100) ? 0 : (a[5] || 0), href: a[6] || '', oc: a[7] || '',
      page: a[8] || '', t: a[9] || 0, // eps: anul din titlu (1950-2100) citit gresit ca episoade -> 0
 h: h === 'x' ? '' : h, hs: h === 'x' ? 2 : (h ? 1 : 0), bad: a[11] === 1,
      tags: a[12] || '', chk: a[13] || 0, chkAt: a[14] || 0, chkWhy: a[15] || '' };
  }
  // ReelFren vechi -> lista noua: filmele + "De vazut" / "Vazute" (pastrate de site-ul reelfren.net)
  importOldReelFren(o) {
    const normImg = (u) => { try { const x = new URL(u); return (x.hostname + x.pathname.replace(/-\d{2,4}x\d{2,4}(?=\.\w+$)/, '')).toLowerCase(); } catch (e) { return String(u || '').toLowerCase(); } };
    const rfKey = (k) => { const parts = String(k || '').split('/'); const seg = parts[1] || '', tok = seg.split('-')[0]; return parts[0] + '/' + (/\d/.test(tok) ? tok : seg); };
    const host = hostOf(SEEDS[0]), byRf = {};
    let added = 0;
    ((o.cat && o.cat.items) || []).forEach((x) => {
      if (!x || !x.k || !x.n) return;
      const n = x.i ? normImg(x.i) : 'rf/' + x.k, key = host + '|' + n;
      byRf[rfKey(x.k)] = key;
      if (this.items.has(key) || this.blockedKeys.has(key) || this.blockedTitles.has(blockTitle(x.n))) return;
      let href = x.u || '';
      if (href && !/^https?:/.test(href)) href = 'https://' + host + (href[0] === '/' ? '' : '/') + href;
      const it = { k: key, host, n, img: x.i || '', title: x.n, eps: x.e || 0, href, oc: '', page: 'https://' + host + '/', t: x.f || Date.now(),
        h: '', hs: 0, bad: false, tags: x.p || '', chk: 0, chkAt: 0, chkWhy: '' };
      this.items.set(key, it);
      if (it.img) this.queueHash(it);
      added++;
    });
    const w = {}, s = {};
    Object.keys(o.watch || {}).forEach((k) => { if (byRf[k]) w[byRf[k]] = 1; });
    Object.keys(o.seen || {}).forEach((k) => { if (byRf[k]) s[byRf[k]] = 1; });
    const nw = Object.keys(w).length, ns = Object.keys(s).length;
    if (!added && !nw && !ns) return false;
    this.owner.toast('Am adus lista din ReelFren-ul de dinainte: ' + added + ' filme, ' + nw + ' la De văzut, ' + ns + ' văzute.');
    this.saveNow(); this.pushData();
    const ls = {};
    if (nw) ls['df.watch'] = JSON.stringify(w);
    if (ns) ls['df.seen'] = JSON.stringify(s);
    if (nw || ns) this.owner.toCatalog('hub:restored:' + JSON.stringify(ls));
    return true;
  }
  // backup in Descarcari (fara cheia YouTube); auto = fisierul zilnic, suprascris
  backup(arg) {
    let a;
    try { a = JSON.parse(arg); } catch (e) { return; }
    const auto = a.auto === 1;
    const d = new Date(), p = (n) => String(n).padStart(2, '0');
    const name = auto ? APP + '-backup-auto.json'
      : APP + '-backup-' + d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + '_' + p(d.getHours()) + p(d.getMinutes()) + '.json';
    const o = { app: APP, v: 1, at: Date.now(), ls: a.ls || {}, hub: this.dataJson(false) };
    if (a.share === 1 && this.owner.shareBackup) this.owner.shareBackup(name, JSON.stringify(o));
    else this.owner.saveBackup(name, JSON.stringify(o), auto);
  }
  // adauga ce lipseste; listele din pagina le trimite inapoi catalogului
  restore(text) {
    let o;
    try { o = JSON.parse(text); } catch (e) { o = null; }
    if (!o || (!o.hub && !o.ls)) { this.owner.toast('Fișierul ales nu e un backup ' + APP + '.'); return; }
    let nSites = 0, nItems = 0;
    const h = o.hub;
    if (h) {
      (h.bk || []).forEach((k) => this.blockedKeys.add(k));
      (h.bt || []).forEach((t) => this.blockedTitles.add(t));
      (h.bh || []).forEach((x) => this.blockedHashes.add(x));
      (h.sites || []).forEach((x) => { if (x && x.host && !this.sites.has(x.host) && !(this.blockedSites && this.blockedSites.has(x.host))) { this.sites.set(x.host, Hub.siteFrom(x)); nSites++; } });
      (h.items || []).forEach((a) => {
        if (!Array.isArray(a) || !a[0]) return;
        const it = Hub.itemFrom(a);
        if (this.items.has(it.k) || this.blockedKeys.has(it.k) || this.blockedTitles.has(blockTitle(it.title))) return;
        this.items.set(it.k, it); nItems++;
      });
    }
    if (h) this.progFrom(h.pg, true);
    this.owner.toCatalog('hub:restored:' + JSON.stringify(o.ls || {}));
    this.owner.toast('Backup pus înapoi: ' + nItems + ' filme și ' + nSites + ' site-uri adăugate, plus listele De văzut / Văzute.');
    this.saveNow();
    this.pushData(false);
  }
  saveNow() {
    clearTimeout(this.saveTimer);
    const o = this.dataJson(true);
    try {
      fs.writeFileSync(this.file + '.tmp', JSON.stringify(o));
      fs.renameSync(this.file + '.tmp', this.file);
    } catch (e) { /* nu e grav */ }
  }
  load() {
    let o;
    try { o = JSON.parse(fs.readFileSync(this.file, 'utf8')); } catch (e) { return; }
    (o.sites || []).forEach((x) => this.sites.set(x.host, Hub.siteFrom(x)));
    this.ytKey = o.yt || '';
    this.blockedKeys = new Set(o.bk || []); this.blockedTitles = new Set(o.bt || []); this.blockedHashes = new Set(o.bh || []); this.blockedSites = new Set(o.bs || []);
    (o.items || []).forEach((a) => { const it = Hub.itemFrom(a); this.items.set(it.k, it); });
    this.progFrom(o.pg, false);
    // verificarea "incomplet" de pana la 9.18 gresea: le reverificam
    if (!(o.ckv >= 2)) for (const it of this.items.values()) if (it.chk === 3) { it.chk = 0; it.chkAt = 0; it.chkWhy = ''; }
  }
}

// ReelFren: aceeasi lista ca DramaFren, cu un singur site (reelfren.net)
Hub.configure = function (o) {
  if (o.app) APP = o.app;
  if (o.seeds && o.seeds.length) { SEEDS = o.seeds; MAX_PAGES_PER_HOST = 2000; }
  if (o.family) FAMILY = o.family;
};
Hub.seeds = () => SEEDS;

module.exports = { Hub, hostOf };
