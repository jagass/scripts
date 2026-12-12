package net.reelfren.app;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.os.Handler;
import android.os.Looper;
import android.webkit.WebView;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * DramaFren: lista comuna de filme de pe toate site-urile.
 * - primeste filmele gasite de agg.js (din paginile deschise de tine si de "robot");
 * - descopera site-uri noi din meniurile site-urilor;
 * - calculeaza amprenta fiecarui poster (dHash) si grupeaza posterele identice,
 *   pastrand varianta cu cele mai multe episoade;
 * - conduce robotul (un WebView ascuns) care trece pe rand prin toate site-urile.
 */
class Hub {

    interface Owner {
        WebView createCrawler();
        /** o pagina ascunsa pentru cautare pe site-uri */
        WebView createSearcher();
        /** incarca url in pagina ascunsa, cu startJs rulat la inceputul fiecarei pagini (null = fara) */
        void loadWith(WebView w, String startJs, String url);
        void destroyHidden(WebView w);
        /** inchide pagina de sus (cea cu eroarea) */
        void closeTop();
        void toCatalog(String msg);
        void openUrl(String url, String openJs);
        void allowHost(String host);
        void copyText(String label, String text);
        void toast(String text);
        /** adresa unei pagini a aplicatiei (ex. "play.html") */
        String appPage(String name);
        /** pagina ascunsa pentru verificari: cu video (fara sunet), fara poze */
        WebView createChecker();
        /** salveaza backup-ul in Descarcari (auto = fisierul zilnic, suprascris) */
        void saveBackup(String name, String json, boolean auto);
        /** cate pagini ascunse pot lucra deodata fara sa incetineasca telefonul (mai putine cand te uiti la un film) */
        int power();
        /** telefonul e la incarcat si pe Wi-Fi: putem face verificari mari in fundal */
        boolean canWorkHard();
        /** date mobile: nimic descarcat in fundal */
        default boolean onMobileData() { return false; }
        /** notificare cand se termina o treaba lunga (si aplicatia nu e in fata) */
        void notifyDone(String text);
        /** trimite backup-ul cu alta aplicatie (Drive, e-mail, WhatsApp) */
        void shareBackup(String name, String json);
        /** filmul la care ai ramas, pentru widgetul "Continua" (null = niciunul) */
        void continueChanged(String key, String title, String line);
    }

    /** Numele aplicatiei (DramaFren / ReelFren): in backup, diagnostic, mesaje. Setat de aplicatie inainte de pornire. */
    static String APP = "DramaFren";
    /** Domeniul "familiei" de site-uri: paginile noi se accepta doar de aici (ReelFren: doar reelfren.net). */
    static String FAMILY = "dramafren.org";
    /** Site-urile de pornire (restul se descopera singure din meniuri). ReelFren: doar reelfren.net. */
    static String[] SEEDS = {
            "https://idrama.dramafren.org/",
            "https://dramafren.org/",
            "https://dramabox.dramafren.org/",
            "https://dramawave.dramafren.org/",
            "https://flickreels.dramafren.org/",
            "https://goodshort.dramafren.org/",
            "https://netshort.dramafren.org/",
            "https://radreel.dramafren.org/",
            "https://shortmax.dramafren.org/",
            "https://stardusttv.dramafren.org/",
            "https://viglo.dramafren.org/",
    };

    /** pagini citite de robot pe un site, la o trecere (ReelFren are un singur site, mare: mai multe) */
    static int MAX_PAGES_PER_HOST = 150;
    private static final int SAME_DIST = 5; // posterele cu cel mult 5 biti diferiti (din 64) = acelasi poster
    private static final String UA = "Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Mobile Safari/537.36";

    static class Site {
        String host, url, label = "", status = "";
        /** adresa paginii de rezultate, cu {q} in locul cuvintelor cautate (invatata la prima cautare) */
        String searchUrl = "";
        /** sursa oficiala citita prin API ("yt" = canal YouTube, "dm" = canal Dailymotion), "" = site obisnuit */
        String api = "";
        /** id-ul canalului (pentru api) */
        String sid = "";
        boolean on = true;
        int count;
    }

    static class Item {
        String k, host, n, img, title, href = "", oc = "", page = "";
        int eps;
        long t;
        long h;
        int hs; // 0 = fara amprenta, 1 = gata, 2 = esuat, 3 = in lucru
        /** site-ul a aratat o pagina de eroare cand l-ai deschis (ex. "Data Not Found / No Cache Available") */
        boolean bad;
        /** etichetele puse de site (gen, limba, tara...), despartite prin | */
        String tags = "";
        /** verificarea filmului: 0 = neverificat, 1 = merge, 2 = nu merge, 3 = incomplet (episoade blocate / se opreste) */
        int chk;
        long chkAt;
        String chkWhy = "";
    }

    private final Context ctx;
    private final Owner owner;
    private final Handler ui = new Handler(Looper.getMainLooper());
    private final ExecutorService io = Executors.newSingleThreadExecutor();
    private final ExecutorService hashPool = Executors.newFixedThreadPool(2);
    private final File file;

    final Map<String, Site> sites = new LinkedHashMap<>();
    final Map<String, Item> items = new LinkedHashMap<>();
    private final Map<String, String> diag = new LinkedHashMap<>();

    // robotul
    private WebView crawler;
    private boolean crawling = false;
    private final ArrayDeque<String> queue = new ArrayDeque<>();
    private final Set<String> visited = new HashSet<>();
    /** site-urile care au trimis macar un raport in cautarea curenta (celelalte: "nu raspunde") */
    private final Set<String> reportedThisRun = new HashSet<>();
    // FreeDrama New: actualizarea singura a listei (filme noi la fiecare deschidere, cel mult o data pe ora;
    // toata lista o data la 3 zile, pe Wi-Fi si la incarcat, ca sa scoatem filmele care nu mai sunt pe site)
    private boolean fdRun = false;
    private final Set<String> fdSeen = new HashSet<>();
    private JSONObject fdInfo = null;
    private final Map<String, Integer> perHost = new HashMap<>();
    private String current = "";
    private long crawlPageAt = 0;
    private int pagesDone = 0;
    private int newThisRun = 0;
    private final Runnable timeout = this::next;
    private final Runnable push = () -> pushData(false);
    private final Runnable save = this::saveNow;
    private int hashing = 0;

    // "Verifica toate": deschide site-urile pe rand, ca sa treci verificarea Cloudflare la fiecare
    private final ArrayDeque<String> verifyQueue = new ArrayDeque<>();
    private String verifyHost = "";
    private int verifyTotal = 0, verifyDone = 0;
    private final Runnable verifyTimeout = () -> verifyNext(verifyHost, false);

    Hub(Context ctx, Owner owner) {
        this.ctx = ctx;
        this.owner = owner;
        this.file = new File(ctx.getFilesDir(), "hub.json");
        load();
        for (String s : SEEDS) addSite(s, "", false);
        removeJunkSites();
        // stare veche gresita: site cu filme marcat "niciun film gasit"
        for (Site s : sites.values()) if ("gol".equals(s.status) && siteHasItems(s.host)) s.status = "ok";
        for (String h : sites.keySet()) owner.allowHost(h);
        hashMissing();
        if ("freedrama.ai".equals(FAMILY)) ui.postDelayed(fdTick, 15_000);
    }

    private final Runnable fdTick = new Runnable() { @Override public void run() { fdAuto(); ui.postDelayed(this, 30 * 60_000L); } };

    /** FreeDrama New: porneste singur robotul: la prima deschidere toata lista, apoi doar filmele noi (sau toata lista, rar). */
    void fdAuto() {
        if (!"freedrama.ai".equals(FAMILY) || crawling || searching || SEEDS.length == 0) return;
        if (owner.onMobileData()) return; // pe date mobile nu actualizam lista singuri (doar pe Wi-Fi)
        android.content.SharedPreferences sp = ctx.getSharedPreferences("fdsync", Context.MODE_PRIVATE);
        long now = System.currentTimeMillis(), lf = sp.getLong("full", 0), ln = sp.getLong("new", 0);
        int a = sp.getInt("a", 0), p = sp.getInt("p", 0);
        String mode = null;
        if (lf == 0 || a == 0) mode = "full";
        else if (owner.canWorkHard() && now - lf > 3L * 24 * 3600_000) mode = "full";
        else if (now - ln > 3600_000) mode = "new";
        if (mode == null) return;
        if (crawler == null) crawler = owner.createCrawler();
        crawling = true;
        queue.clear(); visited.clear(); perHost.clear(); reportedThisRun.clear();
        pagesDone = 0; newThisRun = 0;
        fdRun = true; fdSeen.clear(); fdInfo = null;
        String seed = SEEDS[0];
        String resume = "full".equals(mode) ? "&ra=" + Math.max(0, sp.getInt("ra", 0) - 500) + "&rp=" + Math.max(0, sp.getInt("rp", 0) - 100) : "";
        queue.add(seed + (seed.contains("?") ? "&" : "?") + "fdmode=" + mode + "&a=" + a + "&p=" + p + resume);
        next();
    }

    /** sfarsitul unei treceri FreeDrama: tinem minte cate filme are site-ul si scoatem filmele care nu mai sunt pe el */
    private String fdFinish() {
        android.content.SharedPreferences sp = ctx.getSharedPreferences("fdsync", Context.MODE_PRIVATE);
        android.content.SharedPreferences.Editor ed = sp.edit();
        long now = System.currentTimeMillis();
        int removed = 0;
        if (fdInfo != null) {
            if (fdInfo.optInt("a") > 0) ed.putInt("a", fdInfo.optInt("a"));
            if (fdInfo.optInt("p") > 0) ed.putInt("p", fdInfo.optInt("p"));
            boolean full = "full".equals(fdInfo.optString("mode"));
            if (full && fdInfo.optBoolean("ok") && fdSeen.size() > 1000) {
                java.util.Iterator<Map.Entry<String, Item>> itr = items.entrySet().iterator();
                while (itr.hasNext()) {
                    Item it = itr.next().getValue();
                    if (it.host.endsWith("freedrama.ai") && !fdSeen.contains(it.k)) { itr.remove(); removed++; }
                }
            }
            // lista intreaga citita pana la capat (si daca a continuat de unde ramasese): de acum doar filmele noi
            if (full && fdInfo.optBoolean("end")) { ed.putLong("full", now); ed.remove("ra"); ed.remove("rp"); }
            if (full ? fdInfo.optBoolean("end") : true) ed.putLong("new", now);
        }
        ed.apply();
        fdRun = false; fdSeen.clear();
        scheduleSave();
        String m = "FreeDrama: " + (newThisRun == 1 ? "1 film nou" : newThisRun + " filme noi") + (removed > 0 ? " · " + removed + " scoase (nu mai sunt pe site)" : "") + ".";
        if (newThisRun > 0 || removed > 0) owner.notifyDone(m);
        return m;
    }

    // ------------------------------------------------------------------ date

    private static String hostOf(String url) {
        try { return new URL(url).getHost().toLowerCase(); } catch (Exception e) { return ""; }
    }

    private Site addSite(String url, String label, boolean fromCrawl) {
        String h = hostOf(url);
        if (h.isEmpty()) return null;
        if (blockedSites.contains(h)) return null; // sters de tine: nu se mai adauga singur
        Site s = sites.get(h);
        if (s != null) return s;
        s = new Site();
        s.host = h;
        s.url = url;
        s.label = label == null ? "" : label;
        sites.put(h, s);
        owner.allowHost(h);
        if ("discover".equals(taskMode) && discoverPhase == 1) newSites.add(h);
        if (fromCrawl && crawling) enqueue(url);
        return s;
    }

    /** Un raport de la agg.js (pagina vizibila sau robotul). */
    // cautarea pe toate site-urile (si "cautarea adanca": multe cuvinte, pentru site-urile care au doar cautare)
    static final String[] DEEP_WORDS = {
            "ceo", "love", "wife", "husband", "marriage", "divorce", "revenge", "billionaire", "boss", "heir",
            "secret", "baby", "mafia", "alpha", "werewolf", "vampire", "princess", "queen", "king", "doctor",
            "rich", "return", "reborn", "betray", "contract", "pregnant", "twins", "daughter", "son", "mother",
            "bride", "ex", "regret", "hidden", "fake", "destiny", "dragon", "god", "war", "lucky",
            "sweet", "hate", "fall", "night", "heart", "girl", "man", "life", "family", "the"
    };

    /** Cuvinte din titlurile cu scene de iubire explicite / romantism pentru adulti. */
    static final String[] ROMANCE_WORDS = {
            "passion", "desire", "seduce", "seduction", "lust", "steamy", "forbidden", "affair", "one night",
            "night stand", "temptation", "tempt", "sinful", "sin", "bed", "hot", "kiss", "lover", "mistress",
            "obsession", "obsessed", "addicted", "dirty", "pleasure", "sexy", "intimate", "erotic", "crave",
            "possess", "possessive", "touch", "naughty", "wild", "lingerie", "spicy", "night with", "hookup",
            "bad boy", "stepbrother", "bodyguard", "professor", "my boss", "secret lover", "dangerous", "claim",
            "pregnant by", "contract lover", "sugar daddy", "heat", "mate", "submit", "dominant", "taboo"
    };

    /** Teme cautate imediat dupa cele de 18+: sotia il insala, el o pierde si incearca s-o recucereasca etc. */
    static final String[] CHEAT_WORDS = {
            "cheating wife", "unfaithful", "cheated", "betrayed", "betrayal", "win her back", "win you back", "wife he lost", "regret", "too late", "ex-wife", "ex husband", "after divorce", "divorce", "remarry", "chasing my ex", "begging", "his regret", "lost her", "second chance", "cheat", "mistress", "affair", "she left", "come back to me"
    };

    private static class Job {
        final Site site; final String q;
        int tries = 0; // 1 = a doua incercare (site lent sau cu eroare prima data)
        Job(Site site, String q) { this.site = site; this.q = q; }
    }
    /** cautarile care au expirat / au dat eroare: se mai incearca o data, la final, cu mai mult timp */
    private final List<Job> retryQueue = new ArrayList<>();
    /** site-urile care n-au raspuns nici a doua oara (spuse la final) */
    private final java.util.LinkedHashSet<String> failedSites = new java.util.LinkedHashSet<>();

    private final List<WebView> searchers = new ArrayList<>();
    private final Map<WebView, Job> searcherJob = new HashMap<>();
    private final Map<WebView, Integer> searcherFound = new HashMap<>();
    private final Map<WebView, Runnable> searcherTimeout = new HashMap<>();
    private final ArrayDeque<Job> searchQueue = new ArrayDeque<>();
    private final Map<String, Integer> deepEmpty = new HashMap<>(); // site -> cautari fara niciun film
    private String searchQ = "", searchTok = "";
    /** filmele gasite de site-uri la ultima cautare (afisate chiar daca titlul nu contine exact cuvintele) */
    private final Set<String> searchHits = new HashSet<>();
    private String hitsQ = "";
    private boolean searching = false, deep = false;
    private int searchTotal = 0, searchDone = 0, searchFound = 0;

    private List<Site> searchableSites() {
        List<Site> l = new ArrayList<>();
        // fara site-urile cazute ("nr") si cele blocate de verificarea Cloudflare ("cf"): doar consuma timp
        for (Site s : sites.values()) if (s.on && s.api.isEmpty() && !s.status.startsWith("mutat:") && !"nr".equals(s.status) && !"cf".equals(s.status)) l.add(s);
        return l;
    }

    void search(String q) {
        q = q.trim();
        if (q.length() < 2) return;
        if (searching && !deep && q.equalsIgnoreCase(searchQ)) return;
        cancelSearch();
        searchQ = q;
        hitsQ = q;
        searchHits.clear();
        for (Site s : searchableSites()) searchQueue.add(new Job(s, q));
        startSearch(false);
    }

    /** Cautare adanca: toate cuvintele din DEEP_WORDS pe toate site-urile (dureaza mult, merge in fundal). */
    void deepSearch(boolean romanceOnly) {
        cancelSearch();
        searchQ = "";
        deepEmpty.clear();
        List<Site> l = searchableSites();
        // ordinea: intai cuvintele de 18+, apoi temele "a inselat-o / vrea s-o recucereasca", apoi restul genurilor
        List<String> words = new ArrayList<>(java.util.Arrays.asList(ROMANCE_WORDS));
        for (String w : CHEAT_WORDS) if (!words.contains(w)) words.add(w);
        if (!romanceOnly) for (String w : DEEP_WORDS) if (!words.contains(w)) words.add(w);
        for (String w : words) for (Site s : l) searchQueue.add(new Job(s, w));
        startSearch(true);
    }

    private void startSearch(boolean isDeep) {
        deep = isDeep;
        searchTok = Long.toString(System.nanoTime(), 36);
        searching = true;
        searchTotal = searchQueue.size();
        searchDone = 0;
        searchFound = 0;
        retryQueue.clear();
        failedSites.clear();
        int n = Math.min(owner.power(), searchTotal); // pana la 5 site-uri cautate in paralel (mai putine pe telefoane slabe)
        while (searchers.size() < n) searchers.add(owner.createSearcher());
        for (WebView w : new ArrayList<>(searchers)) nextSearch(w);
        pushStatus(null);
    }

    private void cancelSearch() {
        searching = false;
        deep = false;
        searchQueue.clear();
        retryQueue.clear();
        for (Runnable r : searcherTimeout.values()) ui.removeCallbacks(r);
        searcherTimeout.clear();
        searcherJob.clear();
        searcherFound.clear();
        for (WebView w : searchers) owner.destroyHidden(w);
        searchers.clear();
    }

    void stopSearch() {
        if (!searching) return;
        int found = searchFound;
        cancelSearch();
        pushStatus("C\u0103utare oprit\u0103: " + found + " filme noi.");
        pushData(false);
    }

    /**
     * Pagina ascunsa w a terminat cautarea curenta (failed = a expirat sau site-ul a dat eroare).
     * Nu mai renuntam la niciun site: cele cazute se mai incearca o data la final, cu mai mult timp.
     */
    private void jobDone(WebView w, boolean failed) {
        Job j = searcherJob.get(w);
        if (j != null && failed) {
            if (j.tries == 0) { j.tries = 1; retryQueue.add(j); }
            else failedSites.add(j.site.host);
        }
        searchDone++;
        nextSearch(w);
        pushStatus(null);
    }

    private void nextSearch(WebView w) {
        Runnable old = searcherTimeout.remove(w);
        if (old != null) ui.removeCallbacks(old);
        if (!searching) return;
        Job j = searchQueue.poll();
        if (j == null && !retryQueue.isEmpty()) {
            // a doua tura: site-urile lente sau cu eroare, inca o data (cu 45 s de asteptare)
            searchQueue.addAll(retryQueue);
            searchTotal += retryQueue.size();
            retryQueue.clear();
            j = searchQueue.poll();
            for (WebView o : new ArrayList<>(searchers)) if (o != w && !searcherJob.containsKey(o)) ui.post(() -> { if (!searcherJob.containsKey(o)) nextSearch(o); });
        }
        if (j == null) {
            searcherJob.remove(w);
            if (searcherJob.isEmpty() && retryQueue.isEmpty()) {
                String q = deep ? "c\u0103utarea ad\u00e2nc\u0103" : "c\u0103utarea \u201e" + searchQ + "\u201d";
                int found = searchFound;
                List<String> failed = new ArrayList<>(failedSites);
                cancelSearch();
                String miss = failed.isEmpty() ? "" : " " + failed.size() + (failed.size() == 1 ? " site n-a" : " site-uri n-au") + " răspuns nici a doua oară: " + String.join(", ", failed) + ".";
                pushStatus("Gata " + q + " pe toate site-urile: " + found + " filme noi." + miss);
                if (!failed.isEmpty()) owner.toast("Gata " + q + ": " + found + " filme noi." + miss + " Încearcă-le mai târziu.");
                owner.notifyDone("Gata " + q + ": " + found + " filme noi." + miss);
                pushData(false);
            }
            return;
        }
        searcherJob.put(w, j);
        searcherFound.put(w, 0);
        Site s = j.site;
        String url = s.url;
        if (!s.searchUrl.isEmpty()) {
            try { url = s.searchUrl.replace("{q}", java.net.URLEncoder.encode(j.q, "UTF-8")); } catch (Exception ignored) { }
        }
        try {
            JSONObject o = new JSONObject().put("q", j.q).put("tok", searchTok + s.host + j.q);
            owner.loadWith(w, "window.__dfSearch=" + o + ";", url);
        } catch (Exception e) {
            owner.loadWith(w, null, "about:blank");
        }
        Runnable t = () -> jobDone(w, true);
        searcherTimeout.put(w, t);
        ui.postDelayed(t, j.tries > 0 ? 45_000 : 25_000);
    }

    void onReport(String json, boolean fromCrawler) { onReport(json, fromCrawler ? crawler : null, null, 0); }

    /**
     * wantedUrl/openedAt: ce site ai deschis in pagina respectiva (sau ce a cerut robotul). Daca raportul vine
     * de pe alta adresa imediat dupa deschidere, site-ul cerut s-a mutat acolo (ex. reelfren.com -> reelfren.net).
     */
    void onReport(String json, WebView from, String wantedUrl, long openedAt) {
        boolean fromCrawler = from != null && from == crawler;
        boolean fromSearch = from != null && searchers.contains(from);
        JSONObject r;
        try { r = new JSONObject(json); } catch (Exception e) { return; }
        String host = r.optString("host"), page = r.optString("url");
        if (fromCrawler) reportedThisRun.add(host);
        Site site = sites.get(host);
        if (site == null) {
            // pagini de pe site-uri noi: doar daca le-am descoperit (sau sunt pe acelasi domeniu)
            if (!host.endsWith(FAMILY)) return;
            site = addSite("https://" + host + "/", "", false);
            if (site == null) return;
        }
        long now = System.currentTimeMillis();
        String want = fromCrawler ? current : (fromSearch ? null : wantedUrl);
        if (fromCrawler) openedAt = crawlPageAt;
        if (want != null && !want.isEmpty() && now - openedAt < 60_000) {
            Site ws = sites.get(hostOf(want));
            if (ws != null && ws != site && !"ok".equals(ws.status) && !("mutat:" + host).equals(ws.status)) {
                ws.status = "mutat:" + host;
                scheduleSave();
                schedulePush();
            }
        }
        JSONArray its = r.optJSONArray("items");
        boolean changed = false;
        if (its != null) {
            for (int i = 0; i < its.length(); i++) {
                JSONObject o = its.optJSONObject(i);
                if (o == null) continue;
                String n = o.optString("key"), img = o.optString("img"), title = o.optString("title").trim();
                if (n.isEmpty() || img.isEmpty() || title.isEmpty()) continue;
                if (blockedKeys.contains(host + "|" + n) || blockedTitles.contains(blockTitle(title))) continue; // sters de tine: nu se mai preia
                String k = host + "|" + n;
                Item it = items.get(k);
                int eps = o.optInt("eps", 0);
                String href = o.optString("href"), oc = o.optString("oc");
                String tags = "";
                JSONArray tg = o.optJSONArray("tags");
                if (tg != null) {
                    StringBuilder sb = new StringBuilder();
                    for (int q = 0; q < tg.length() && q < 15; q++) { if (sb.length() > 0) sb.append('|'); sb.append(tg.optString(q)); }
                    tags = sb.toString();
                }
                if (it == null) {
                    it = new Item();
                    it.k = k; it.host = host; it.n = n; it.img = img; it.title = title;
                    it.eps = eps; it.href = href; it.oc = oc; it.page = page; it.t = now; it.tags = tags;
                    items.put(k, it);
                    newThisRun++;
                    if (fromSearch) { searchFound++; searcherFound.merge(from, 1, Integer::sum); }
                    changed = true;
                    queueHash(it);
                } else {
                    if (eps > it.eps) { it.eps = eps; changed = true; }
                    if (it.href.isEmpty() && !href.isEmpty()) { it.href = href; changed = true; }
                    if (it.oc.isEmpty() && !oc.isEmpty()) it.oc = oc;
                    if (it.title.length() < 3 && title.length() >= 3) { it.title = title; changed = true; }
                    // etichetele noi se adauga la cele vechi (ex. "ai" gasit mai tarziu in sectiunea AI a site-ului)
                    if (!tags.isEmpty()) {
                        StringBuilder m = new StringBuilder(it.tags);
                        for (String t : tags.split("\\|")) {
                            if (t.isEmpty() || ("|" + m + "|").contains("|" + t + "|")) continue;
                            if (m.length() > 0) m.append('|');
                            m.append(t);
                        }
                        if (m.length() != it.tags.length() && m.length() < 400) { it.tags = m.toString(); changed = true; }
                    }
                }
            }
        }
        if (fdRun && fromCrawler && host.endsWith("freedrama.ai")) {
            for (int i = 0; its != null && i < its.length(); i++) { JSONObject o = its.optJSONObject(i); if (o != null) fdSeen.add(host + "|" + o.optString("key")); }
            JSONObject fi = r.optJSONObject("fd");
            if (fi != null) {
                fdInfo = fi;
                // cat a citit din lista intreaga: daca se intrerupe (ecran stins, aplicatia inchisa), data viitoare continua de aici
                if ("full".equals(fi.optString("mode")) && !fi.optBoolean("end")) {
                    android.content.SharedPreferences sp = ctx.getSharedPreferences("fdsync", Context.MODE_PRIVATE);
                    int ao = fi.optInt("ao"), po = fi.optInt("po");
                    if (ao > sp.getInt("ra", 0) || po > sp.getInt("rp", 0))
                        sp.edit().putInt("ra", Math.max(ao, sp.getInt("ra", 0))).putInt("rp", Math.max(po, sp.getInt("rp", 0))).apply();
                }
                if (System.currentTimeMillis() - fdStatusAt > 3000) { fdStatusAt = System.currentTimeMillis(); pushStatus(null); }
            }
        }
        JSONArray st = r.optJSONArray("sites");
        if (st != null) {
            for (int i = 0; i < st.length(); i++) {
                JSONObject o = st.optJSONObject(i);
                if (o == null) continue;
                String h = o.optString("host");
                if (!sites.containsKey(h)) {
                    addSite(o.optString("url"), o.optString("label"), true);
                    changed = true;
                }
            }
        }
        if (fromCrawler && crawling) {
            JSONArray pg = r.optJSONArray("pages");
            if (pg != null) for (int i = 0; i < pg.length(); i++) enqueue(pg.optString(i));
        }
        JSONObject d = r.optJSONObject("diag");
        if (d != null) {
            try {
                d.put("url", page);
                d.put("title", r.optString("title"));
            } catch (Exception ignored) { }
            diag.put(host, d.toString());
            if (d.optBoolean("cf")) site.status = "cf";
            else if (d.optInt("domCards") + d.optInt("jsonItems") > 0) site.status = "ok";
            else if (r.optBoolean("done")) site.status = siteHasItems(site.host) ? "ok" : "gol"; // o pagina fara postere (ex. a unui film) nu inseamna site gol
            else if ("cf".equals(site.status)) site.status = ""; // verificarea a trecut, pagina se incarca
            // "Verifica toate": pagina vizibila a site-ului curent s-a deschis fara verificare -> urmatorul
            if (!verifyHost.isEmpty() && !fromCrawler && !fromSearch && !d.optBoolean("cf")
                    && (host.equals(verifyHost) || verifyHost.equals(hostOf(wantedUrl == null ? "" : wantedUrl)))) {
                final String vh = verifyHost;
                ui.postDelayed(() -> verifyNext(vh, true), 1500);
            }
        }
        // orice film primit = site-ul merge (verificarea a trecut)
        if (its != null && its.length() > 0 && !"ok".equals(site.status)) { site.status = "ok"; changed = true; }
        Job job = fromSearch ? searcherJob.get(from) : null;
        JSONArray hs = r.optJSONArray("hits");
        if (job != null && hs != null && !deep && job.q.equals(hitsQ)) {
            int before = searchHits.size();
            for (int i = 0; i < hs.length(); i++) searchHits.add(host + "|" + hs.optString(i));
            if (searchHits.size() != before) changed = true;
        }
        if (fromSearch && r.optBoolean("done") && job != null && host.equals(job.site.host)) {
            String su = r.optString("searchUrl");
            if (!su.isEmpty() && su.contains("{q}") && hostOf(su).equals(host) && !su.equals(site.searchUrl)) {
                site.searchUrl = su;
                changed = true;
            }
            final WebView w = from;
            final boolean bad = !r.optString("fail").isEmpty();
            Runnable t = searcherTimeout.remove(w);
            if (t != null) ui.removeCallbacks(t);
            ui.postDelayed(() -> jobDone(w, bad), 200);
        } else if (fromSearch && r.optBoolean("done") && job != null) {
            // site-ul cautat s-a mutat pe alta adresa: raportul final vine de acolo
            final WebView w = from;
            final boolean bad = !r.optString("fail").isEmpty();
            Runnable t = searcherTimeout.remove(w);
            if (t != null) ui.removeCallbacks(t);
            ui.postDelayed(() -> jobDone(w, bad), 200);
        }
        if (changed) { scheduleSave(); schedulePush(); }
        // FreeDrama New: robotul citeste lista mare a site-ului (zeci de mii de filme): pagina primeste timp cat inca aduce filme
        if (fromCrawler && crawling && r.optBoolean("busy") && !r.optBoolean("done")) {
            // pagina mai primeste timp doar cat chiar avanseaza (FreeDrama: filme citite); blocata 3 minute: trecem mai departe
            JSONObject bf = r.optJSONObject("fd");
            long g = bf != null ? bf.optLong("g") : -1;
            if (g != busyG) { busyG = g; busyAt = System.currentTimeMillis(); }
            if (g < 0 || System.currentTimeMillis() - busyAt < 180_000) { ui.removeCallbacks(timeout); ui.postDelayed(timeout, 120_000); }
        }
        if (fromCrawler && crawling && r.optBoolean("done")) {
            ui.removeCallbacks(timeout);
            ui.postDelayed(timeout, 400);
        }
    }

    private static String baseOf(String host) {
        String[] p = host.split("\\.");
        return p.length <= 2 ? host : p[p.length - 2] + "." + p[p.length - 1];
    }

    /** Domeniile "de familie": cele de pornire + cele ale site-urilor care chiar au dat filme. */
    private Set<String> knownBases() {
        Set<String> b = new HashSet<>();
        for (String s : SEEDS) b.add(baseOf(hostOf(s)));
        for (Item it : items.values()) b.add(baseOf(it.host));
        return b;
    }

    /**
     * Mutarea unui site pe alta adresa e acceptata doar spre un domeniu cunoscut (ex. x.dramafren.org) sau printr-un
     * redirect al serverului. Altfel e de obicei o reclama care te trimite in alta parte (ex. llmsitoken.com).
     */
    boolean acceptMove(String toHost, boolean serverRedirect) {
        if (toHost == null || toHost.isEmpty()) return false;
        return serverRedirect || knownBases().contains(baseOf(toHost.toLowerCase()));
    }

    /** Scoate site-urile adaugate gresit dintr-o reclama: domeniu necunoscut, venite dintr-o "mutare", fara filme. */
    private void removeJunkSites() {
        Set<String> known = knownBases();
        List<String> junk = new ArrayList<>();
        for (Site s : sites.values()) {
            boolean fromMove = sites.containsKey(s.label); // la o mutare, eticheta e adresa site-ului vechi
            boolean hasItems = false;
            for (Item it : items.values()) if (it.host.equals(s.host)) { hasItems = true; break; }
            if (fromMove && !hasItems && !"ok".equals(s.status) && !known.contains(baseOf(s.host))) junk.add(s.host);
        }
        for (String h : junk) {
            sites.remove(h);
            for (Site s : sites.values()) if (("mutat:" + h).equals(s.status)) s.status = "";
        }
        if (!junk.isEmpty()) scheduleSave();
    }

    private boolean siteHasItems(String host) {
        for (Item it : items.values()) if (it.host.equals(host)) return true;
        return false;
    }

    /** Un site din lista s-a mutat singur pe alta adresa: o adaugam ca site (cu filmele ei). */
    void onMoved(String fromUrl, String toUrl) {
        String to = hostOf(toUrl);
        Site from = sites.get(hostOf(fromUrl == null ? "" : fromUrl));
        if (from != null && !from.host.equals(to) && !"ok".equals(from.status)) from.status = "mutat:" + to;
        if (to.isEmpty() || sites.containsKey(to)) { scheduleSave(); schedulePush(); return; }
        Site s = addSite(toUrl, from != null ? from.host : "", false);
        if (s != null) {
            s.url = toUrl;
            scheduleSave();
            schedulePush();
        }
    }

    // ------------------------------------------------------------------ robot

    private void enqueue(String url) {
        if (url == null || url.isEmpty() || !url.startsWith("http")) return;
        int hash = url.indexOf('#');
        if (hash > 0) url = url.substring(0, hash);
        if (visited.contains(url) || queue.contains(url)) return;
        String h = hostOf(url);
        Site s = sites.get(h);
        if (s == null || !s.on) return;
        int c = perHost.getOrDefault(h, 0);
        if (c >= MAX_PAGES_PER_HOST) return;
        perHost.put(h, c + 1);
        queue.add(url);
    }

    void startCrawl() {
        if (crawling) return;
        if (crawler == null) crawler = owner.createCrawler();
        crawling = true;
        queue.clear(); visited.clear(); perHost.clear(); reportedThisRun.clear();
        pagesDone = 0; newThisRun = 0;
        if ("freedrama.ai".equals(FAMILY)) { fdRun = true; fdSeen.clear(); fdInfo = null; } // „Caută filme” = toata lista
        for (Site s : sites.values()) if (s.on && s.api.isEmpty()) enqueue(s.url);
        refreshSources(false); // sursele oficiale (YouTube / Dailymotion) se actualizeaza odata cu "Cauta filme"
        next();
    }

    void stopCrawl() {
        if (!crawling) return;
        crawling = false;
        fdRun = false; fdSeen.clear(); // oprit de tine: nu scoatem nimic
        ui.removeCallbacks(timeout);
        if (crawler != null) crawler.loadUrl("about:blank");
        pushStatus("Oprit. " + newThisRun + " filme noi.");
    }

    private void next() {
        ui.removeCallbacks(timeout);
        if (!crawling) return;
        String url = queue.poll();
        if (url == null) {
            crawling = false;
            if (crawler != null) crawler.loadUrl("about:blank");
            // site-urile pornite de la care nu a venit nicio pagina: probabil cazute
            for (Site s : sites.values()) if (s.on && s.api.isEmpty() && s.status.isEmpty() && !reportedThisRun.contains(s.host)) s.status = "nr";
            scheduleSave();
            pushStatus(fdRun ? fdFinish() : "Gata: " + pagesDone + " pagini, " + newThisRun + " filme noi.");
            pushData(true);
            return;
        }
        visited.add(url);
        current = url;
        crawlPageAt = System.currentTimeMillis();
        pagesDone++;
        crawler.loadUrl(url);
        pushStatus(null);
        // o pagina are cel mult 2 minute (derulare + paginile API); verificarea Cloudflare intra aici
        ui.postDelayed(timeout, 120_000);
    }

    boolean isCrawling() { return crawling; }

    private void pushStatus(String text) {
        try {
            JSONObject o = new JSONObject();
            o.put("crawling", crawling);
            o.put("host", crawling ? hostOf(current) : "");
            o.put("done", pagesDone);
            o.put("left", queue.size());
            o.put("added", newThisRun);
            if (fdRun && fdInfo != null) { o.put("fdo", fdInfo.optInt("ao") + fdInfo.optInt("po")); o.put("fdt", fdInfo.optInt("a") + fdInfo.optInt("p")); }
            o.put("hashing", hashing);
            o.put("text", text == null ? "" : text);
            o.put("searching", searching);
            o.put("deep", deep);
            Job cur = searcherJob.isEmpty() ? null : searcherJob.values().iterator().next();
            o.put("sq", deep ? (cur != null ? cur.q : "") : searchQ);
            o.put("sdone", searchDone);
            o.put("stotal", searchTotal);
            o.put("sfound", searchFound);
            o.put("verifying", !verifyHost.isEmpty() || !verifyQueue.isEmpty());
            o.put("vhost", verifyHost);
            o.put("vdone", verifyDone);
            o.put("vtotal", verifyTotal);
            o.put("task", taskMode);
            o.put("tdone", taskDone);
            o.put("ttotal", taskTotal);
            o.put("tgood", nOk);
            o.put("tbad", nBad);
            o.put("tinc", nInc);
            owner.toCatalog("hub:status:" + o);
        } catch (Exception ignored) { }
    }

    // ------------------------------------------------------------------ amprenta posterelor

    private void hashMissing() {
        for (Item it : items.values()) if (it.hs == 0 || it.hs == 3) { it.hs = 0; queueHash(it); }
    }

    /** amprentele posterelor filmelor sterse de tine: aceeasi poza (pe orice site) nu se mai preia */
    final Set<Long> blockedHashes = new HashSet<>();
    /** site-urile sterse de tine: nu se mai adauga singure (din meniuri / redirecturi); le poti adauga tu din nou */
    final Set<String> blockedSites = new HashSet<>();
    boolean hashBlocked(long h) {
        if (blockedHashes.isEmpty()) return false;
        int bits = Long.bitCount(h);
        if (bits < 6 || bits > 58) return false; // poza goala / uniforma: nu spune nimic
        for (long b : blockedHashes) if (Long.bitCount(b ^ h) <= SAME_DIST) return true;
        return false;
    }

    private void queueHash(Item it) {
        if ("freedrama.ai".equals(FAMILY)) return; // FreeDrama New nu grupeaza dublurile: fara descarcarea a zeci de mii de postere
        if (it.hs != 0) return;
        it.hs = 3;
        hashing++;
        final String img = it.img, ref = "https://" + it.host + "/";
        hashPool.execute(() -> {
            long h = 0;
            boolean ok = false;
            try {
                h = dhash(download(img, ref));
                ok = true;
            } catch (Throwable ignored) { }
            final long fh = h;
            final boolean fok = ok;
            ui.post(() -> {
                hashing--;
                it.h = fh;
                it.hs = fok ? 1 : 2;
                if (fok && hashBlocked(fh)) items.remove(it.k); // poster al unui film sters de tine
                scheduleSave();
                schedulePush();
            });
        });
    }

    static byte[] download(String url, String referer) throws Exception {
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        c.setConnectTimeout(10000);
        c.setReadTimeout(15000);
        c.setInstanceFollowRedirects(true);
        c.setRequestProperty("User-Agent", UA);
        c.setRequestProperty("Accept", "image/avif,image/webp,image/*,*/*;q=0.8");
        if (referer != null) c.setRequestProperty("Referer", referer);
        try (InputStream in = c.getInputStream()) {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buf = new byte[16384];
            int n;
            while ((n = in.read(buf)) > 0) {
                out.write(buf, 0, n);
                if (out.size() > 6_000_000) throw new Exception("too big");
            }
            return out.toByteArray();
        } finally {
            c.disconnect();
        }
    }

    /** dHash pe 64 de biti: acelasi poster (alta marime, alta compresie) da aproape aceeasi amprenta. */
    static long dhash(byte[] data) throws Exception {
        BitmapFactory.Options o = new BitmapFactory.Options();
        o.inJustDecodeBounds = true;
        BitmapFactory.decodeByteArray(data, 0, data.length, o);
        if (o.outWidth <= 0) throw new Exception("not an image");
        int sample = 1;
        while (o.outWidth / (sample * 2) >= 64 && o.outHeight / (sample * 2) >= 64) sample *= 2;
        BitmapFactory.Options o2 = new BitmapFactory.Options();
        o2.inSampleSize = sample;
        Bitmap b = BitmapFactory.decodeByteArray(data, 0, data.length, o2);
        if (b == null) throw new Exception("decode");
        Bitmap s = Bitmap.createScaledBitmap(b, 9, 8, true);
        long h = 0;
        int bit = 0;
        for (int y = 0; y < 8; y++) {
            for (int x = 0; x < 8; x++) {
                if (gray(s.getPixel(x, y)) > gray(s.getPixel(x + 1, y))) h |= 1L << bit;
                bit++;
            }
        }
        if (s != b) s.recycle();
        b.recycle();
        return h;
    }

    private static int gray(int p) {
        return (((p >> 16) & 0xff) * 299 + ((p >> 8) & 0xff) * 587 + (p & 0xff) * 114) / 1000;
    }

    // ------------------------------------------------------------------ grupare + lista pentru ecran

    private static int find(int[] parent, int x) {
        while (parent[x] != x) { parent[x] = parent[parent[x]]; x = parent[x]; }
        return x;
    }

    private static void union(int[] parent, int a, int b) {
        a = find(parent, a); b = find(parent, b);
        if (a != b) parent[b] = a;
    }

    /** Posterele identice (dupa amprenta sau aceeasi adresa de imagine) intr-un singur film. */
    private static JSONArray buildGroups(List<Item> list, Map<String, Site> sites) {
        int n = list.size();
        int[] parent = new int[n];
        for (int i = 0; i < n; i++) parent[i] = i;
        Map<String, Integer> byImg = new HashMap<>();
        @SuppressWarnings("unchecked")
        Map<Integer, List<Integer>>[] bands = new HashMap[8];
        for (int b = 0; b < 8; b++) bands[b] = new HashMap<>();
        boolean keepDup = "freedrama.ai".equals(FAMILY); // FreeDrama New: fiecare film de pe site ramane separat, si dublurile
        for (int i = 0; i < n && !keepDup; i++) {
            Item it = list.get(i);
            String path = it.n;
            Integer prev = byImg.put(path, i);
            if (prev != null) union(parent, prev, i);
            if (it.hs != 1) continue;
            int bits = Long.bitCount(it.h);
            if (bits < 6 || bits > 58) continue; // imagine goala/uniforma: nu o comparam
            // cu cel mult 5 diferente din 8 benzi de 8 biti, macar 3 benzi sunt identice: ajunge una
            for (int b = 0; b < 8; b++) {
                int key = (int) ((it.h >>> (b * 8)) & 0xff);
                List<Integer> bucket = bands[b].get(key);
                if (bucket == null) { bucket = new ArrayList<>(); bands[b].put(key, bucket); }
                for (int j = Math.max(0, bucket.size() - 400); j < bucket.size(); j++) {
                    int other = bucket.get(j);
                    if (Long.bitCount(list.get(other).h ^ it.h) <= SAME_DIST) union(parent, other, i);
                }
                bucket.add(i);
            }
        }
        Map<Integer, List<Item>> groups = new LinkedHashMap<>();
        for (int i = 0; i < n; i++) {
            int r = find(parent, i);
            List<Item> g = groups.get(r);
            if (g == null) { g = new ArrayList<>(); groups.put(r, g); }
            g.add(list.get(i));
        }
        for (Site s : sites.values()) s.count = 0;
        JSONArray out = new JSONArray();
        for (List<Item> g : groups.values()) {
            Item best = null;
            long first = Long.MAX_VALUE;
            for (Item it : g) {
                Site s = sites.get(it.host);
                if (s != null) s.count++;
                if (s != null && !s.on) continue;
                first = Math.min(first, it.t);
                if (best == null || rank(it) > rank(best) || (rank(it) == rank(best) && (it.eps > best.eps
                        || (it.eps == best.eps && !it.href.isEmpty() && best.href.isEmpty())))) best = it;
            }
            if (best == null) continue;
            try {
                JSONObject o = new JSONObject();
                o.put("k", best.k);
                o.put("ti", best.title);
                o.put("im", best.img);
                o.put("ep", best.eps);
                o.put("ho", best.host);
                Site bs = sites.get(best.host);
                if (bs != null && !bs.api.isEmpty()) o.put("hl", bs.label);
                o.put("t", first);
                JSONArray ks = new JSONArray();
                if (best.hs == 1) ks.put("h" + Long.toHexString(best.h));
                JSONArray alts = new JSONArray();
                for (Item it : g) {
                    ks.put(it.k);
                    if (it == best) continue;
                    Site s = sites.get(it.host);
                    if (s != null && !s.on) continue;
                    alts.put(new JSONArray().put(it.k).put(it.host).put(it.eps).put(it.title));
                }
                o.put("ks", ks);
                if (best.bad) o.put("bd", 1);
                if (best.chk != 0) { o.put("ck", best.chk); if (!best.chkWhy.isEmpty()) o.put("cw", best.chkWhy); }
                if (best.href.isEmpty() && best.oc.isEmpty()) o.put("nl", 1); // doar poza: nu are link de deschis
                StringBuilder tg = new StringBuilder();
                for (Item it : g) for (String t : it.tags.split("\\|")) if (!t.isEmpty() && tg.indexOf(t) < 0 && tg.length() < 300) tg.append(tg.length() > 0 ? "|" : "").append(t);
                if (tg.length() > 0) o.put("tg", tg.toString());
                if (alts.length() > 0) o.put("al", alts);
                out.put(o);
            } catch (Exception ignored) { }
        }
        return out;
    }

    /** varianta care merge e aleasa prima; cele stricate / incomplete ultimele */
    private static int rank(Item it) { return it.bad || it.chk == 2 || it.chk == 3 ? 0 : it.chk == 1 ? 2 : 1; }

    private static JSONArray sitesJson(Map<String, Site> sites) {
        JSONArray a = new JSONArray();
        for (Site s : sites.values()) {
            try {
                a.put(new JSONObject().put("host", s.host).put("url", s.url).put("label", s.label)
                        .put("on", s.on).put("n", s.count).put("st", s.status).put("api", s.api));
            } catch (Exception ignored) { }
        }
        return a;
    }

    private long lastPush = 0, fdStatusAt = 0, busyG = -2, busyAt = 0;

    private void schedulePush() {
        ui.removeCallbacks(push);
        // cat lucreaza robotul, lista se reimprospateaza rar (sa poti derula linistit)
        // cu multe filme, fiecare reimprospatare costa (toata lista trimisa paginii): mai rar
        long big = items.size() > 5000 ? 2 : 1;
        long wait = Math.max(800, (searching ? (deep ? 15000 : 2500) : crawling ? 15000 * big : 3000) - (System.currentTimeMillis() - lastPush));
        ui.postDelayed(push, wait);
    }

    private final ExecutorService grouper = Executors.newSingleThreadExecutor();
    private boolean grouping = false, regroup = false;

    /** Lista pentru ecran se calculeaza in fundal (nu blocheaza aplicatia cand sunt multe filme). */
    void pushData(boolean statusToo) {
        ui.removeCallbacks(push);
        lastPush = System.currentTimeMillis();
        if (grouping) { regroup = true; return; }
        grouping = true;
        final List<Item> list = new ArrayList<>(items.values());
        final Map<String, Site> ss = new LinkedHashMap<>(sites);
        final List<String> hits = new ArrayList<>(searchHits);
        final String hq = hitsQ;
        final int total = list.size();
        grouper.execute(() -> {
            String msg = null;
            try {
                JSONObject o = new JSONObject();
                o.put("groups", buildGroups(list, ss));
                o.put("sites", sitesJson(ss));
                o.put("items", total);
                o.put("hq", hq);
                o.put("hits", new JSONArray(hits));
                msg = "hub:data:" + o;
            } catch (Throwable ignored) { }
            final String m = msg;
            ui.post(() -> {
                grouping = false;
                if (m != null) owner.toCatalog(m);
                if (m != null && statusToo) pushProgress();
                pushStatus(null);
                if (regroup) { regroup = false; schedulePush(); }
            });
        });
    }

    // ------------------------------------------------------------------ comenzi din lista

    void onCommand(String cmd) {
        if (cmd.equals("get")) {
            pushData(true);
        } else if (cmd.startsWith("search:")) {
            search(cmd.substring(7));
        } else if (cmd.equals("deep")) {
            deepSearch(false);
        } else if (cmd.equals("deepromance")) {
            deepSearch(true);
        } else if (cmd.equals("searchstop")) {
            stopSearch();
        } else if (cmd.equals("crawl")) {
            startCrawl();
        } else if (cmd.equals("stop")) {
            stopCrawl();
        } else if (cmd.startsWith("open:")) {
            if (searching) stopSearch(); // filmul se deschide mai repede fara paginile ascunse de cautare
            open(cmd.substring(5));
        } else if (cmd.equals("sitesall:on") || cmd.equals("sitesall:off")) {
            boolean on = cmd.endsWith(":on");
            int n = 0;
            for (Site s : sites.values()) if (s.api.isEmpty() && s.on != on) { s.on = on; n++; }
            owner.toast(on ? "Am pornit " + n + " site-uri." : "Am oprit " + n + " site-uri. Filmele lor rămân salvate.");
            scheduleSave();
            pushData(false);
        } else if (cmd.startsWith("site:")) {
            String[] p = cmd.split(":", 3);
            if (p.length < 3) return;
            Site s = sites.get(p[2]);
            if (s == null) return;
            if (p[1].equals("on")) s.on = true;
            else if (p[1].equals("off")) s.on = false;
            else if (p[1].equals("open")) { owner.openUrl(s.url, null); return; }
            else if (p[1].equals("del")) {
                blockedSites.add(s.host);
                sites.remove(s.host);
                // nu mai cautam / citim nimic de pe el (cautarea adanca nu mai trece prin el)
                int before = searchQueue.size();
                searchQueue.removeIf(j -> j.site.host.equals(s.host));
                retryQueue.removeIf(j -> j.site.host.equals(s.host));
                searchTotal -= before - searchQueue.size();
                queue.removeIf(u -> s.host.equals(hostOf(u)));
                items.values().removeIf(it -> it.host.equals(s.host));
            }
            scheduleSave();
            pushData(false);
        } else if (cmd.startsWith("addsite:")) {
            blockedSites.remove(hostOf(cmd.substring(8).trim().startsWith("http") ? cmd.substring(8).trim() : "https://" + cmd.substring(8).trim()));
            String url = cmd.substring(8).trim();
            if (!url.startsWith("http")) url = "https://" + url;
            Site s = addSite(url, "", false);
            if (s != null) { s.on = true; owner.toast("Site adăugat: " + s.host); }
            scheduleSave();
            pushData(false);
        } else if (cmd.equals("diag")) {
            owner.copyText(APP + " diagnostic", diagText());
            owner.toast("Diagnosticul e copiat. Lipește-l în chat.");
        } else if (cmd.equals("verify")) {
            startSiteCheck();
        } else if (cmd.equals("verifycf")) {
            // deschide pe rand (vizibil) site-urile care cer verificare manuala
            List<String> l = new ArrayList<>();
            for (Site s : sites.values()) if (s.on && s.api.isEmpty() && "cf".equals(s.status)) l.add(s.host);
            if (l.isEmpty()) owner.toast("Niciun site nu cere verificare acum.");
            else if (!busy()) startVisibleVerify(l);
        } else if (cmd.equals("verifystop")) {
            stopVerify();
            owner.toast("Am oprit verificarea site-urilor.");
        } else if (cmd.equals("discover")) {
            startDiscover();
        } else if (cmd.startsWith("checkfilms:")) {
            try { startFilmCheck(new JSONArray(cmd.substring(11)), false); } catch (Exception ignored) { }
        } else if (cmd.startsWith("recheckfilms:")) {
            // reverificare ceruta de tine (ex. sectiunea Incomplete): si filmele verificate de curand
            try { startFilmCheck(new JSONArray(cmd.substring(13)), true); } catch (Exception ignored) { }
        } else if (cmd.startsWith("setok:")) {
            // "Repune in lista": filmul e bun (hotarat de tine)
            try {
                JSONArray ks = new JSONArray(cmd.substring(6));
                for (int i = 0; i < ks.length(); i++) {
                    Item it = items.get(ks.optString(i));
                    if (it != null) { it.chk = 1; it.chkAt = System.currentTimeMillis(); it.chkWhy = "repus de tine"; it.bad = false; }
                }
            } catch (Exception ignored) { }
            scheduleSave();
            pushData(false);
        } else if (cmd.startsWith("block:") || cmd.startsWith("unblock:")) {
            // filmele sterse de tine (asiatice: dupa titlu + chei; dubluri: cheile copiilor) nu se mai preiau la cautari
            boolean add = cmd.startsWith("block:");
            try {
                JSONObject b = new JSONObject(cmd.substring(add ? 6 : 8));
                JSONArray ks = b.optJSONArray("k"), ts = b.optJSONArray("t"), hs = b.optJSONArray("h");
                for (int i = 0; hs != null && i < hs.length(); i++) {
                    try { long hv = Long.parseUnsignedLong(hs.optString(i), 16); if (add) blockedHashes.add(hv); else blockedHashes.remove(hv); } catch (Exception ignored) { }
                }
                for (int i = 0; ks != null && i < ks.length(); i++) { String k = ks.optString(i); if (add) blockedKeys.add(k); else blockedKeys.remove(k); }
                for (int i = 0; ts != null && i < ts.length(); i++) { String t = blockTitle(ts.optString(i)); if (t.isEmpty()) continue; if (add) blockedTitles.add(t); else blockedTitles.remove(t); }
                if (add) items.values().removeIf(it -> blockedKeys.contains(it.k) || blockedTitles.contains(blockTitle(it.title)) || (it.hs == 1 && hashBlocked(it.h)));
            } catch (Exception ignored) { }
            scheduleSave();
            pushData(false);
        } else if (cmd.equals("pg")) {
            pushProgress();
        } else if (cmd.startsWith("resume:")) {
            if (searching) stopSearch();
            resume(cmd.substring(7));
        } else if (cmd.startsWith("pgdel:")) {
            prog.remove(cmd.substring(6));
            scheduleSave();
            pushProgress();
        } else if (cmd.startsWith("idlecheck:")) {
            // pornit de lista: doar cand telefonul e la incarcat si pe Wi-Fi (nu consuma baterie / date mobile)
            if (!busy() && owner.canWorkHard()) {
                try {
                    JSONArray ks = new JSONArray(cmd.substring(10));
                    if (ks.length() > 0) { owner.toast("Telefonul e la încărcat, pe Wi-Fi: verific în fundal filmele neverificate."); startFilmCheck(ks, false); }
                } catch (Exception ignored) { }
            }
        } else if (cmd.startsWith("backup:")) {
            backup(cmd.substring(7));
        } else if (cmd.startsWith("restore:")) {
            restore(cmd.substring(8));
        } else if (cmd.startsWith("ytkey:")) {
            ytKey = cmd.substring(6).trim();
            scheduleSave();
            owner.toast(ytKey.isEmpty() ? "Cheia YouTube a fost ștearsă." : "Cheia YouTube e salvată.");
            pushSources();
        } else if (cmd.startsWith("src:find:")) {
            findSources(cmd.substring(9).trim());
        } else if (cmd.startsWith("src:add:")) {
            try { addSource(new JSONObject(cmd.substring(8))); } catch (Exception ignored) { }
        } else if (cmd.startsWith("src:delall:")) {
            // sterge toate sursele de un fel (dm = Dailymotion, yt = YouTube), cu filmele lor
            String type = cmd.substring(11);
            List<String> del = new ArrayList<>();
            for (Site s : sites.values()) if (type.equals(s.api)) del.add(s.host);
            for (String h : del) removeSite(h);
            owner.toast(del.isEmpty() ? "Nu ai nicio sursă de acest fel." : "Am șters " + del.size() + " surse " + (type.equals("dm") ? "Dailymotion" : "YouTube") + ", cu filmele lor.");
            scheduleSave();
            pushData(false);
            pushSources();
        } else if (cmd.equals("src:refresh")) {
            refreshSources(true);
        } else if (cmd.equals("src:get")) {
            pushSources();
        } else if (cmd.equals("taskstop")) {
            stopTasks(true);
        } else if (cmd.equals("clear") || cmd.startsWith("clear:")) {
            // filmele de la "De vazut" / "Vazute" (cheile trimise de lista) raman
            Set<String> keep = new HashSet<>();
            if (cmd.startsWith("clear:")) {
                try {
                    JSONArray a = new JSONArray(cmd.substring(6));
                    for (int i = 0; i < a.length(); i++) keep.add(a.optString(i));
                } catch (Exception ignored) { }
            }
            items.values().removeIf(it -> !keep.contains(it.k));
            scheduleSave();
            pushData(false);
        }
    }

    // ------------------------------------------------------------------ verifica toate site-urile

    /** Deschide vizibil, o singura data fiecare, site-urile care cer verificarea Cloudflare (bifezi tu casuta). */
    private void startVisibleVerify(List<String> hosts) {
        stopVerify();
        verifyQueue.addAll(hosts);
        verifyTotal = verifyQueue.size();
        verifyDone = 0;
        if (verifyTotal == 0) return;
        owner.toast(verifyTotal + " site-uri cer verificare. Le deschid pe rând: bifează căsuța când apare; trec singur la următorul.");
        verifyOpenNext();
    }

    private void verifyOpenNext() {
        ui.removeCallbacks(verifyTimeout);
        String h = verifyQueue.poll();
        Site s = h == null ? null : sites.get(h);
        if (h != null && s == null) { verifyDone++; verifyOpenNext(); return; }
        if (s == null) {
            verifyHost = "";
            owner.toast("Gata: am trecut prin toate cele " + verifyTotal + " site-uri.");
            pushStatus(null);
            pushData(false);
            return;
        }
        verifyHost = h;
        owner.openUrl(s.url, null);
        ui.postDelayed(verifyTimeout, 45_000);
        pushStatus(null);
    }

    /** Site-ul h s-a deschis (ok) sau n-a raspuns in 60 s: inchidem pagina lui si trecem mai departe. */
    private void verifyNext(String h, boolean ok) {
        if (h.isEmpty() || !h.equals(verifyHost)) return;
        ui.removeCallbacks(verifyTimeout);
        verifyHost = "";
        verifyDone++;
        if (!ok) owner.toast(h + " nu a trecut verificarea în 45 de secunde. Trec la următorul.");
        owner.closeTop();
        ui.postDelayed(this::verifyOpenNext, 500);
    }

    // ------------------------------------------------------------------ verificari in pagini ascunse
    // "films": verifica filmele (episodul 1 si ultimul pornesc, fara episoade blocate)
    // "sites": verifica site-urile (merge / cere Cloudflare / cazut); cele cazute de doua ori se sterg
    // "discover": citeste meniurile site-urilor care merg si pastreaza doar site-urile noi care chiar au filme

    private static class Task {
        final String kind; // "film", "site", "home"
        final Item it; final Site site;
        String tok = ""; boolean cfSeen;
        Task(String kind, Item it, Site site) { this.kind = kind; this.it = it; this.site = site; }
    }

    private static final long RECHECK_MS = 3L * 24 * 3600 * 1000; // un film verificat se reverifica dupa 3 zile
    private final List<WebView> workers = new ArrayList<>();
    private final Map<WebView, Task> workerTask = new HashMap<>();
    private final Map<WebView, Runnable> workerTimeout = new HashMap<>();
    private final ArrayDeque<Task> tasks = new ArrayDeque<>();
    private String taskMode = "";
    private int taskTotal = 0, taskDone = 0, nOk = 0, nBad = 0, nInc = 0, discoverPhase = 0;
    private final Map<String, Integer> siteFails = new HashMap<>();
    private final List<String> cfSites = new ArrayList<>(), deadSites = new ArrayList<>(), revived = new ArrayList<>();
    private final Set<String> newSites = new HashSet<>();
    private final List<String> keptNew = new ArrayList<>();

    /** lucreaza ceva in fundal (cautare, robot, verificare) */
    boolean isWorking() { return crawling || searching || !taskMode.isEmpty() || !verifyHost.isEmpty() || !verifyQueue.isEmpty(); }

    private boolean busy() {
        if (taskMode.isEmpty() && verifyHost.isEmpty() && verifyQueue.isEmpty()) return false;
        owner.toast("O verificare rulează deja. Atinge bara de stare ca s-o oprești.");
        return true;
    }

    /**
     * Cate verificari deodata: filmele pana la 4 pe telefoanele puternice (sau la incarcat + Wi-Fi),
     * 2 pe cele slabe si cat timp te uiti la un film (sa nu sacadeze); site-urile 2.
     */
    private int taskParallel(String mode) {
        if (!mode.equals("films")) return 2;
        int p = owner.power();
        if (p >= 5 || (p >= 3 && owner.canWorkHard())) return 4;
        return p >= 3 ? 3 : 2;
    }

    private void startTasks(String mode) {
        taskMode = mode;
        taskTotal = tasks.size();
        taskDone = 0; nOk = 0; nBad = 0; nInc = 0;
        int n = Math.min(taskParallel(mode), tasks.size());
        while (workers.size() < n) workers.add(owner.createChecker());
        for (WebView w : new ArrayList<>(workers)) nextTask(w);
        pushStatus(null);
    }

    private void nextTask(WebView w) {
        Runnable old = workerTimeout.remove(w);
        if (old != null) ui.removeCallbacks(old);
        workerTask.remove(w);
        if (taskMode.isEmpty()) return;
        Task t = tasks.poll();
        if (t == null) {
            if (workerTask.isEmpty()) onTasksDrained();
            return;
        }
        t.tok = Long.toString(System.nanoTime(), 36);
        workerTask.put(w, t);
        String js = null, url = "about:blank";
        try {
            if (t.kind.equals("film")) {
                js = "window.__dfCheck=" + new JSONObject().put("tok", t.tok).put("mode", "film").put("eps", t.it.eps) + ";";
                if (!t.it.href.isEmpty()) url = t.it.href;
                else {
                    js += "window.__dfOpen=" + new JSONObject().put("tok", t.tok).put("key", t.it.n).put("title", t.it.title).put("oc", t.it.oc) + ";";
                    url = t.it.page.isEmpty() ? "https://" + t.it.host + "/" : t.it.page;
                }
            } else {
                js = "window.__dfCheck=" + new JSONObject().put("tok", t.tok).put("mode", "site") + ";";
                url = t.site.url;
            }
        } catch (Exception ignored) { }
        owner.loadWith(w, js, url);
        final Task ft = t;
        Runnable to = () -> onTaskResult(w, ft, null);
        workerTimeout.put(w, to);
        ui.postDelayed(to, t.kind.equals("film") ? 55_000 : 30_000);
        pushStatus(null);
    }

    /** Rezultatul trimis de agg.js din pagina ascunsa ("hub:check:"). */
    void onCheck(WebView from, String json) {
        Task t = workerTask.get(from);
        if (t == null) return;
        JSONObject r;
        try { r = new JSONObject(json); } catch (Exception e) { return; }
        if (!t.tok.equals(r.optString("tok"))) return;
        if (!t.kind.equals("film") && r.optBoolean("cf") && !t.cfSeen) {
            // verificarea Cloudflare trece adesea singura in cateva secunde: asteptam raportul paginii urmatoare
            t.cfSeen = true;
            return;
        }
        onTaskResult(from, t, r);
    }

    private void onTaskResult(WebView w, Task t, JSONObject r) {
        if (workerTask.get(w) != t) return;
        taskDone++;
        long now = System.currentTimeMillis();
        if (t.kind.equals("film")) {
            Item it = t.it;
            String res = r == null ? "bad" : r.optString("res", "bad");
            it.chk = res.equals("ok") ? 1 : res.equals("inc") ? 3 : 2;
            it.chkWhy = r == null ? "nu s-a încărcat în 70 s" : r.optString("why");
            it.chkAt = now;
            if (it.chk == 1) nOk++; else if (it.chk == 3) nInc++; else nBad++;
            if (it.chk != 1) {
                // aceeasi drama pe alt site: o verificam imediat (poate acolo merge)
                for (Item a : sameDrama(it)) {
                    if (a.chk == 1 || (a.chk != 0 && now - a.chkAt < RECHECK_MS) || queued(a)) continue;
                    tasks.addFirst(new Task("film", a, null));
                    taskTotal++;
                    break;
                }
            }
            scheduleSave();
            schedulePush();
        } else {
            // fara raspuns: daca site-ul ceruse deja verificare Cloudflare, il tratam tot asa (nu il scoatem din lista)
            boolean cf = r == null ? (t.cfSeen || "cf".equals(t.site.status)) : r.optBoolean("cf");
            boolean err = r == null ? !cf : r.optBoolean("err");
            onSiteResult(t, cf, err, r == null ? 0 : r.optInt("cards"));
        }
        nextTask(w);
    }

    private boolean queued(Item it) {
        for (Task t : tasks) if (t.it == it) return true;
        for (Task t : workerTask.values()) if (t.it == it) return true;
        return false;
    }

    private void onSiteResult(Task t, boolean cf, boolean err, int cards) {
        Site s = t.site;
        if (!sites.containsKey(s.host)) return;
        if (t.kind.equals("home")) return; // "site-uri noi": pagina principala doar ca sa citim meniul
        boolean isNew = taskMode.equals("discover");
        if (cf) {
            s.status = "cf";
            if (isNew) keptNew.add(s.host + " (cere verificare)"); else cfSites.add(s.host);
        } else if (err) {
            int f = siteFails.getOrDefault(s.host, 0) + 1;
            siteFails.put(s.host, f);
            if (f < 2) { tasks.addLast(new Task("site", null, s)); taskTotal++; } // a doua incercare, la final
            else { s.status = "nr"; deadSites.add(s.host); nBad++; }
        } else if (isNew && cards == 0) {
            deadSites.add(s.host); // site nou fara filme: nu-l pastram
        } else {
            if (!s.on && "nr".equals(s.status) && !isNew) { s.on = true; revived.add(s.host); } // cazut mai demult, acum merge
            s.status = cards > 0 || siteHasItems(s.host) ? "ok" : "gol";
            nOk++;
            if (isNew) keptNew.add(s.host);
        }
        scheduleSave();
        schedulePush();
    }

    private static boolean isSeed(String host) {
        for (String u : SEEDS) if (hostOf(u).equals(host)) return true;
        return false;
    }

    private void removeSite(String host) {
        sites.remove(host);
        items.values().removeIf(it -> it.host.equals(host));
    }

    private void onTasksDrained() {
        String mode = taskMode;
        if (mode.equals("discover") && discoverPhase == 1) {
            // a doua etapa: verificam fiecare site nou gasit in meniuri
            discoverPhase = 2;
            // site-urile noi din meniuri + cele adaugate mai demult din meniuri, dar niciodata confirmate (fara filme)
            for (Site s : sites.values())
                if (s.api.isEmpty() && !isSeed(s.host) && !siteHasItems(s.host) && (newSites.contains(s.host) || s.status.isEmpty() || "nr".equals(s.status) || "gol".equals(s.status))) {
                    newSites.add(s.host);
                    tasks.add(new Task("site", null, s));
                }
            if (!tasks.isEmpty()) {
                taskTotal += tasks.size();
                int n = Math.min(2, tasks.size());
                while (workers.size() < n) workers.add(owner.createChecker());
                for (WebView w : new ArrayList<>(workers)) if (!workerTask.containsKey(w)) nextTask(w);
                return;
            }
        }
        stopTasks(false);
        if (mode.equals("films")) {
            owner.toast("Verificare gata: " + nOk + " merg, " + nInc + " incomplete, " + nBad + " nu merg.");
            owner.notifyDone("Verificarea filmelor e gata: " + nOk + " merg, " + nInc + " incomplete, " + nBad + " nu merg.");
        } else if (mode.equals("sites")) {
            // site cazut: il oprim (filmele lui raman salvate, doar nu se vad); daca isi revine, il pornim la loc
            List<String> removed = new ArrayList<>();
            for (String h : deadSites) { Site s = sites.get(h); if (s != null) { s.on = false; s.status = "nr"; } removed.add(h); }
            String msg = nOk + " site-uri merg.";
            if (!revived.isEmpty()) msg += " Și-au revenit (pornite la loc): " + String.join(", ", revived) + ".";
            if (!removed.isEmpty()) msg += " Căzute, oprite (filmele lor rămân salvate): " + String.join(", ", removed) + ".";
            if (!cfSites.isEmpty()) msg += " " + cfSites.size() + " cer verificare manuală: sunt la finalul listei de site-uri.";
            owner.toast(msg);
            owner.notifyDone("Verificarea site-urilor e gata. " + msg);
            // site-urile care cer verificare manuala nu se deschid singure: le afisam la final, le deschizi tu
            if (!cfSites.isEmpty()) owner.toCatalog("hub:cflist:" + new JSONArray(cfSites));
        } else if (mode.equals("discover")) {
            for (String h : deadSites) if (newSites.contains(h)) removeSite(h);
            owner.toast(keptNew.isEmpty() ? "Niciun site nou cu filme." : "Site-uri noi adăugate: " + String.join(", ", keptNew) + ".");
        }
        scheduleSave();
        pushData(true);
    }

    /** Opreste verificarea in curs (byUser: ai atins bara de stare). */
    private void stopTasks(boolean byUser) {
        String was = taskMode;
        taskMode = "";
        tasks.clear();
        for (Runnable r : workerTimeout.values()) ui.removeCallbacks(r);
        workerTimeout.clear();
        workerTask.clear();
        for (WebView w : workers) owner.destroyHidden(w);
        workers.clear();
        if (byUser && !was.isEmpty()) { owner.toast("Verificare oprită."); scheduleSave(); pushData(true); }
        pushStatus(null);
    }

    private void startSiteCheck() {
        if (busy()) return;
        tasks.clear(); siteFails.clear(); cfSites.clear(); deadSites.clear(); revived.clear();
        for (Site s : sites.values())
            if (s.api.isEmpty() && !s.status.startsWith("mutat:") && (s.on || "nr".equals(s.status))) tasks.add(new Task("site", null, s));
        if (tasks.isEmpty()) { owner.toast("Niciun site pornit."); return; }
        owner.toast("Verific " + tasks.size() + " site-uri în fundal. Cele căzute le scot din listă; cele cu verificare Cloudflare le deschid la final.");
        startTasks("sites");
    }

    private void startDiscover() {
        if (busy()) return;
        tasks.clear(); newSites.clear(); keptNew.clear(); deadSites.clear(); siteFails.clear();
        discoverPhase = 1;
        for (Site s : sites.values())
            if (s.on && s.api.isEmpty() && !s.status.startsWith("mutat:") && ("ok".equals(s.status) || siteHasItems(s.host))) tasks.add(new Task("home", null, s));
        if (tasks.isEmpty()) { owner.toast("Niciun site care merge, din care să citesc meniurile."); return; }
        owner.toast("Caut site-uri noi în meniurile celor " + tasks.size() + " site-uri care merg…");
        startTasks("discover");
    }

    /** keys: cheile filmelor (in ordinea in care le vrei verificate). */
    private void startFilmCheck(JSONArray keys, boolean force) {
        if (busy()) return;
        tasks.clear();
        long now = System.currentTimeMillis();
        for (int i = 0; i < keys.length(); i++) {
            Item it = items.get(keys.optString(i));
            if (it == null || (!force && it.chk != 0 && now - it.chkAt < RECHECK_MS)) continue;
            Site src = sites.get(it.host);
            if (src != null && !src.api.isEmpty()) continue; // sursa oficiala: merge (playerul YouTube / Dailymotion)
            tasks.add(new Task("film", it, null));
        }
        if (tasks.isEmpty()) { owner.toast("Filmele de aici sunt deja verificate."); return; }
        startTasks("films");
    }

    private void stopVerify() {
        verifyQueue.clear();
        ui.removeCallbacks(verifyTimeout);
        verifyHost = "";
        pushStatus(null);
    }

    // ------------------------------------------------------------------ surse oficiale (YouTube / Dailymotion)
    // Canalele oficiale ale studiourilor: fiecare playlist = un serial; plus filmele complete ("Full Movie").
    // Canalul il alegi tu din rezultatele cautarii (abonati, verificat), aplicatia nu presupune nimic.

    private String ytKey = "";
    /** filmele sterse de tine: cheile (site|film) si titlurile (asiatice) care nu se mai preiau */
    private final Set<String> blockedKeys = new HashSet<>(), blockedTitles = new HashSet<>();

    /** titlul pentru lista de blocate: doar litere mici si cifre (la fel ca in lista din aplicatie) */
    static String blockTitle(String t) {
        String s = java.text.Normalizer.normalize(t == null ? "" : t.toLowerCase(), java.text.Normalizer.Form.NFD).replaceAll("\\p{M}+", "");
        return s.replaceAll("[^a-z0-9]+", " ").trim();
    }
    private final ExecutorService net = Executors.newFixedThreadPool(2);
    private boolean importing = false;

    private static JSONObject getJson(String url) throws Exception {
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        c.setConnectTimeout(10000);
        c.setReadTimeout(20000);
        c.setRequestProperty("User-Agent", UA);
        c.setRequestProperty("Accept", "application/json");
        int code = c.getResponseCode();
        InputStream in = code >= 400 ? c.getErrorStream() : c.getInputStream();
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        if (in != null) try (InputStream i = in) {
            byte[] buf = new byte[16384];
            int n;
            while ((n = i.read(buf)) > 0) out.write(buf, 0, n);
        }
        c.disconnect();
        JSONObject o = new JSONObject(out.size() == 0 ? "{}" : out.toString(StandardCharsets.UTF_8.name()));
        if (code >= 400) {
            JSONObject e = o.optJSONObject("error");
            throw new Exception(e != null ? e.optString("message", "eroare " + code) : "eroare " + code);
        }
        return o;
    }

    private static String enc(String s) {
        try { return java.net.URLEncoder.encode(s, "UTF-8"); } catch (Exception e) { return s; }
    }

    private void pushSources() {
        try {
            JSONObject o = new JSONObject().put("hasKey", !ytKey.isEmpty());
            JSONArray a = new JSONArray();
            for (Site s : sites.values()) if (!s.api.isEmpty()) a.put(new JSONObject().put("host", s.host).put("label", s.label).put("n", s.count).put("on", s.on));
            o.put("list", a);
            owner.toCatalog("hub:srcs:" + o);
        } catch (Exception ignored) { }
    }

    /** Cauta canale: pe YouTube (daca ai pus cheia API) si pe Dailymotion. Rezultatele le alegi tu. */
    private void findSources(String q) {
        if (q.length() < 2) return;
        final String key = ytKey;
        owner.toast("Caut canalele „" + q + "”…");
        net.execute(() -> {
            JSONArray res = new JSONArray();
            String err = "";
            if (!key.isEmpty()) {
                try {
                    JSONObject r = getJson("https://www.googleapis.com/youtube/v3/search?part=snippet&type=channel&maxResults=8&q=" + enc(q) + "&key=" + enc(key));
                    JSONArray it = r.optJSONArray("items");
                    StringBuilder ids = new StringBuilder();
                    for (int i = 0; it != null && i < it.length(); i++) {
                        String id = it.getJSONObject(i).optJSONObject("id").optString("channelId");
                        if (!id.isEmpty()) ids.append(ids.length() > 0 ? "," : "").append(id);
                    }
                    if (ids.length() > 0) {
                        JSONObject ch = getJson("https://www.googleapis.com/youtube/v3/channels?part=snippet,statistics&id=" + ids + "&key=" + enc(key));
                        JSONArray ci = ch.optJSONArray("items");
                        for (int i = 0; ci != null && i < ci.length(); i++) {
                            JSONObject c = ci.getJSONObject(i), sn = c.optJSONObject("snippet"), st = c.optJSONObject("statistics");
                            JSONObject th = sn.optJSONObject("thumbnails");
                            res.put(new JSONObject().put("type", "yt").put("id", c.optString("id")).put("title", sn.optString("title"))
                                    .put("handle", sn.optString("customUrl")).put("subs", st == null ? 0 : st.optLong("subscriberCount"))
                                    .put("videos", st == null ? 0 : st.optLong("videoCount"))
                                    .put("thumb", th != null && th.optJSONObject("default") != null ? th.optJSONObject("default").optString("url") : ""));
                        }
                    }
                } catch (Exception e) { err = "YouTube: " + e.getMessage(); }
            }
            try {
                JSONObject r = getJson("https://api.dailymotion.com/users?search=" + enc(q) + "&limit=8&fields=id,screenname,username,avatar_120_url,videos_total,followers_total,verified");
                JSONArray l = r.optJSONArray("list");
                for (int i = 0; l != null && i < l.length(); i++) {
                    JSONObject u = l.getJSONObject(i);
                    res.put(new JSONObject().put("type", "dm").put("id", u.optString("id")).put("title", u.optString("screenname"))
                            .put("handle", u.optString("username")).put("subs", u.optLong("followers_total")).put("videos", u.optLong("videos_total"))
                            .put("verified", u.optBoolean("verified")).put("thumb", u.optString("avatar_120_url")));
                }
            } catch (Exception e) { err += (err.isEmpty() ? "" : " · ") + "Dailymotion: " + e.getMessage(); }
            final String m;
            try { m = "hub:srcfound:" + new JSONObject().put("q", q).put("list", res).put("err", err).put("hasKey", !key.isEmpty()); } catch (Exception e) { return; }
            ui.post(() -> owner.toCatalog(m));
        });
    }

    private void addSource(JSONObject c) {
        String type = c.optString("type"), id = c.optString("id"), title = c.optString("title");
        if (id.isEmpty() || !(type.equals("yt") || type.equals("dm"))) return;
        Site s = new Site();
        s.host = (type.equals("yt") ? "youtube-" : "dailymotion-") + id.toLowerCase();
        s.api = type;
        s.sid = id;
        s.label = (type.equals("yt") ? "YouTube · " : "Dailymotion · ") + title;
        s.url = type.equals("yt") ? "https://m.youtube.com/channel/" + id : "https://www.dailymotion.com/" + c.optString("handle", id);
        s.status = "ok";
        sites.put(s.host, s);
        scheduleSave();
        owner.toast("Adăugat: " + s.label + ". Import serialele…");
        importSource(s, true);
    }

    void refreshSources(boolean byUser) {
        int n = 0;
        for (Site s : sites.values()) if (s.on && !s.api.isEmpty()) { importSource(s, false); n++; }
        if (byUser) owner.toast(n == 0 ? "Nu ai nicio sursă oficială adăugată." : "Actualizez " + n + " surse oficiale…");
    }

    /** Citeste playlisturile (= seriale) si filmele complete ale canalului si le pune in lista, ca "merge". */
    private void importSource(final Site s, final boolean announce) {
        final String key = ytKey;
        if (s.api.equals("yt") && key.isEmpty()) { if (announce) owner.toast("Pentru YouTube pune întâi cheia API (📺 Surse oficiale)."); return; }
        net.execute(() -> {
            final List<JSONObject> found = new ArrayList<>();
            String err = "";
            try {
                if (s.api.equals("yt")) {
                    String page = "";
                    for (int p = 0; p < 10; p++) { // playlisturile canalului
                        JSONObject r = getJson("https://www.googleapis.com/youtube/v3/playlists?part=snippet,contentDetails&maxResults=50&channelId=" + enc(s.sid) + "&key=" + enc(key) + (page.isEmpty() ? "" : "&pageToken=" + enc(page)));
                        JSONArray it = r.optJSONArray("items");
                        for (int i = 0; it != null && i < it.length(); i++) {
                            JSONObject x = it.getJSONObject(i), sn = x.optJSONObject("snippet");
                            int cnt = x.optJSONObject("contentDetails") == null ? 0 : x.optJSONObject("contentDetails").optInt("itemCount");
                            if (cnt < 2) continue;
                            found.add(new JSONObject().put("n", "pl-" + x.optString("id")).put("title", sn.optString("title")).put("img", ytThumb(sn))
                                    .put("eps", cnt).put("href", "https://m.youtube.com/playlist?list=" + x.optString("id")));
                        }
                        page = r.optString("nextPageToken");
                        if (page.isEmpty()) break;
                    }
                    // filmele complete din incarcarile canalului
                    String up = s.sid.startsWith("UC") ? "UU" + s.sid.substring(2) : "";
                    page = "";
                    for (int p = 0; !up.isEmpty() && p < 6; p++) {
                        JSONObject r = getJson("https://www.googleapis.com/youtube/v3/playlistItems?part=snippet&maxResults=50&playlistId=" + up + "&key=" + enc(key) + (page.isEmpty() ? "" : "&pageToken=" + enc(page)));
                        JSONArray it = r.optJSONArray("items");
                        for (int i = 0; it != null && i < it.length(); i++) {
                            JSONObject sn = it.getJSONObject(i).optJSONObject("snippet");
                            String t = sn.optString("title");
                            if (!FULL.matcher(t).find()) continue;
                            String vid = sn.optJSONObject("resourceId") == null ? "" : sn.optJSONObject("resourceId").optString("videoId");
                            if (vid.isEmpty()) continue;
                            found.add(new JSONObject().put("n", "v-" + vid).put("title", t).put("img", ytThumb(sn)).put("eps", 0)
                                    .put("href", "https://m.youtube.com/watch?v=" + vid));
                        }
                        page = r.optString("nextPageToken");
                        if (page.isEmpty()) break;
                    }
                } else {
                    for (int p = 1; p <= 5; p++) { // playlisturile canalului
                        JSONObject r = getJson("https://api.dailymotion.com/user/" + enc(s.sid) + "/playlists?limit=100&page=" + p + "&fields=id,name,thumbnail_360_url,videos_total");
                        JSONArray l = r.optJSONArray("list");
                        for (int i = 0; l != null && i < l.length(); i++) {
                            JSONObject x = l.getJSONObject(i);
                            if (x.optInt("videos_total") < 2) continue;
                            found.add(new JSONObject().put("n", "pl-" + x.optString("id")).put("title", x.optString("name")).put("img", x.optString("thumbnail_360_url"))
                                    .put("eps", x.optInt("videos_total")).put("href", "https://www.dailymotion.com/playlist/" + x.optString("id")));
                        }
                        if (!r.optBoolean("has_more")) break;
                    }
                    for (int p = 1; p <= 5; p++) { // filmele complete (peste 30 de minute)
                        JSONObject r = getJson("https://api.dailymotion.com/user/" + enc(s.sid) + "/videos?limit=100&page=" + p + "&fields=id,title,thumbnail_360_url,duration");
                        JSONArray l = r.optJSONArray("list");
                        for (int i = 0; l != null && i < l.length(); i++) {
                            JSONObject x = l.getJSONObject(i);
                            if (x.optInt("duration") < 1800 && !FULL.matcher(x.optString("title")).find()) continue;
                            found.add(new JSONObject().put("n", "v-" + x.optString("id")).put("title", x.optString("title")).put("img", x.optString("thumbnail_360_url"))
                                    .put("eps", 0).put("href", "https://www.dailymotion.com/video/" + x.optString("id")));
                        }
                        if (!r.optBoolean("has_more")) break;
                    }
                }
            } catch (Exception e) { err = e.getMessage(); }
            final String fe = err;
            ui.post(() -> {
                long now = System.currentTimeMillis();
                int added = 0;
                for (JSONObject f : found) {
                    String k = s.host + "|" + f.optString("n");
                    Item it = items.get(k);
                    if (it == null) {
                        it = new Item();
                        it.k = k; it.host = s.host; it.n = f.optString("n"); it.t = now; it.page = s.url;
                        items.put(k, it);
                        added++;
                    }
                    it.title = f.optString("title"); it.img = f.optString("img"); it.eps = f.optInt("eps"); it.href = f.optString("href");
                    it.chk = 1; it.chkAt = now; it.chkWhy = "sursă oficială";
                }
                s.status = fe.isEmpty() ? "ok" : "nr";
                scheduleSave();
                pushData(false);
                pushSources();
                if (announce || !fe.isEmpty())
                    owner.toast(s.label + ": " + (fe.isEmpty() ? found.size() + " seriale / filme (" + added + " noi)." : "nu am putut citi canalul (" + fe + ")."));
            });
        });
    }

    private static final java.util.regex.Pattern FULL = java.util.regex.Pattern.compile(
            "full (movie|episodes?|drama|version|series)|complete (series|drama|episodes?)|all episodes|\\bfull\\s*$|\\(full\\)|\\[full\\]", java.util.regex.Pattern.CASE_INSENSITIVE);

    private static String ytThumb(JSONObject sn) {
        JSONObject th = sn == null ? null : sn.optJSONObject("thumbnails");
        if (th == null) return "";
        for (String q : new String[]{"high", "medium", "standard", "default"}) if (th.optJSONObject(q) != null) return th.optJSONObject(q).optString("url");
        return "";
    }

    private String lastOpened = "";
    private long lastOpenAt = 0;

    private void open(String k) {
        Item it = items.get(k);
        if (it == null) return;
        openItem(it);
    }

    private void openItem(Item it) {
        lastOpened = it.k;
        lastOpenAt = System.currentTimeMillis();
        Site src = sites.get(it.host);
        if (src != null && !src.api.isEmpty()) {
            // sursa oficiala: playerul YouTube / Dailymotion in aplicatie (nu pagina site-ului)
            owner.openUrl(owner.appPage("play.html") + "?s=" + src.api + "&n=" + enc(it.n) + "&ti=" + enc(it.title), null);
            return;
        }
        if (!it.href.isEmpty()) {
            owner.openUrl(it.href, null);
            return;
        }
        try {
            JSONObject o = new JSONObject();
            o.put("tok", Long.toString(System.nanoTime(), 36));
            o.put("key", it.n);
            o.put("title", it.title);
            o.put("oc", it.oc);
            String page = it.page.isEmpty() ? "https://" + it.host + "/" : it.page;
            owner.openUrl(page, "window.__dfOpen=" + o + ";");
        } catch (Exception ignored) { }
    }

    /** Acelasi film pe alte site-uri (acelasi poster), cel mai bun primul. */
    private List<Item> sameDrama(Item it) {
        List<Item> l = new ArrayList<>();
        for (Item o : items.values()) {
            if (o == it || o.bad) continue;
            Site s = sites.get(o.host);
            if (s != null && !s.on) continue;
            boolean same = o.n.equals(it.n)
                    || (o.hs == 1 && it.hs == 1 && Long.bitCount(o.h ^ it.h) <= SAME_DIST && Long.bitCount(it.h) >= 6 && Long.bitCount(it.h) <= 58);
            if (same) l.add(o);
        }
        l.sort((a, b) -> b.eps - a.eps);
        return l;
    }

    /** Pagina deschisa din lista arata o eroare a site-ului: incercam alt site sau cautam filmul dupa titlu. */
    private final Set<String> brokenHandled = new HashSet<>();
    void onBroken(String url) {
        Item it = null;
        // intai filmul cu exact adresa asta, apoi filmul deschis din lista (daca e pe acelasi site)
        for (Item o : items.values()) if (!o.href.isEmpty() && o.href.equals(url)) { it = o; break; }
        if (it == null && System.currentTimeMillis() - lastOpenAt < 10 * 60_000) {
            Item l = items.get(lastOpened);
            String h = hostOf(url);
            if (l != null && (h.equals(l.host) || h.endsWith("." + l.host) || l.host.endsWith("." + h))) it = l;
        }
        // si daca era deja marcat stricat: tot cautam alta copie (o singura data pe pagina)
        if (it == null || !brokenHandled.add(it.k + "|" + url)) return;
        it.bad = true;
        scheduleSave();
        schedulePush();
        List<Item> alts = sameDrama(it);
        owner.closeTop();
        if (!alts.isEmpty()) {
            Item a = alts.get(0);
            owner.toast("Filmul nu e disponibil pe " + it.host + ". \u00cel deschid de pe " + a.host + ".");
            openItem(a);
        } else {
            owner.toast("Filmul nu e disponibil pe " + it.host + ". \u00cel caut pe celelalte site-uri\u2026");
            owner.toCatalog("hub:setq:" + it.title);
            search(it.title);
        }
    }

    private String diagText() {
        try {
            JSONObject o = new JSONObject();
            o.put("app", APP);
            o.put("items", items.size());
            JSONObject perSite = new JSONObject();
            for (Site s : sites.values()) {
                JSONObject x = new JSONObject();
                x.put("on", s.on).put("n", s.count).put("st", s.status).put("url", s.url);
                String d = diag.get(s.host);
                if (d != null) x.put("diag", new JSONObject(d));
                perSite.put(s.host, x);
            }
            o.put("sites", perSite);
            int noHash = 0, noHref = 0;
            for (Item it : items.values()) { if (it.hs == 2) noHash++; if (it.href.isEmpty()) noHref++; }
            o.put("hashFailed", noHash);
            o.put("noLink", noHref);
            return o.toString(1);
        } catch (Exception e) {
            return "diag error " + e;
        }
    }

    // ------------------------------------------------------------------ salvare

    private void scheduleSave() {
        ui.removeCallbacks(save);
        ui.postDelayed(save, 5000);
    }

    /** toate datele hub-ului (site-uri, filme, liste blocate); withKey = si cheia YouTube */
    private JSONObject dataJson(boolean withKey) throws Exception {
        JSONObject o = new JSONObject();
        JSONArray ss = new JSONArray();
        for (Site s : sites.values()) {
            ss.put(new JSONObject().put("host", s.host).put("url", s.url).put("label", s.label)
                    .put("on", s.on).put("st", s.status).put("su", s.searchUrl).put("api", s.api).put("sid", s.sid));
        }
        o.put("sites", ss);
        if (withKey) o.put("yt", ytKey);
        o.put("bk", new JSONArray(blockedKeys));
        o.put("bt", new JSONArray(blockedTitles));
        JSONArray bh = new JSONArray();
        for (long b : blockedHashes) bh.put(Long.toHexString(b));
        o.put("bh", bh);
        o.put("bs", new JSONArray(blockedSites));
        JSONArray is = new JSONArray();
        for (Item it : items.values()) {
            is.put(new JSONArray().put(it.k).put(it.host).put(it.n).put(it.img).put(it.title)
                    .put(it.eps).put(it.href).put(it.oc).put(it.page).put(it.t)
                    .put(it.hs == 1 ? Long.toHexString(it.h) : (it.hs == 2 ? "x" : "")).put(it.bad ? 1 : 0)
                    .put(it.tags).put(it.chk).put(it.chkAt).put(it.chkWhy));
        }
        o.put("items", is);
        o.put("pg", progJson());
        o.put("ckv", 2);
        return o;
    }

    private static Site siteFrom(JSONObject x) throws Exception {
        Site s = new Site();
        s.host = x.getString("host"); s.url = x.optString("url"); s.label = x.optString("label");
        s.on = x.optBoolean("on", true); s.status = x.optString("st"); s.searchUrl = x.optString("su");
        s.api = x.optString("api"); s.sid = x.optString("sid");
        return s;
    }

    private static Item itemFrom(JSONArray a) throws Exception {
        Item it = new Item();
        it.k = a.getString(0); it.host = a.getString(1); it.n = a.getString(2); it.img = a.getString(3);
        it.title = a.getString(4); it.eps = a.optInt(5); it.href = a.optString(6); it.oc = a.optString(7);
        it.page = a.optString(8); it.t = a.optLong(9);
        String h = a.optString(10);
        if (h.equals("x")) it.hs = 2;
        else if (!h.isEmpty()) { it.h = Long.parseUnsignedLong(h, 16); it.hs = 1; }
        it.bad = a.optInt(11) == 1;
        it.tags = a.optString(12); it.chk = a.optInt(13); it.chkAt = a.optLong(14); it.chkWhy = a.optString(15);
        if (it.eps >= 1950 && it.eps <= 2100) it.eps = 0; // anul din titlu, citit gresit ca episoade
        return it;
    }

    // ------------------------------------------------------------------ progres (Continua de unde ai ramas)

    static class Prog { int ep; double t, d; String url = ""; long at; int eps; }
    final Map<String, Prog> prog = new LinkedHashMap<>();
    private long lastProgPush = 0;

    /** de la playerul filmului deschis din lista: episodul (0 = necunoscut) si minutul */
    void onProgress(String url, int ep, double t, double d) {
        if (lastOpened.isEmpty()) return;
        Item it = items.get(lastOpened);
        if (it == null) return;
        String h = hostOf(url);
        Site src = sites.get(it.host);
        boolean official = src != null && !src.api.isEmpty();
        if (!official && !h.equals(it.host) && !h.endsWith("." + it.host) && !it.host.endsWith("." + h)) return; // alt site: nu e filmul asta
        Prog p = prog.remove(it.k);
        if (p == null) p = new Prog();
        boolean epChanged = ep > 0 && ep != p.ep;
        if (ep > 0) p.ep = ep;
        p.t = t; p.d = d; p.at = System.currentTimeMillis(); p.eps = it.eps;
        if (!official) p.url = url;
        prog.put(it.k, p); // la final: cel mai recent
        while (prog.size() > 300) prog.remove(prog.keySet().iterator().next());
        scheduleSave();
        if (epChanged || System.currentTimeMillis() - lastProgPush > 20000) pushProgress();
        if (epChanged || System.currentTimeMillis() - lastWidget > 60000) {
            lastWidget = System.currentTimeMillis();
            owner.continueChanged(it.k, it.title, (p.ep > 0 ? "Ep " + p.ep + " \u00b7 " : "") + (int) (p.t / 60) + ":" + String.format(java.util.Locale.US, "%02d", (int) p.t % 60));
        }
    }
    private long lastWidget = 0;

    private JSONObject progJson() throws Exception {
        JSONObject o = new JSONObject();
        for (Map.Entry<String, Prog> e : prog.entrySet()) {
            Prog p = e.getValue();
            o.put(e.getKey(), new JSONArray().put(p.ep).put(Math.round(p.t)).put(Math.round(p.d)).put(p.url).put(p.at).put(p.eps));
        }
        return o;
    }

    private void progFrom(JSONObject o, boolean onlyMissing) {
        if (o == null) return;
        java.util.Iterator<String> ks = o.keys();
        while (ks.hasNext()) {
            String k = ks.next();
            JSONArray a = o.optJSONArray(k);
            if (a == null || (onlyMissing && prog.containsKey(k))) continue;
            Prog p = new Prog();
            p.ep = a.optInt(0); p.t = a.optDouble(1); p.d = a.optDouble(2); p.url = a.optString(3); p.at = a.optLong(4); p.eps = a.optInt(5);
            prog.put(k, p);
        }
    }

    private void pushProgress() {
        lastProgPush = System.currentTimeMillis();
        try { owner.toCatalog("hub:pg:" + progJson()); } catch (Exception ignored) { }
    }

    /** "Continua": deschide episodul la care ai ramas si sare la minutul salvat */
    private void resume(String k) {
        Item it = items.get(k);
        if (it == null) return;
        Prog p = prog.get(k);
        if (p == null) { openItem(it); return; }
        String mins = (int) (p.t / 60) + ":" + String.format(java.util.Locale.US, "%02d", (int) p.t % 60);
        boolean done = p.d > 0 && p.t > p.d - 30;
        boolean epUrl = !p.url.isEmpty() && !p.url.equals(it.href); // pagina episodului (nu pagina filmului)
        if (epUrl) {
            lastOpened = it.k;
            lastOpenAt = System.currentTimeMillis();
            String js = done ? null : "window.__dfResume={t:" + Math.max(0, Math.round(p.t) - 3) + "};";
            owner.openUrl(p.url, js);
            owner.toast(done ? "Ai terminat episodul " + (p.ep > 0 ? p.ep : "") + ". Apasă ⏭ pentru următorul."
                    : "Continui" + (p.ep > 0 ? " episodul " + p.ep : "") + " de la " + mins + ".");
        } else {
            openItem(it);
            if (p.ep > 0) owner.toast("Ai rămas la episodul " + p.ep + (done ? " (terminat)" : ", minutul " + mins) + ". Alege-l din lista de episoade.");
        }
    }

    // ------------------------------------------------------------------ ReelFren vechi -> lista noua

    static String normImg(String u) {
        try {
            URL x = new URL(u);
            String p = x.getPath().replaceAll("-\\d{2,4}x\\d{2,4}(?=\\.\\w+$)", "");
            return (x.getHost() + p).toLowerCase();
        } catch (Exception e) { return String.valueOf(u).toLowerCase(); }
    }

    /** cheia "Vazut / De vazut" din ReelFren-ul vechi: platforma/id */
    private static String rfSeenKey(String k) {
        String[] parts = String.valueOf(k).split("/");
        String seg = parts.length > 1 ? parts[1] : "", tok = seg.split("-")[0];
        return parts[0] + "/" + (tok.matches(".*\\d.*") ? tok : seg);
    }

    /**
     * Lista, "De vazut" si "Vazute" din ReelFren-ul de dinainte (pastrate de site-ul reelfren.net in telefon):
     * filmele intra in lista noua, iar marcajele merg in pagina listei.
     */
    void importOldReelFren(String json) {
        JSONObject o;
        try { o = new JSONObject(json); } catch (Exception e) { return; }
        JSONObject cat = o.optJSONObject("cat");
        JSONArray its = cat == null ? null : cat.optJSONArray("items");
        Map<String, String> byRf = new HashMap<>();
        int added = 0;
        String host = hostOf(SEEDS[0]);
        long now = System.currentTimeMillis();
        for (int i = 0; its != null && i < its.length(); i++) {
            JSONObject x = its.optJSONObject(i);
            if (x == null) continue;
            String rk = x.optString("k"), img = x.optString("i"), title = x.optString("n");
            if (rk.isEmpty() || title.isEmpty()) continue;
            String n = img.isEmpty() ? "rf/" + rk : normImg(img);
            String key = host + "|" + n;
            byRf.put(rfSeenKey(rk), key);
            if (items.containsKey(key) || blockedKeys.contains(key) || blockedTitles.contains(blockTitle(title))) continue;
            Item it = new Item();
            it.k = key; it.host = host; it.n = n; it.img = img; it.title = title;
            it.eps = x.optInt("e"); it.href = x.optString("u"); it.oc = ""; it.page = "https://" + host + "/";
            if (!it.href.isEmpty() && !it.href.startsWith("http")) it.href = "https://" + host + (it.href.startsWith("/") ? "" : "/") + it.href;
            it.t = x.optLong("f") > 0 ? x.optLong("f") : now;
            it.tags = x.optString("p");
            items.put(key, it);
            if (!img.isEmpty()) queueHash(it);
            added++;
        }
        JSONObject ls = new JSONObject();
        int nw = 0, ns = 0;
        try {
            JSONObject w = new JSONObject(), sn = new JSONObject();
            JSONObject ow = o.optJSONObject("watch"), os = o.optJSONObject("seen");
            if (ow != null) for (java.util.Iterator<String> ks = ow.keys(); ks.hasNext(); ) { String k = byRf.get(ks.next()); if (k != null) { w.put(k, 1); nw++; } }
            if (os != null) for (java.util.Iterator<String> ks = os.keys(); ks.hasNext(); ) { String k = byRf.get(ks.next()); if (k != null) { sn.put(k, 1); ns++; } }
            if (nw > 0) ls.put("df.watch", w.toString());
            if (ns > 0) ls.put("df.seen", sn.toString());
        } catch (Exception ignored) { }
        if (added == 0 && nw == 0 && ns == 0) return;
        owner.toast("Am adus lista din ReelFren-ul de dinainte: " + added + " filme, " + nw + " la De văzut, " + ns + " văzute.");
        saveNow();
        pushData(true);
        if (ls.length() > 0) owner.toCatalog("hub:restored:" + ls);
    }

    // ------------------------------------------------------------------ backup

    /** arg = {"auto":0|1,"ls":{cheile df.* din lista}}. Fara cheia YouTube (fisierul e in Descarcari, la vedere). */
    private void backup(String arg) {
        try {
            JSONObject a = new JSONObject(arg);
            boolean auto = a.optInt("auto") == 1;
            JSONObject o = new JSONObject();
            o.put("app", APP).put("v", 1).put("at", System.currentTimeMillis());
            JSONObject ls = a.optJSONObject("ls");
            o.put("ls", ls == null ? new JSONObject() : ls);
            o.put("hub", dataJson(false));
            String name = auto ? APP + "-backup-auto.json" : APP + "-backup-"
                    + new java.text.SimpleDateFormat("yyyy-MM-dd_HHmm", java.util.Locale.US).format(new java.util.Date()) + ".json";
            if (a.optInt("share") == 1) owner.shareBackup(name, o.toString());
            else owner.saveBackup(name, o.toString(), auto);
        } catch (Exception e) {
            if (!arg.contains("\"auto\":1")) owner.toast("Nu am putut face backup-ul.");
        }
    }

    /** Pune inapoi un backup: adauga site-urile si filmele care lipsesc, iar lista (De vazut, Vazute, alegeri) o trimite inapoi in pagina. */
    private void restore(String text) {
        JSONObject o;
        try { o = new JSONObject(text); } catch (Exception e) { owner.toast("Fișierul ales nu e un backup " + APP + "."); return; }
        JSONObject h = o.optJSONObject("hub");
        JSONObject ls = o.optJSONObject("ls");
        if (h == null && ls == null) { owner.toast("Fișierul ales nu e un backup " + APP + "."); return; }
        int nSites = 0, nItems = 0;
        if (h != null) {
            JSONArray bk = h.optJSONArray("bk"), bt = h.optJSONArray("bt"), bhh = h.optJSONArray("bh"), bsr = h.optJSONArray("bs");
            for (int i = 0; bsr != null && i < bsr.length(); i++) blockedSites.add(bsr.optString(i));
            for (int i = 0; bhh != null && i < bhh.length(); i++) try { blockedHashes.add(Long.parseUnsignedLong(bhh.optString(i), 16)); } catch (Exception ignored) { }
            for (int i = 0; bk != null && i < bk.length(); i++) blockedKeys.add(bk.optString(i));
            for (int i = 0; bt != null && i < bt.length(); i++) blockedTitles.add(bt.optString(i));
            JSONArray ss = h.optJSONArray("sites");
            for (int i = 0; ss != null && i < ss.length(); i++) {
                try {
                    Site s = siteFrom(ss.getJSONObject(i));
                    if (!sites.containsKey(s.host) && !blockedSites.contains(s.host)) { sites.put(s.host, s); nSites++; }
                } catch (Exception ignored) { }
            }
            JSONArray is = h.optJSONArray("items");
            for (int i = 0; is != null && i < is.length(); i++) {
                try {
                    Item it = itemFrom(is.getJSONArray(i));
                    if (items.containsKey(it.k) || blockedKeys.contains(it.k) || blockedTitles.contains(blockTitle(it.title))) continue;
                    items.put(it.k, it); nItems++;
                } catch (Exception ignored) { }
            }
            if (ytKey.isEmpty() && !h.optString("yt").isEmpty()) ytKey = h.optString("yt");
            progFrom(h.optJSONObject("pg"), true);
        }
        owner.toCatalog("hub:restored:" + (ls == null ? "{}" : ls.toString()));
        owner.toast("Backup pus înapoi: " + nItems + " filme și " + nSites + " site-uri adăugate, plus listele De văzut / Văzute.");
        saveNow();
        pushData(false);
    }

    void saveNow() {
        ui.removeCallbacks(save);
        final String data;
        try {
            data = dataJson(true).toString();
        } catch (Exception e) {
            return;
        }
        io.execute(() -> {
            File tmp = new File(file.getPath() + ".tmp");
            try (FileOutputStream out = new FileOutputStream(tmp)) {
                out.write(data.getBytes(StandardCharsets.UTF_8));
                out.getFD().sync();
            } catch (Exception e) {
                return;
            }
            //noinspection ResultOfMethodCallIgnored
            tmp.renameTo(file);
        });
    }

    private void load() {
        if (!file.exists()) return;
        try (FileInputStream in = new FileInputStream(file)) {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buf = new byte[65536];
            int n;
            while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
            JSONObject o = new JSONObject(out.toString(StandardCharsets.UTF_8.name()));
            JSONArray ss = o.optJSONArray("sites");
            if (ss != null) for (int i = 0; i < ss.length(); i++) {
                Site s = siteFrom(ss.getJSONObject(i));
                sites.put(s.host, s);
            }
            ytKey = o.optString("yt");
            JSONArray bk = o.optJSONArray("bk"), bt = o.optJSONArray("bt"), bh = o.optJSONArray("bh"), bsj = o.optJSONArray("bs");
            for (int i = 0; bsj != null && i < bsj.length(); i++) blockedSites.add(bsj.optString(i));
            for (int i = 0; bh != null && i < bh.length(); i++) try { blockedHashes.add(Long.parseUnsignedLong(bh.optString(i), 16)); } catch (Exception ignored) { }
            for (int i = 0; bk != null && i < bk.length(); i++) blockedKeys.add(bk.optString(i));
            for (int i = 0; bt != null && i < bt.length(); i++) blockedTitles.add(bt.optString(i));
            JSONArray is = o.optJSONArray("items");
            if (is != null) for (int i = 0; i < is.length(); i++) {
                Item it = itemFrom(is.getJSONArray(i));
                items.put(it.k, it);
            }
            progFrom(o.optJSONObject("pg"), false);
            // verificarea "incomplet" de pana la 9.18 gresea (lista pe pagini, cuvinte ca "block"): le reverificam
            if (o.optInt("ckv") < 2) for (Item it : items.values()) if (it.chk == 3) { it.chk = 0; it.chkAt = 0; it.chkWhy = ""; }
        } catch (Exception ignored) { }
    }
}
