"use strict";
const $ = id => document.getElementById(id);
const ORA = 36e5, ZI = 24 * ORA;
const citeste = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const scrie = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { } };

let filme = {};                              // id -> {t titlu, c canal, h id canal, d secunde, p publicat, v vizionari, a adaugat, k verificat, o limba audio}
let semne = citeste("semne", {});            // id -> {f favorit, v vazut, x ascuns}
let ultima = citeste("ultima", 0);
let filtre = Object.assign({ gen: "", sortare: "nou", limba: "", durata: "", aparut: "", lista: "", asia: "" }, citeste("filtre", {}));
let cheie = citeste("cheie", "");
let ocupat = true;                           // până se încarcă catalogul
let asia = Object.assign({ f: {}, h: {}, m: {} }, citeste("asia", {}));   // alese de tine: f film, h canal -> 1 asiatic, 0 nu; m canale amestecate
let gasite = null;                           // rezultatul ultimei căutări pe YouTube: {q, ids}

/* ---------- catalogul se păstrează în IndexedDB, fără plafon de mărime ---------- */
const gata = c => new Promise((da, nu) => { c.onsuccess = () => da(c.result); c.onerror = () => nu(c.error); });
let baza;
async function incarca() {
  const c = indexedDB.open("drame", 1);
  c.onupgradeneeded = () => c.result.createObjectStore("date");
  baza = await gata(c);
  filme = await gata(baza.transaction("date").objectStore("date").get("filme")) || citeste("filme", {});
  if (localStorage.getItem("filme")) { await salveaza(); localStorage.removeItem("filme"); }   // mutare din versiunile vechi
  navigator.storage?.persist?.();
}
function salveaza() {
  return new Promise((da, nu) => {
    const t = baza.transaction("date", "readwrite");
    t.objectStore("date").put(filme, "filme");
    t.oncomplete = da; t.onerror = t.onabort = () => nu(t.error);
  });
}

/* ---------- API-ul oficial YouTube ---------- */
// Limita gratuită: circa 100 de căutări pe zi. Citirea canalelor și a detaliilor costă de 100 de ori mai puțin,
// așa că filmele noi vin mai ales de pe canalele de drame deja descoperite.
class EroareApi extends Error { constructor(motiv) { super(motiv); this.motiv = motiv; } }
async function api(ce, parametri) {
  let r;
  try {
    r = await fetch(`https://www.googleapis.com/youtube/v3/${ce}?${new URLSearchParams(parametri)}`, { headers: { "X-Goog-Api-Key": cheie } });
  } catch { throw new EroareApi("internet"); }
  if (r.ok) return r.json();
  const corp = await r.text();
  if (r.status === 429 || /quotaExceeded|dailyLimit|rateLimit/i.test(corp)) throw new EroareApi("limita");
  if (ce === "playlistItems" && (/playlist/i.test(corp) && r.status !== 401 && !/API_KEY/.test(corp))) throw new EroareApi("lipsa");   // canal fără listă publică
  if (/API_KEY|accessNotConfigured|SERVICE_DISABLED|keyInvalid/i.test(corp) || r.status === 401 || r.status === 403) throw new EroareApi("cheie");
  throw new EroareApi(r.status === 404 ? "lipsa" : "youtube");
}
const MESAJE = {
  internet: "Nu am ajuns la YouTube. Verifică internetul și apasă din nou „Adu filme noi”.",
  limita: "Căutările gratuite de azi s-au terminat. Se reiau singure după ora 10 dimineața; filmele din catalog merg în continuare.",
  cheie: "YouTube nu acceptă cheia. Verifică în „Cheie YouTube” că e copiată întreagă și că „YouTube Data API v3” este activat.",
  salvare: "Filmele noi nu au putut fi salvate. Verifică spațiul liber de pe dispozitiv.",
  youtube: "YouTube a răspuns cu o eroare. Încearcă din nou peste câteva minute."
};
const inDe = iso => { const m = /^P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/.exec(iso || "") || []; return (+m[1] || 0) * 86400 + (+m[2] || 0) * 3600 + (+m[3] || 0) * 60 + (+m[4] || 0); };
async function paralel(lista, lucru) {        // cel mult 4 cereri deodată; prima eroare oprește restul
  const rest = [...lista];
  let eroare = null;
  await Promise.all([1, 2, 3, 4].map(async () => { while (rest.length) try { await lucru(rest.shift()); } catch (e) { rest.length = 0; eroare ||= e; } }));
  if (eroare) throw eroare;
}

const faraEtichete = t => (t || "").replace(/#\S+|https?:\S+/g, " ").replace(ASIA_SUBTITRARE, " ");
const dinTitlu = (t, c) => { const x = faraEtichete(t); return ASIA_SCRIS.test(x + c) || ASIA_CUVINTE.test(x + " . " + c) || ASIA_NUME.test(x) ? "titlu sau canal" : ""; };
function dovadaAsiatica(s) {                   // de ce pare asiatic, din ce nu se vede în titlu; "" dacă nu pare
  if (LIMBI_ASIATICE.test(s.defaultAudioLanguage || "")) return "limba vorbită";
  const descriere = (s.description || "").slice(0, 1500), text = faraEtichete(descriere);
  const etichete = [...(s.tags || []), ...((s.title || "") + " " + descriere).match(/#\S+/g) || []].join(" ").replace(/(chinese|korean|japanese|thai|asian)(?=drama|short|movie|series)/gi, "$1 ");
  const dovezi = [ASIA_CUVINTE.test(text) && "descriere", ASIA_NUME.test(text) && "nume din descriere", (ASIA_CUVINTE.test(etichete.replace(/#/g, " ")) || ASIA_SCRIS.test(etichete)) && "etichete"].filter(Boolean);
  return dovezi.length > 1 ? dovezi.join(" + ") : "";
}
function adauga(v, acum, ales) {              // ales = pus de tine prin link, deci intră oricum s-ar numi
  const s = v.snippet || {}, d = inDe(v.contentDetails?.duration), p = Date.parse(s.publishedAt);
  const t = (s.title || "").trim(), c = (s.channelTitle || "").trim(), vechi = filme[v.id];
  const bun = /^[\w-]{11}$/.test(v.id) && p && d >= DURATA_MINIMA_MIN * 60 && (s.liveBroadcastContent || "none") === "none"
    && !v.contentDetails.regionRestriction?.blocked?.includes("RO");
  const descriere = (s.description || "").slice(0, 400).replace(/#\S+|https?:\S+/g, " ");
  const potrivit = ales || canaleAlese[s.channelId] || acum - p < VECHIME_MAXIMA_ANI * 365 * ZI && !EXCLUSE.test(t + " " + c)
    && (CANAL_DE_DRAME.test(c) || genuri({ t })[0] !== GEN_IMPLICIT || PARE_DRAMA.test(t + " " + (s.tags || []).join(" ")));
  if (!bun || !potrivit) return false;
  filme[v.id] = { t, c, h: s.channelId, d, p, v: +v.statistics?.viewCount || 0, a: vechi?.a || acum, k: acum };
  if (genuri({ t })[0] === GEN_IMPLICIT) {     // titlul nu spune genul; îl caută în descriere
    const x = GENURI.filter(g => g[1].test(descriere)).map(g => g[0]).slice(0, 3);
    if (x.length) filme[v.id].x = x;
  }
  const y = dovadaAsiatica(s);
  if (y) filme[v.id].y = y;
  if (/^ro/i.test(s.defaultAudioLanguage || "")) filme[v.id].o = "ro";
  return !vechi;
}

/* ---------- aducerea filmelor noi ---------- */
let cautate = citeste("cautate", null) || (ultima ? Object.fromEntries(CAUTARI.map(q => [q, ultima])) : {});   // căutare -> când s-a făcut
let canaleVazute = citeste("canaleVazute", {});   // canal -> când a fost verificat ultima dată
let canaleAlese = citeste("canaleAlese", {});     // canale adăugate de tine printr-un link
let pauzaCautari = citeste("pauzaCautari", 0);    // până când sunt epuizate căutările
function resetareLimita() {                       // limita se reface la miezul nopții în California
  const [h, m] = new Date().toLocaleTimeString("en-GB", { timeZone: "America/Los_Angeles", hour: "2-digit", minute: "2-digit" }).split(":").map(Number);
  return Date.now() + ((24 - h % 24) * 60 - m + 5) * 6e4;
}
// Canalele din care merită luat tot, cele neverificate de cel mai mult timp primele.
function canaleDeVerificat() {
  const nr = {}, nume = {};
  for (const f of Object.values(filme)) if (f.h) { nr[f.h] = (nr[f.h] || 0) + 1; nume[f.h] = f.c; }
  const vazut = h => canaleVazute[h] > 1 ? canaleVazute[h] : 0;
  return [...new Set([...Object.keys(canaleAlese), ...Object.keys(nr).filter(h => nr[h] >= 2 || CANAL_DE_DRAME.test(nume[h]))])]
    .map(h => ({ h, vazut: vazut(h), prioritate: (Date.now() - vazut(h)) * (canaleAlese[h] ? 50 : nr[h] >= 5 ? 3 : 1) }))
    .sort((a, b) => b.prioritate - a.prioritate);
}
async function filmeleCanalului(h, deLa) {     // toate filmele lungi publicate după data deLa
  const ids = [];
  let lista = "UULF" + h.slice(2), pagina = "";
  for (let i = 0; i < 2; i++) {
    let r;
    const cere = () => api("playlistItems", { part: "contentDetails", maxResults: 50, playlistId: lista, ...(pagina && { pageToken: pagina }) });
    try { r = await cere(); }
    catch (e) {
      if (e.motiv !== "lipsa" || pagina) throw e;
      lista = "UU" + h.slice(2);              // lista generală, dacă nu există cea doar cu filme lungi
      try { r = await cere(); } catch (e2) { if (e2.motiv === "lipsa") return ids; throw e2; }
    }
    const noi = (r.items || []).filter(x => Date.parse(x.contentDetails.videoPublishedAt) > deLa);
    ids.push(...noi.map(x => x.contentDetails.videoId));
    pagina = r.nextPageToken;
    if (!pagina || noi.length < 50) break;
  }
  return ids;
}

// Filmele neverificate de o zi: cele șterse, făcute private sau blocate în România ies din catalog, celorlalte li se împrospătează datele.
// 50 de filme costă o singură unitate din cele 10.000 pe zi.
let reguliNoi = citeste("versiuneAsiatice", 0) !== VERSIUNE_ASIATICE;   // regulile s-au schimbat, deci reia tot catalogul o dată
async function verifica(acum, progres) {
  const ids = Object.keys(filme).filter(id => reguliNoi || acum - filme[id].k > ORE_INTRE_VERIFICARI * ORA), grupe = [], lipsa = [];
  for (let i = 0; i < ids.length; i += 50) grupe.push(ids.slice(i, i + 50));
  let gasiteAcum = 0, scoase = 0;
  const scoate = id => { delete filme[id]; scoase++; };
  try {
    await paralel(grupe, async g => {
      const primite = new Map(((await api("videos", { part: "snippet,contentDetails,statistics", id: g.join(","), maxResults: 50 })).items || []).map(v => [v.id, v]));
      gasiteAcum += primite.size;
      for (const id of g) {
        const v = primite.get(id);
        if (!v) lipsa.push(id);
        else if (v.contentDetails?.regionRestriction?.blocked?.includes("RO")) scoate(id);
        else { adauga(v, acum, false); filme[id].k = acum; }
      }
      progres();
    });
  } finally {
    if (gasiteAcum) lipsa.forEach(scoate);      // dacă YouTube nu a dat niciun film, e o problemă la ei, nu șterge tot
    if (ids.length) await salveaza();
  }
  if (reguliNoi) { reguliNoi = false; scrie("versiuneAsiatice", VERSIUNE_ASIATICE); }
  return scoase;
}

async function aduce({ cautari, canale, link, oprite }) {
  if (ocupat) return;
  if (!cheie) return arataCheie();
  ocupat = true;
  $("adu").disabled = true;
  const inceput = Date.now(), dinCautari = new Set(), facute = [];
  let limitat = !!oprite, linkVideo = null, scoase = 0;
  let noi = 0, pas = 0, total = cautari.length + 1, eroare = null;
  const progres = () => {
    $("progres").firstElementChild.style.width = Math.min(100, ++pas / total * 100) + "%";
    stare(`Caut filme pe YouTube… ${cate(noi, "film nou", "filme noi")}`);
  };
  const detalii = async (ids, ales) => {
    const grupe = [];
    for (let i = 0; i < ids.length; i += 50) grupe.push(ids.slice(i, i + 50));
    total += grupe.length;
    await paralel(grupe, async g => {
      const r = await api("videos", { part: "snippet,contentDetails,statistics", id: g.join(","), maxResults: 50 });
      const primite = new Set();
      for (const v of r.items || []) { primite.add(v.id); const era = !!filme[v.id]; if (adauga(v, inceput, ales) && !era) noi++; if (ales) linkVideo = v; }
      if (primite.size) for (const id of g) if (filme[id] && !primite.has(id)) delete filme[id];   // șters de pe YouTube
      progres();
    });
  };
  progres();
  const iaCanale = async lista => {
    total += lista.length;
    for (let i = 0; i < lista.length; i += 40) {   // salvează pe parcurs, ca o întrerupere să nu piardă nimic
      const grup = lista.slice(i, i + 40), ids = new Set();
      await paralel(grup, async ({ h, vazut }) => {
        for (const id of await filmeleCanalului(h, vazut ? vazut - 2 * ZI : 0)) if (!filme[id]) ids.add(id);
        progres();
      });
      await detalii([...ids], false);
      for (const { h } of grup) canaleVazute[h] = inceput;
      await salveaza();
      scrie("canaleVazute", canaleVazute);
    }
  };
  try {
    if (link) {
      await detalii([link], true);
      const h = linkVideo?.snippet.channelId;
      if (h && filme[link]) {
        canaleAlese[h] = 1;
        scrie("canaleAlese", canaleAlese);
        await iaCanale([{ h, vazut: 0 }]);
        for (const [id, f] of Object.entries(filme)) if (f.h === h) dinCautari.add(id);
      }
    }
    try {
      await paralel(cautari, async q => {
        const cerere = { part: "id", type: "video", videoDuration: "long", maxResults: 50, regionCode: "RO", q, order: "relevance" };
        if (!canale) cerere.q += " short drama";
        if (canale && cautate[q]) cerere.publishedAfter = new Date(cautate[q] - 2 * ZI).toISOString();
        for (const x of (await api("search", cerere)).items || []) dinCautari.add(x.id.videoId);
        facute.push(q);
        progres();
      });
    } catch (e) {
      if (e.motiv !== "limita") throw e;
      limitat = true;                             // canalele nu au nevoie de căutări, deci continuă cu ele
      scrie("pauzaCautari", pauzaCautari = resetareLimita());
    }
    await detalii([...dinCautari].filter(id => !filme[id]), false);
    if (canale) {                                 // o căutare reușită nu se mai repetă, chiar dacă restul se întrerupe
      for (const q of facute) cautate[q] = inceput;
      scrie("cautate", cautate);
    }
    deseneaza();
    if (canale) {
      total += Math.ceil(Object.keys(filme).length / 50);
      scoase = await verifica(inceput, progres);
      if (scoase) deseneaza();
      await iaCanale(canaleDeVerificat().slice(0, CANALE_PE_RUNDA));
    }
  } catch (e) { eroare = e.motiv || "youtube"; console.error(e); }
  try { await salveaza(); } catch (e) { eroare = "salvare"; console.error(e); }
  if (limitat && !Object.keys(filme).length || limitat && !canale) eroare = "limita";
  if (canale && !eroare) scrie("ultima", ultima = inceput);
  ultimaIncercare = Date.now();
  ultimaEroare = eroare;
  if (!canale && !eroare && (!link || filme[link])) { gasite = { q: link ? filme[link].c : cautari[0], ids: dinCautari }; $("text").value = ""; }
  ocupat = false;
  $("adu").disabled = false;
  $("progres").firstElementChild.style.width = "0";
  deseneaza();
  if (eroare) stare(MESAJE[eroare] || MESAJE.youtube, true);
  else if (link && !filme[link]) stare(!linkVideo ? "Nu am găsit niciun film la acest link." : `Filmul nu a fost adăugat: ține ${durata(inDe(linkVideo.contentDetails?.duration))}, iar aplicația păstrează doar filmele de peste ${DURATA_MINIMA_MIN} de minute.`, true);
  else if (link) stare(`Am adăugat ${cate(noi, "film nou", "filme noi")} de pe canalul ${filme[link].c}. De acum îl urmăresc mereu.`);
  else if (!canale) stare(`Am adăugat ${cate(noi, "film nou", "filme noi")} în catalog. Cele găsite sunt primele, restul catalogului e mai jos.`);
  else stare(rezumat() + (noi ? ` Am adăugat ${cate(noi, "film nou", "filme noi")}.` : " Nu a apărut nimic nou.")
    + (scoase ? ` Am scos ${cate(scoase, "film care nu mai există", "filme care nu mai există")} pe YouTube.` : "")
    + (limitat ? " Căutările gratuite de azi s-au terminat și se reiau după ora 10 dimineața; până atunci iau filme doar de pe canalele cunoscute." : "")
    + (canale && ramase() ? ` Mai am de verificat ${cate(ramase(), "canal", "canale")}, continui singur.` : ""));
  if (eroare === "cheie") arataCheie();
}
let ultimaIncercare = 0, ultimaEroare = null;
const ramase = () => canaleDeVerificat().filter(c => !c.vazut).length;
// Căutările sunt puține pe zi: prima dată se fac toate, apoi cel mult 4 la 24 de ore.
// În rest, filmele noi vin de pe canalele urmărite, care aproape nu consumă din limită.
function actualizeaza() {
  let alese = [];
  if (Date.now() > pauzaCautari) {
    alese = CAUTARI.filter(q => !cautate[q]);
    if (!alese.length && Date.now() - Math.max(...CAUTARI.map(q => cautate[q])) > 22 * ORA)
      alese = [...CAUTARI].sort((a, b) => cautate[a] - cautate[b]).slice(0, 4);
  }
  return aduce({ cautari: alese, canale: true, oprite: Date.now() <= pauzaCautari });
}
function automat() {
  if (!cheie || ocupat || document.hidden) return;
  const pauza = Date.now() - ultimaIncercare;
  if (ultimaEroare ? pauza > ORA : pauza > 60e3 && (Date.now() - ultima > ORE_INTRE_ACTUALIZARI * ORA || reguliNoi || ramase())) actualizeaza();
}
function arataCheie() { $("cheie").value = cheie; $("dialogCheie").open || $("dialogCheie").showModal(); }

/* ---------- clasificare ---------- */
const memoGen = {};
const genuri = f => f.x || (memoGen[f.t] ||= (g => g.length ? g : [GEN_IMPLICIT])(GENURI.filter(g => g[1].test(f.t)).map(g => g[0])));
const numara = (t, re) => (t.match(re) || []).length;
function limba(f) {
  if (f.o) return f.o;
  if (f.l) return f.l;
  const t = " " + f.t.toLowerCase().replace(/[^\p{L}\p{M}']+/gu, " ") + " " + f.c.toLowerCase() + " ";
  const ro = numara(t, /[șțşţ]/g) * 2 + numara(t, /[a-z]ă[a-z ]/g) + numara(t, / (complet|dublat|subtitrat|și|să|că|este|lui|dar|iubire|dragoste|miliardar(ul|ă)?|fata|soția|română|romana|drame|cu|ro dub|canalul)(?= )/g) * 2;
  const en = numara(t, / (the|a|an|she|he|her|his|him|and|of|to|for|with|was|is|i|my|who|full|in|on|by|movie|eng|english|sub|dub|love)(?= )/g);
  const alt = numara(t, / (el|la|los|las|una?|que|por|su|ella|ang|ng|sa|na|mga|ni|der|die|das|und|ist|sie|le|les|des|une|est|elle|não|uma|ele|ela|yang|dan|di|ke|ki|ko|hai|ka|se|bir|ve|film complet)(?= )/g) * 1.5
    + numara(t, /[\u0400-\u04ff\u0600-\u06ff\u0900-\u097f\u0e00-\u0e7f\u3040-\u30ff\uac00-\ud7af\u4e00-\u9fff]/g) * .5 + numara(t, /[ñãõßığấếộạảđơư]/g) * 2;
  Object.defineProperty(f, "l", { value: ro >= 2 && ro > en && ro >= alt ? "ro" : alt > en ? "alta" : "en", configurable: true });
  return f.l;
}

/* ---------- dubluri: același titlu apare o singură dată, în varianta cea mai lungă ---------- */
const memoTitlu = {};
const titluSimplu = t => memoTitlu[t] ||= t.toLowerCase().normalize("NFKD").replace(/\p{M}/gu, "").replace(/#\S+/g, " ")
  .replace(/[\[【(（][^\]】)）]*\b(eng|sub|dub|full|dublat|subtitrat|complet|hd|new|4k)\b[^\]】)）]*[\]】)）]/g, " ")
  .replace(/\b(eng(lish)? (sub|dub)(bed|s)?|full (movie|drama|episodes?)|full hd)\b/g, " ").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
function faraDubluri() {
  const grupuri = new Map();
  for (const [id, f] of Object.entries(filme)) {
    f.id || Object.defineProperty(f, "id", { value: id });
    const t = titluSimplu(f.t), cheia = t.length >= 12 && t.includes(" ") ? t : id;   // titlurile prea scurte nu spun că e același film
    const g = grupuri.get(cheia);
    if (g) g.push(f); else grupuri.set(cheia, [f]);
  }
  return [...grupuri.values()].map(g => {
    const f = g.length > 1 ? g.reduce((a, b) => b.d > a.d || b.d === a.d && b.v > a.v ? b : a) : g[0];
    Object.defineProperty(f, "grup", { value: g.map(x => x.id), configurable: true });
    return f;
  });
}
const areSemn = (f, cheie) => f.grup.some(id => semne[id]?.[cheie]);

/* ---------- filme asiatice ---------- */
const memoAsia = {};
// Filmele aceluiași canal au de obicei același fel de actori, așa că alegerile tale pe filme se aplică și restului canalului.
let invatat = null;                            // canal -> câte alegeri „asiatic” minus câte „nu”
function dinAlegeri(h) {
  if (!invatat) {
    invatat = {};
    for (const [id, da] of Object.entries(asia.f)) { const x = filme[id]; if (x?.h) invatat[x.h] = (invatat[x.h] || 0) + (da ? 1 : -1); }
  }
  return invatat[h] || 0;
}
// Ordinea: ales de tine pe film, pe canal, învățat din alegeri, canale știute, apoi recunoașterea după text.
function motivAsiatic(f) {
  for (const id of f.grup) if (id in asia.f) return asia.f[id] ? "ales de tine" : "";
  if (f.h in asia.h) return asia.h[f.h] ? "canal ales de tine" : "";
  if (!(f.h in asia.m)) {                      // la canalele amestecate fiecare film se judecă separat
    const n = dinAlegeri(f.h);
    if (n) return n > 0 ? "alegerile tale de pe acest canal" : "";
    if (Object.hasOwn(CANALE_STIUTE, f.c)) return CANALE_STIUTE[f.c] ? "canal știut" : "";
  }
  for (const id of f.grup) {
    const x = filme[id], m = x && ((memoAsia[x.t + x.c] ??= dinTitlu(x.t, x.c)) || x.y);
    if (m) return m;
  }
  return "";
}
const eAsiatic = f => !!motivAsiatic(f);
function salveazaAsia() { invatat = null; scrie("asia", asia); }

/* ---------- lista canalelor: pozele arată actorii, tu hotărăști ---------- */
function arataCanale() {
  const canale = {};
  for (const f of faraDubluri()) if (f.h) (canale[f.h] ||= { h: f.h, c: f.c, filme: [] }).filme.push(f);
  const lista = Object.values(canale).sort((a, b) => (a.h in asia.h) - (b.h in asia.h) || b.filme.length - a.filme.length);
  const total = lista.reduce((n, c) => n + c.filme.length, 0);
  const rezumatCanale = () => {
    const alese = lista.filter(c => c.h in asia.h);
    $("canaleStare").textContent = `Ai lămurit ${alese.length} din ${cate(lista.length, "canal", "canale")}, adică ${alese.reduce((n, c) => n + c.filme.length, 0).toLocaleString("ro")} din ${cate(total, "film", "filme")}.`;
  };
  $("listaCanale").replaceChildren(...lista.map(c => {
    const rand = el("div", "canal"), poze = el("div", "poze"), alegeri = el("div", "alegeri");
    for (const f of [...c.filme].sort((a, b) => b.v - a.v).slice(0, 3)) {
      const img = new Image(); img.loading = "lazy"; img.alt = f.t; img.title = f.t; img.src = `https://i.ytimg.com/vi/${f.id}/mqdefault.jpg`;
      poze.append(img);
    }
    const nota = el("span", "meta");
    const butoane = [["Asiatic", 1], ["Nu e asiatic", 0]].map(([nume, val]) => {
      const b = el("button", "", nume);
      b.onclick = () => { if (asia.h[c.h] === val) delete asia.h[c.h]; else { asia.h[c.h] = val; delete asia.m[c.h]; } salveazaAsia(); arata(); rezumatCanale(); };
      alegeri.append(b);
      return b;
    });
    const arata = () => {
      butoane[0].setAttribute("aria-pressed", asia.h[c.h] === 1);
      butoane[1].setAttribute("aria-pressed", asia.h[c.h] === 0);
      const n = c.filme.filter(eAsiatic).length;
      nota.textContent = cate(c.filme.length, "film", "filme") + (c.h in asia.m ? ", canal amestecat" : "") + (c.h in asia.h ? "" : n ? `, acum ${n === c.filme.length ? "toate" : n} la asiatice` : ", acum în lista mare");
    };
    arata();
    rand.append(el("strong", "", c.c), nota, poze, alegeri);
    return rand;
  }));
  rezumatCanale();
  $("dialogCanale").showModal();
  $("listaCanale").scrollTop = 0;
}

/* ---------- triere rapidă: un canal pe ecran, cu poze mari ---------- */
let triere = null;
const areAlegere = f => f.grup.some(id => id in asia.f);
const canalLamurit = c => c.h in asia.h || !(c.h in asia.m) && (dinAlegeri(c.h) !== 0 || Object.hasOwn(CANALE_STIUTE, c.c));
const filmeRamase = c => canalLamurit(c) ? [] : c.h in asia.m ? c.filme.filter(f => !areAlegere(f)) : c.filme;
function deschideTriere() {
  const canale = {};
  for (const f of faraDubluri()) if (f.h) (canale[f.h] ||= { h: f.h, c: f.c, filme: [] }).filme.push(f);
  const lista = Object.values(canale).sort((a, b) => b.filme.length - a.filme.length);
  for (const c of lista) c.filme.sort((a, b) => b.v - a.v);
  triere = { lista, sarite: new Set(), istoric: [], total: lista.reduce((n, c) => n + c.filme.length, 0) };
  $("dialogTriere").showModal();
  pasTriere();
}
function urmatoarele() {                       // întâi filmele canalului abia marcat amestecat, apoi canalele mari
  const deschise = triere.lista.filter(c => !triere.sarite.has(c.h) && filmeRamase(c).length);
  return [...deschise.filter(c => c.h === triere.amestecat), ...deschise.filter(c => !(c.h in asia.m)), ...deschise.filter(c => c.h in asia.m && c.h !== triere.amestecat)];
}
const afis = f => `https://i.ytimg.com/vi/${f.id}/hqdefault.jpg`, cadru = (f, k) => `https://i.ytimg.com/vi/${f.id}/hq${k}.jpg`;   // cadre luate de YouTube din film
function pozeTriere(c) {
  if (c.h in asia.m) { const f = filmeRamase(c)[0]; return [afis(f), cadru(f, 1), cadru(f, 2), cadru(f, 3)]; }
  const p = c.filme.slice(0, 6).map(afis);
  for (let k = 1; k <= 3; k++) for (const f of c.filme) if (p.length < 6) p.push(cadru(f, k));
  return p;
}
function pasTriere() {
  const [c, dupa] = urmatoarele(), rest = triere.lista.reduce((n, x) => n + filmeRamase(x).length, 0);
  triere.acum = c;
  $("triereStare").textContent = `${(triere.total - rest).toLocaleString("ro")} din ${cate(triere.total, "film", "filme")} rezolvate`;
  $("triereBara").style.width = (triere.total ? (triere.total - rest) / triere.total * 100 : 0) + "%";
  $("triereInapoi").disabled = !triere.istoric.length;
  $("triereAlegeri").hidden = $("triereSari").hidden = !c;
  if (!c) {
    $("triereTitlu").textContent = rest ? "Ai ajuns la capăt" : "Gata, totul e triat";
    $("triereNota").textContent = rest ? `Au rămas ${cate(rest, "film", "filme")} lăsate pe mai târziu. Le găsești data viitoare aici.` : "Canalele noi apar aici pe măsură ce sunt descoperite.";
    $("trierePoze").replaceChildren();
    return;
  }
  const peFilm = c.h in asia.m, f = peFilm && filmeRamase(c)[0];
  triere.film = f || null;
  $("triereTitlu").textContent = peFilm ? f.t : c.c;
  $("triereNota").textContent = peFilm ? `Film din canalul amestecat ${c.c}, încă ${filmeRamase(c).length.toLocaleString("ro")} de ales` : cate(c.filme.length, "film", "filme") + " pe acest canal";
  $("triereMixt").hidden = peFilm || c.filme.length < 2;
  $("trierePoze").replaceChildren(...pozeTriere(c).map(u => { const i = new Image(); i.alt = ""; i.onerror = () => i.remove(); i.src = u; return i; }));
  $("trierePoze").scrollTop = 0;
  if (dupa && !peFilm) for (const u of pozeTriere(dupa)) new Image().src = u;   // pregătește canalul următor
}
function alegeTriere(ce) {                     // 1 asiatic, 0 nu, "m" amestecat, "s" mai târziu
  const c = triere.acum;
  if (!c || ce === "m" && $("triereMixt").hidden) return;
  triere.istoric.push({ asia: JSON.stringify(asia), sarite: [...triere.sarite], amestecat: triere.amestecat });
  if (ce === "s") triere.sarite.add(c.h);
  else if (ce === "m") { asia.m[c.h] = 1; triere.amestecat = c.h; }
  else if (triere.film) for (const id of triere.film.grup) asia.f[id] = ce;
  else asia.h[c.h] = ce;
  salveazaAsia();
  pasTriere();
}
function inapoiTriere() {
  const x = triere.istoric.pop();
  if (!x) return;
  asia = JSON.parse(x.asia); triere.sarite = new Set(x.sarite); triere.amestecat = x.amestecat;
  salveazaAsia();
  pasTriere();
}

/* ---------- mutarea alegerilor pe alt dispozitiv, printr-un cod copiat ---------- */
function codAlegeri() {
  const ia = (o, v) => Object.keys(o).filter(k => o[k] === v).join(",");
  return "DRAME1:" + btoa([ia(asia.h, 1), ia(asia.h, 0), ia(asia.m, 1), ia(asia.f, 1), ia(asia.f, 0)].join(";")) + ":";
}
function primesteCod(text) {                   // le adaugă la cele de aici; unde diferă, câștigă cele primite
  const m = /DRAME1:([A-Za-z0-9+/=]*):/.exec(text.replace(/\s+/g, ""));
  if (!m) return null;
  let p;
  try { p = atob(m[1]).split(";").map(x => x ? x.split(",") : []); } catch { return null; }
  const canal = x => /^UC[\w-]{22}$/.test(x), film = x => /^[\w-]{11}$/.test(x);
  if (p.length !== 5 || !p.slice(0, 3).flat().every(canal) || !p.slice(3).flat().every(film)) return null;
  for (const [k, val] of [[0, 1], [1, 0]]) for (const h of p[k]) { asia.h[h] = val; delete asia.m[h]; }
  for (const h of p[2]) { asia.m[h] = 1; delete asia.h[h]; }
  for (const [k, val] of [[3, 1], [4, 0]]) for (const id of p[k]) asia.f[id] = val;
  salveazaAsia();
  return { canale: p[0].length + p[1].length + p[2].length, filme: p[3].length + p[4].length };
}
async function copiaza(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch { }
  $("cod").value = text; $("cod").select();
  try { return document.execCommand("copy"); } catch { return false; }
}

function mutaFilm(f, da) { for (const id of f.grup) asia.f[id] = da ? 1 : 0; salveazaAsia(); }
function mutaCanal(h, da) {
  asia.h[h] = da ? 1 : 0;
  delete asia.m[h];
  for (const [id, f] of Object.entries(filme)) if (f.h === h) delete asia.f[id];
  salveazaAsia();
}
let ascundeBara;
function bara(text, ...butoane) {              // confirmare jos pe ecran, cu pasul următor la îndemână
  $("bara").replaceChildren(el("span", "", text), ...butoane.map(([nume, lucru]) => {
    const b = el("button", "", nume);
    b.onclick = () => { $("bara").hidden = true; lucru(); };
    return b;
  }));
  $("bara").hidden = false;
  clearTimeout(ascundeBara);
  ascundeBara = setTimeout(() => $("bara").hidden = true, 9000);
}

/* ---------- texte ---------- */
function cate(n, unu, multe) {
  const r = n % 100;
  return n === 1 ? "1 " + unu : n.toLocaleString("ro") + (n === 0 || (r > 0 && r < 20) ? " " : " de ") + multe;
}
function acum(p) {
  const x = Math.max(0, Date.now() - p);
  if (x < ORA) return "acum " + cate(Math.max(1, Math.floor(x / 6e4)), "minut", "minute").replace(/^1 /, "un ");
  if (x < ZI) return "acum " + cate(Math.floor(x / ORA), "oră", "ore").replace(/^1 /, "o ");
  if (x < 14 * ZI) return "acum " + cate(Math.floor(x / ZI), "zi", "zile").replace(/^1 /, "o ");
  if (x < 30.44 * ZI) return "acum " + cate(Math.floor(x / 7 / ZI), "săptămână", "săptămâni");
  if (x < 365.25 * ZI) return "acum " + cate(Math.floor(x / 30.44 / ZI), "lună", "luni").replace(/^1 /, "o ");
  return "acum " + cate(Math.floor(x / 365.25 / ZI), "an", "ani").replace(/^1 /, "un ");
}
const durata = s => (h => (h ? h + "h " : "") + Math.floor(s % 3600 / 60) + " min")(Math.floor(s / 3600));
const vizionari = n => n >= 1e6 ? (n / 1e6).toLocaleString("ro", { maximumFractionDigits: 1 }) + " mil. vizionări" : n >= 1e3 ? Math.round(n / 1e3).toLocaleString("ro") + " mii vizionări" : cate(n, "vizionare", "vizionări");
const simplu = s => s.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
function stare(t, eroare) { $("stare").textContent = t; $("stare").className = eroare ? "eroare" : ""; }
const ASIA = "Filme asiatice";
let afisate = [], lista = [], asiatice = [];   // ce se vede acum; lista mare; grupa separată
const rezumat = () => cate(afisate.length, "film", "filme") + (ultima ? `, actualizat ${acum(ultima)}.` : ".")
  + (filtre.asia && filtre.gen !== ASIA && asiatice.length ? ` Alte ${asiatice.length.toLocaleString("ro")} sunt în „${ASIA}”.` : "");

/* ---------- desenare ---------- */
const SORTARI = {
  nou: (a, b) => b.p - a.p, vechi: (a, b) => a.p - b.p, vizionari: (a, b) => b.v - a.v,
  lung: (a, b) => b.d - a.d, scurt: (a, b) => a.d - b.d, titlu: (a, b) => a.t.localeCompare(b.t, "ro"),
  gen: (a, b) => genuri(a)[0].localeCompare(genuri(b)[0], "ro") || b.p - a.p
};
function taburi() {
  const nr = {};
  for (const f of lista) for (const g of genuri(f)) nr[g] = (nr[g] || 0) + 1;
  $("genuri").replaceChildren(...[["", "Toate", lista.length], ...(filtre.asia ? [[ASIA, ASIA, asiatice.length]] : []), ...[...GENURI.map(g => g[0]), GEN_IMPLICIT].filter(g => nr[g] || g === filtre.gen).map(g => [g, g, nr[g] || 0])].map(([val, nume, n]) => {
    const b = document.createElement("button");
    b.append(nume, Object.assign(document.createElement("small"), { textContent: n }));
    b.setAttribute("aria-pressed", filtre.gen === val);
    b.onclick = () => { filtre.gen = val; schimbat(); };
    return b;
  }));
}
function deseneaza() {
  invatat = null;
  const link = idDinLink($("text").value);
  $("cautaYt").textContent = link ? "Adaugă filmul și canalul" : "Caută pe YouTube";
  const cuvinte = link ? [] : simplu($("text").value).split(/\s+/).filter(Boolean);
  const [min, max] = (filtre.durata || "0-9999").split("-").map(x => x * 60);
  const potrivite = faraDubluri().filter(f => {
    const s = { f: areSemn(f, "f"), v: areSemn(f, "v"), x: areSemn(f, "x") };
    if (filtre.lista === "ascunse" ? !s.x : s.x) return false;
    if (filtre.lista === "favorite" && !s.f || filtre.lista === "vazute" && !s.v || filtre.lista === "nevazute" && s.v) return false;
    if (f.d < min || f.d >= max || filtre.limba && limba(f) !== filtre.limba) return false;
    if (filtre.aparut && Date.now() - f.p > (+filtre.aparut) * ZI) return false;
    const unde = simplu(f.t + " " + f.c);
    return cuvinte.every(c => unde.includes(c));
  });
  if (!filtre.asia && filtre.gen === ASIA) filtre.gen = "";
  asiatice = filtre.asia ? potrivite.filter(eAsiatic) : [];
  lista = filtre.asia ? potrivite.filter(f => !eAsiatic(f)) : potrivite;
  taburi();
  afisate = (filtre.gen === ASIA ? [...asiatice] : lista.filter(f => !filtre.gen || genuri(f).includes(filtre.gen))).sort(SORTARI[filtre.sortare] || SORTARI.nou);
  if (gasite) {
    const e = f => f.grup.some(id => gasite.ids.has(id)), primele = afisate.filter(e);
    nrGasite = primele.length;
    afisate = [...primele, ...afisate.filter(f => !e(f))];
  } else nrGasite = 0;
  $("reset").hidden = !(filtre.gen || filtre.limba || filtre.durata || filtre.aparut || filtre.lista || gasite || $("text").value);
  $("cautaYt").hidden = !$("text").value.trim();
  $("grila").replaceChildren();
  puse = 0; ultimGen = null;
  $("bunvenit").hidden = !!(cheie || Object.keys(filme).length);
  if (!ocupat) stare(!cheie && !Object.keys(filme).length ? "" : afisate.length || !ultima ? rezumat() : "Niciun film nu se potrivește cu filtrele alese.");
  maiMulte();
}
let puse = 0, ultimGen = null, nrGasite = 0;
function maiMulte() {
  const frag = document.createDocumentFragment();
  const titluSectiune = t => frag.append(Object.assign(document.createElement("h2"), { textContent: t }));
  for (const [i, f] of afisate.slice(puse, puse + 48).entries()) {
    if (nrGasite && puse + i === 0) titluSectiune(`Găsite pentru „${gasite.q}”`);
    if (nrGasite && puse + i === nrGasite) titluSectiune("Restul catalogului");
    const g = genuri(f)[0];
    if (filtre.sortare === "gen" && !filtre.gen && !gasite && g !== ultimGen) titluSectiune(ultimGen = g);
    frag.append(card(f));
  }
  puse += 48;
  $("grila").append(frag);
}
function el(tag, cls, text) { const e = document.createElement(tag); e.className = cls; if (text) e.textContent = text; return e; }
function card(f) {
  const a = el("article", ""), s = { f: areSemn(f, "f"), v: areSemn(f, "v"), x: areSemn(f, "x") };
  a.film = f;
  if (s.v) a.classList.add("vazut");
  const play = el("button", "play"), poza = el("span", "poza"), img = new Image();
  img.loading = "lazy"; img.alt = "";
  img.onerror = () => { img.onerror = null; img.src = `https://i.ytimg.com/vi/${f.id}/mqdefault.jpg`; };
  img.src = `https://i.ytimg.com/vi/${f.id}/hq720.jpg`;
  const varsta = el("span", "varsta" + (Date.now() - f.p < 2 * ZI ? " nou" : ""), acum(f.p));
  poza.append(img, varsta, el("span", "timp", durata(f.d)));
  const titlu = el("span", "titlu", f.t);
  play.title = f.t;
  play.append(poza, titlu, el("span", "meta", f.c + " · " + vizionari(f.v)), el("span", "meta", genuri(f).slice(0, 3).join(", ")));
  if (filtre.asia && filtre.gen === ASIA) play.append(el("span", "meta", "Pus aici după: " + motivAsiatic(f)));
  play.onclick = () => { marcheaza(f, "v", true); a.classList.add("vazut"); vazut.setAttribute("aria-pressed", true); reda(f.id); };
  const act = el("div", "act");
  const buton = (cheie, da, nu) => {
    const b = el("button", "", s[cheie] ? da : nu);
    b.setAttribute("aria-pressed", !!s[cheie]);
    b.onclick = () => {
      const v = marcheaza(f, cheie, !areSemn(f, cheie));
      b.textContent = v ? da : nu; b.setAttribute("aria-pressed", v);
      if (cheie === "v") a.classList.toggle("vazut", v);
      if (cheie === "x") a.remove();
    };
    return b;
  };
  const vazut = buton("v", "Văzut", "Văzut");
  const deAsia = el("button", "");
  const arataAsia = () => { const da = eAsiatic(f); deAsia.textContent = da ? "Nu e asiatic" : "Asiatic"; };
  arataAsia();
  deAsia.onclick = () => {
    const da = !eAsiatic(f), inainte = JSON.stringify(asia);
    const inapoi = ["Anulează", () => refa()];
    const altele = faraDubluri().filter(x => x.h === f.h && x.id !== f.id), eraLa = altele.map(eAsiatic);
    mutaFilm(f, da);
    const mutate = new Set(altele.filter((x, k) => eAsiatic(x) !== eraLa[k])), peCanal = altele.filter(x => eAsiatic(x) !== da).length;
    arataAsia();
    if (filtre.asia) {                         // pleacă din lista de acum în cealaltă, fără să sară pagina
      const [din, spre] = da ? [lista, asiatice] : [asiatice, lista];
      if (din.includes(f)) { din.splice(din.indexOf(f), 1); spre.push(f); }
      if (afisate !== din && afisate.includes(f)) { const k = afisate.indexOf(f); afisate.splice(k, 1); if (k < puse) puse--; if (k < nrGasite) nrGasite--; }
      a.remove();
      for (const x of mutate) {                // filmele de pe același canal vin după el
        const [d2, s2] = eAsiatic(x) ? [lista, asiatice] : [asiatice, lista];
        if (d2.includes(x)) { d2.splice(d2.indexOf(x), 1); s2.push(x); }
        const k = afisate.indexOf(x);
        if (k >= 0 && afisate !== s2) { afisate.splice(k, 1); if (k < puse) puse--; if (k < nrGasite) nrGasite--; }
        for (const c of [...$("grila").querySelectorAll("article")]) if (c.film === x) c.remove();
      }
      taburi();
      if (!ocupat) stare(rezumat());
    }
    const unde = da ? (filtre.asia ? `Mutat în „${ASIA}”.` : "Marcat ca asiatic.") : (filtre.asia ? "Readus în lista mare." : "Nu mai e marcat ca asiatic.");
    bara(unde + (mutate.size ? ` La fel și ${cate(mutate.size, "film", "filme")} de pe același canal.` : ""), ...(peCanal ? [[`${da ? "Mută" : "Readu"} tot canalul (încă ${peCanal})`, () => {
      mutaCanal(f.h, da); deseneaza();
      bara(`Tot canalul ${f.c} e ${da ? "la filme asiatice" : "în lista mare"}, inclusiv filmele viitoare.`, inapoi);
    }]] : []), inapoi);
    function refa() { asia = JSON.parse(inainte); salveazaAsia(); deseneaza(); }
  };
  act.append(buton("f", "Favorit", "Favorit"), vazut, buton("x", "Arată din nou", "Ascunde"), deAsia);
  a.append(play, act);
  return a;
}
function marcheaza(f, cheie, da) {
  for (const id of f.grup) {                   // semnul ține de film, nu de una dintre dubluri
    if (da && id === f.id) (semne[id] ||= {})[cheie] = 1;
    else if (!da && semne[id]) { delete semne[id][cheie]; if (!Object.keys(semne[id]).length) delete semne[id]; }
  }
  scrie("semne", semne);
  return da;
}
function reda(id) {
  if (window.Android) Android.reda(id, $("redare").value === "aici");
  else if (window.chrome?.webview) chrome.webview.postMessage("reda:" + id);
  else open("https://www.youtube.com/watch?v=" + id);
}

function deschide(url) {
  if (window.Android) Android.deschide(url);
  else if (window.chrome?.webview) chrome.webview.postMessage("deschide:" + url);
  else open(url);
}

/* ---------- comenzi ---------- */
const ALEGERI = ["sortare", "limba", "durata", "aparut", "lista", "asia"];
function schimbat() { scrie("filtre", filtre); deseneaza(); }
for (const k of ALEGERI) { $(k).value = filtre[k]; $(k).onchange = () => { filtre[k] = $(k).value; schimbat(); }; }
let asteapta;
$("text").oninput = () => { gasite = null; clearTimeout(asteapta); asteapta = setTimeout(deseneaza, 150); };
$("cauta").onsubmit = e => { e.preventDefault(); const q = $("text").value.trim(); if (!q || ocupat) return;
  const link = idDinLink(q);
  faraFiltre();
  if (!link) $("text").value = q;
  aduce(link ? { cautari: [], canale: false, link } : { cautari: [q], canale: false });
};
const idDinLink = t => (/(?:youtu\.be\/|[?&]v=|youtube\.com\/(?:shorts|live|embed)\/)([\w-]{11})(?![\w-])/.exec(t) || [])[1];
function faraFiltre() {
  filtre = { gen: "", sortare: filtre.sortare, limba: "", durata: "", aparut: "", lista: "", asia: filtre.asia };
  gasite = null;
  $("text").value = "";
  for (const k of ALEGERI) $(k).value = filtre[k];
  scrie("filtre", filtre);
}
$("reset").onclick = () => { faraFiltre(); deseneaza(); };
$("adu").onclick = actualizeaza;
$("butonCheie").onclick = arataCheie;
$("triere").onclick = deschideTriere;
for (const [id, ce] of [["triereDa", 1], ["triereNu", 0], ["triereMixt", "m"], ["triereSari", "s"]]) $(id).onclick = () => alegeTriere(ce);
$("triereInapoi").onclick = inapoiTriere;
$("triereGata").onclick = () => $("dialogTriere").close();
document.addEventListener("keydown", e => {
  if (!triere) return;
  const ce = { 1: 1, 2: 0, 3: "m", 4: "s" }[e.key];
  if (e.repeat) return;
  if (ce !== undefined) alegeTriere(ce); else if (e.key === "Backspace") inapoiTriere(); else return;
  e.preventDefault();
});
$("dialogTriere").onclose = () => {
  const schimbat = triere.istoric.length;
  triere = null;
  deseneaza();
  if (schimbat && !filtre.asia) bara("Alegerile sunt salvate, dar filmele asiatice sunt încă în lista mare.", ["Pune-le separat", () => { $("asia").value = filtre.asia = "separat"; scrie("filtre", filtre); deseneaza(); }]);
};
$("mutaAlegeri").onclick = () => { $("cod").value = ""; $("codStare").textContent = ""; $("dialogCod").showModal(); };
$("copiazaCod").onclick = async () => {
  const da = await copiaza(codAlegeri());
  $("codStare").textContent = da ? "Codul e copiat. Trimite-l pe celălalt dispozitiv și lipește-l acolo, tot aici." : "Codul e în casetă. Selectează-l tot și copiază-l.";
  if (da) $("cod").value = "";
};
$("primesteCod").onclick = () => {
  const x = primesteCod($("cod").value);
  $("codStare").textContent = x ? `Am preluat alegerile pentru ${cate(x.canale, "canal", "canale")} și ${cate(x.filme, "film", "filme")}.` : "Codul nu e întreg. Copiază-l din nou de pe celălalt dispozitiv, fără să tai din el.";
  if (x) { $("cod").value = ""; deseneaza(); }
};
$("inchideCod").onclick = () => $("dialogCod").close();
$("canale").onclick = arataCanale;
$("inchideCanale").onclick = () => $("dialogCanale").close();
$("dialogCanale").onclose = () => { $("listaCanale").replaceChildren(); deseneaza(); };
$("inchideCheie").onclick = () => $("dialogCheie").close();
for (const b of document.querySelectorAll("[data-url]")) b.onclick = () => deschide(b.dataset.url);
$("formCheie").onsubmit = e => {
  e.preventDefault();
  const noua = $("cheie").value.trim();
  if (noua !== cheie) scrie("pauzaCautari", pauzaCautari = 0);   // altă cheie poate avea altă limită
  scrie("cheie", cheie = noua);
  $("dialogCheie").close();
  if (cheie) actualizeaza(); else deseneaza();
};
if (window.Android) {
  $("cont").hidden = $("alegeRedare").hidden = false;
  $("cont").onclick = () => Android.cont();
  $("redare").value = citeste("redare", "aici");
  $("redare").onchange = () => scrie("redare", $("redare").value);
}
if (window.chrome?.webview) { $("cont").hidden = false; $("cont").onclick = () => chrome.webview.postMessage("cont"); }
new IntersectionObserver(e => { if (e[0].isIntersecting && puse < afisate.length) maiMulte(); }, { rootMargin: "800px" }).observe($("capat"));

incarca().then(() => {
  ocupat = false;
  deseneaza();
  automat();
  setInterval(automat, 2 * 6e4);
  document.addEventListener("visibilitychange", automat);
}).catch(e => { console.error(e); stare("Catalogul nu s-a putut deschide. Închide aplicația și pornește-o din nou; filmele nu au fost șterse.", true); });
