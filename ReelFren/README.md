# ReelFren / ShortMax (aplicatie Android personala)

Aceeasi aplicatie, in doua variante (`productFlavors` in `app/build.gradle`): **ReelFren** (reelfren.net)
si **ShortMax** (shortmax.shorttw.live). Se instaleaza in paralel; fiecare are login-ul ei.
APK-urile apar in Releases ca `ReelFren vN` si `ShortMax Android vN`.

WebView pentru https://reelfren.net — pe tot ecranul, video fullscreen, pop-up-uri si linkuri externe blocate.

In fullscreen, atinge ecranul: apar butoanele **-10s / +10s / -1m / +1m** si **Episodul urmator**
(cauta butonul de "urmatorul episod" din pagina sau din player si il apasa).

Pe paginile cu liste apare butonul **Filtru** (jos-dreapta): sortare dupa episoade / nota,
interval de episoade, platforma si cuvinte in titlu. Setarile se pastreaza. Cod: `app/src/main/assets/filter.js`.

## Cum iei APK-ul
1. Orice push in folderul `ReelFren/` porneste workflow-ul **Build ReelFren APK** (sau il pornesti manual din tab-ul *Actions* → *Run workflow*).
2. APK-ul apare in **Releases** (`ReelFren vN` → `ReelFren.apk`) — deschide pagina de pe telefon si descarca-l.
3. Pe telefon permite "Instalare aplicatii necunoscute" pentru browser si instaleaza.

## Cheia de semnare (optional, pentru update-uri fara dezinstalare)
Fara secrets, fiecare build e semnat cu o cheie temporara noua, deci la update trebuie
sa dezinstalezi versiunea veche (pierzi login-ul din aplicatie). Ca sa eviti asta,
genereaza o data o cheie si pune-o in *Settings → Secrets and variables → Actions*:

```bash
keytool -genkeypair -keystore reelfren.keystore -alias reelfren -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=ReelFren"
base64 -w0 reelfren.keystore   # rezultatul -> secret REELFREN_KEYSTORE_BASE64
```
Parola aleasa -> secret `REELFREN_KEYSTORE_PASSWORD`. Pastreaza fisierul `.keystore` doar la tine, nu in repo.

Mareste `versionCode` in `app/build.gradle` la fiecare update.

## Personalizare
- Domenii permise / URL de start: `ALLOWED_DOMAINS` si `HOME_URL` in `MainActivity.java`
  (daca site-ul se muta pe alt domeniu, adauga-l acolo).
- Nume: `app/src/main/res/values/strings.xml`.

## Verifica episoadele
Pe pagina unui serial apare sus butonul **🔍 Verifica episoadele**: aplicatia trece prin toate episoadele
(fara sunet) si arata care pornesc si care nu (eroare video, mesajul site-ului "Video cannot be loaded",
sau nu porneste in 15s). Cod: `app/src/main/assets/epcheck.js` (folosit si de aplicatiile desktop).

## DramaFren: căutare, gen, „De văzut”, verificare site-uri
- **Caută în lista mea**: caută doar în filmele deja încărcate; rămân doar cele al căror titlu conține toate cuvintele scrise.
- **🌐 Caută pe site-uri**: caută titlul pe toate site-urile doar când apeși butonul (filmele găsite se adaugă în listă).
  Când deschizi un film, căutarea pe site-uri care încă rulează se oprește.
- **🎭 Gen**: atingi câmpul și alegi un gen din listă (CEO, Răzbunare, Scene explicite 18+, Vârcolaci…), sau scrii orice cuvânt.
  Genul se recunoaște după cuvintele din titlu (ex. 18+: passion, desire, seduce, one night, mistress…). Același câmp există și în lista ReelFren.
- **📌 / 👁** sunt butoane rotunde pe poster, vizibile pe orice imagine.
- **Golește lista** păstrează filmele de la „De văzut” și „Văzute”.
- **🌐 Site-uri → ✅ Verifică toate site-urile**: deschide pe rând fiecare site (întâi cele care cer verificare Cloudflare) și trece singur
  la următorul după ce pagina se deschide. Tu doar bifezi căsuța când apare. Atinge bara de stare ca să oprești.

## DramaFren 7.5: doar filmele care merg
- **✓ Doar verificate** (pornit implicit): în listă apar doar filmele verificate ca merg. „Verifică următoarele” (sau ⋯ → Verifică filmele)
  deschide filmele într-o pagină ascunsă, fără sunet: pornește episodul 1, apoi ultimul episod, și caută episoadele blocate (VIP / monede).
  Rezultat: **merge** / **incomplet** / **nu merge**. Dacă un film nu merge pe un site, aplicația îl verifică singură pe alt site.
  Ascunse mereu: filmele doar cu poză (fără link), cele care nu merg și cele incomplete. Ținând apăsat pe un film: „Verifică filmul acum”.
- **🔥 18+** și **💋 Erotic**: secțiuni separate. Intră singure doar filmele sigure (eticheta site-ului sau cuvinte explicite în titlu);
  restul le confirmi tu în ⋯ → Verifică lista. Ținând apăsat pe un film îl pui / scoți dintr-o secțiune.
- **🚫 Fără asiatice**: producțiile asiatice sunt recunoscute după etichetele site-ului și titlu (nu după fețele oamenilor).
  Nimic nu se ascunde până nu confirmi tu în „Verifică lista”.
- **Verifică site-urile** (în fundal, o singură trecere): cele căzute de două ori la rând sunt scoase din listă (cele de bază: oprite);
  cele care cer verificare Cloudflare sunt deschise la final, o singură dată fiecare.
- **🆕 Caută site-uri noi**: citește meniurile site-urilor care merg și păstrează doar site-urile noi care chiar au filme.

## DramaFren 7.6: surse oficiale (YouTube / Dailymotion)
⋯ → **📺 Surse oficiale**: cauți studioul (ReelShort, DramaBox, ShortMax, GoodShort…), alegi canalul oficial (abonați, bifă de verificat)
și apeși **Adaugă**. Fiecare playlist al canalului devine un serial, plus filmele complete („Full Movie”, peste 30 de minute pe Dailymotion).
Se redau cu playerul YouTube / Dailymotion, cu reclamele lor (pe aceste site-uri blocarea reclamelor e oprită). Se actualizează la „Caută filme”
sau din „Actualizează toate”. YouTube cere o cheie *YouTube Data API v3* (gratuită); Dailymotion merge fără cheie.

## ReelFren 9.0: aceleași funcții ca DramaFren, în „📚 Lista mea”
- **🔥 18+ / 💋 Erotic / 🤖 AI**: secțiuni (aceleași reguli ca în DramaFren).
- **🚫 Fără asiatice** + **🚫 Verifică lista**: le elimini tu; „Păstrează” rămâne, ce ascunzi e ținut minte (și după titlu).
- **🧬 Dubluri**: același film de pe mai multe platforme; rămâne singură varianta care merge, cu cele mai multe episoade;
  în ecranul Dubluri alegi tu. Ținând apăsat pe un film: asiatic / 18+ / Erotic / AI.

## DramaFren 9.4: backup

- **Backup automat zilnic** în Descărcări (`DramaFren-backup-auto.json`, suprascris o dată pe zi). Fișierul rămâne pe telefon și după dezinstalarea aplicației.
- Meniu ⋯ → **💾 Backup acum**: un fișier datat `DramaFren-backup-AAAA-LL-ZZ_HHMM.json`.
- Meniu ⋯ → **📂 Încarcă backup**: adaugă înapoi filmele, site-urile, De văzut, Văzute și alegerile (asiatice, dubluri, 18+). Nu șterge nimic din ce ai acum.
- Cheia YouTube **nu** intră în backup (fișierul e la vedere în Descărcări); o pui din nou în 📺 Surse oficiale.
- Pe Windows, backup-ul merge în folderul Descărcări al utilizatorului.

## 9.5: Înapoi de la episoade

- **Înapoi** de la un episod avansat sare peste episoadele anterioare, direct la **pagina filmului**.
- În DramaFren, următorul **Înapoi** (de pe pagina filmului) revine la **lista de filme**.
- Episoadele se recunosc după adresă (`/ep-5`, `?episode=5`, `/watch/…/5` etc.). Pe Windows: Alt+← sau butonul Înapoi al mouse-ului.

## DramaFren 9.6: idei noi

**Căutare și filtru**
- Căutarea în listă arată **doar** filmele care au cuvântul în titlu (ca început de cuvânt: „cheat” găsește „cheating”, dar „ex” nu mai găsește „next”). Rezultatele site-urilor fără cuvânt în titlu nu mai apar.
- Câmpul 🎯 **Ce vrei să vezi?** înțelege fraze în română: „femei care înșală” = (înșelat) **și** (femeie/soție), fără filmele cu soțul care înșală. Bara 🎯 arată ce a înțeles și câte filme au ieșit. Istoric al căutărilor și al frazelor.
- **Căutări salvate**: ce cauți pe site-uri se repetă singur săptămânal.

**Vizionare**
- **▶ Continuă**: aplicația ține minte episodul și minutul; atingerea filmului continuă de acolo (ține apăsat → „De la început”). Secțiunea **▶ În curs**; bara „Continuă” sus în listă.
- **+N EP noi** pe filmele din De văzut / În curs.
- În player (mod cinema): **viteză** 1x–2x (ținută minte), **⏩ Intro** (ține apăsat ca să salvezi unde se termină intro-ul pe acel site), **⚠ Nu merge** (deschide filmul de pe alt site).
- Episodul următor pornește după o numărătoare de 5 s, pe care o poți anula.

**Listă**
- Note ⭐1–5 (ține apăsat pe film), secțiunea **⭐ Notate**, sortare după notă / văzute recent / site.
- **✨ Pentru tine**: filme asemănătoare cu cele văzute, începute sau notate bine.
- **🗑 Coș**: filmele care nu merg; reverifici sau le ștergi definitiv.
- **🔒 PIN** pentru 18+ și Erotic.
- În 🌐 Site-uri: câte filme merg / nu merg pe fiecare site.

**Viteză și baterie**
- Mai puține pagini ascunse pe telefoanele cu memorie puțină și cât timp te uiți la un film.
- Cardurile din afara ecranului nu se desenează.
- Verificarea automată a filmelor merge doar la încărcat și pe Wi-Fi (se poate opri din meniu).
- Notificare când se termină o căutare sau o verificare lungă.

**Backup**
- 📤 Trimite backup-ul în Google Drive, pe e-mail sau WhatsApp. Progresul („În curs”) intră și el în backup.
- Widget pe ecranul principal: **DramaFren: Continuă**.

## 9.7: dubluri cu mai multe variante, ecran blocat

- **🧬 Dubluri**: bifezi oricâte variante să rămână (☑ Rămâne / ☐ Ascuns). Cele ascunse se șterg abia la **✓ Gata**, deci te poți răzgândi.
- **Ecran blocat**: cât rulează un film, o căutare sau o verificare, aplicația pornește un serviciu cu notificare („Merge și cu ecranul blocat”). Filmul se aude mai departe, iar căutarea continuă. Se oprește singur la un minut după ce nu mai e nimic de făcut.
- Site-urile care opresc filmul când pagina devine „ascunsă” nu mai văd că ecranul s-a blocat.
- Pe Windows: fără încetinire când fereastra e minimizată, iar calculatorul nu adoarme cât rulează un film sau o căutare.

## 9.8: căutarea nu mai sare peste site-uri

- Site-urile care nu răspund în 25 s sau dau eroare la căutare **se mai încearcă o dată la final**, cu 45 s de așteptare.
- Căutarea adâncă nu mai renunță la un site după 2 căutări fără rezultat: încearcă toate cuvintele pe toate site-urile.
- La final, mesajul spune exact ce site-uri n-au răspuns nici a doua oară (de încercat mai târziu).

## 9.9: câte filme are fiecare secțiune

- Butoanele arată câte filme sunt în fiecare secțiune: „Toate · 1.234”, „▶ În curs · 3”, „✨ Pentru tine · 512”, „🗑 Coș · 40”…
- Cifrele țin cont de căutare, de 🎯 Ce vrei să vezi, de EP minim, de site și de comutatoare (Doar verificate etc.). Se calculează în bucăți, fără să blocheze lista.
- La căutare: „🔎 N filme au «cuvânt» în titlu”.

## 9.10: filmele fără link direct nu mai sunt ascunse

- Filmele al căror poster nu are link direct (ex. pe v2.dramafren.org) nu mai sunt ascunse ca „doar cu poză”: se deschid din pagina site-ului (aplicația găsește posterul sau caută titlul) și se verifică la fel ca celelalte. Cu „✓ Doar verificate” oprit apar imediat; cu el pornit, apar pe măsură ce trec verificarea.
- Bara „neverificate” are butonul **„Toate N în fundal”**: verifică toate filmele neverificate, câte 2 deodată (telefonul nu se blochează), și cu ecranul blocat.

## 9.11: verifică toate filmele, nu câte 60

- Butonul din bara „neverificate” (și „✅ Verifică filmele” din meniu) verifică **toate** filmele neverificate din lista afișată, în fundal, câte 2 deodată. Bara de stare arată cât a mai rămas; o atingi ca s-o oprești.
- Verificarea automată (la încărcat + Wi-Fi) trece și ea prin toate, nu doar prin 150.

## 9.12: fără ferestre de mesaj de la paginile ascunse

- Paginile ascunse (robotul, căutarea, verificarea) nu mai pot afișa ferestrele de mesaj ale site-urilor (ex. moboreels: „Invalid URL. Please paste a valid share URL from MoboReels App”). Mesajele se închid singure, fără să apară pe ecran. Paginile deschise de tine le arată în continuare.
- 9.13: blocarea reclamelor ascunde și ferestrele-capcană „Descărcarea dvs. este gata! Confirmi acum? CLOSE / CONTINUE” (și „Your download is ready”).

## 9.14: verificare mai rapidă

- Până la 4 filme verificate deodată pe telefoanele puternice sau la încărcat + Wi-Fi (3 pe cele medii; 2 pe cele slabe și cât timp te uiți la un film, ca să nu sacadeze). Pe Windows: 4.
- Așteptări mai scurte: episodul 1 are 25 s să pornească (înainte 30), ultimul episod 15 s (înainte 18), verificarea pornește mai repede și se uită la film mai des.
- Nu se sare peste niciun film: fiecare e verificat la fel ca înainte (episodul 1, apoi ultimul, plus episoadele blocate).

## 9.15: ecranul de dubluri, rapid

- O atingere pe „☑ Rămâne / ☐ Ascuns” răspunde imediat (înainte recalcula toate dublurile din listă la fiecare atingere și redesena tot ecranul).
- La un grup nou, prima atingere păstrează doar varianta atinsă; apoi bifezi oricâte altele.
- Fiecare grup are **🗑 Șterge cele N nebifate**: le șterge imediat (nu mai apar nici la căutări), iar grupul dispare de pe ecran.
- Cât e deschis ecranul de dubluri, actualizările listei din fundal nu-l mai reîmprospătează (nu mai sar alegerile).

## 9.16: selectezi mai multe filme și le ștergi de tot

- Butonul **☑ Selectează** (lângă sortare): atingi filmele (apar cu ✓ și chenar roșu), apoi **🗑 Șterge de tot**. „Toate afișate” le bifează pe toate cele din listă (ex. după o căutare sau un filtru).
- Ștergerea scoate filmul cu toate copiile lui de pe alte site-uri și îi blochează titlul: nu mai apare nici la căutările sau trecerile viitoare.
- Pentru un singur film: ține apăsat pe el → **🗑 Șterge de tot**.

## 9.17: butoane care răspund imediat

- Butoanele (secțiuni, Doar verificate, Fără asiatice, sortare, site) se colorează imediat; lista se recalculează imediat după, nu înainte.
- Cât caută / verifică aplicația în fundal, lista nouă nu se mai pune peste tine cât atingi ecranul: așteaptă 2–3 secunde de liniște (și nu în timp ce alegi dublurile).
- Cu peste 5.000 de filme, lista se reîmprospătează mai rar în timpul „Caută filme” (la 30 s în loc de 15 s).

## 9.18: „Șterge de tot” nu mai blochează titlul

- Filmele șterse de tot se blochează după copiile lor și după **amprenta posterului**, nu după titlu: un film diferit cu același nume rămâne și se poate prelua la căutări.
- Aceeași poză găsită mai târziu pe alt site (chiar sub alt link) nu se mai preia.
- Amprentele blocate intră și în backup.

## 9.19: verificarea nu mai marchează greșit filmele ca „incomplete”

- Episoadele blocate se recunosc doar după cuvinte întregi (lock, VIP, coins, premium…) în clase / etichete / numele pozelor — nu și „block”, „clock” din codul paginii. Dacă și episodul 1 (care tocmai a pornit) pare „blocat”, semnul e ignorat.
- Serialele lungi cu lista de episoade pe pagini („1-50”, „51-150”): aplicația deschide ultima pagină a listei; o listă vizibilă mai scurtă nu mai înseamnă „incomplet”.
- Ultimul episod are din nou 20 s să pornească.
- Filmele marcate „incomplet” de versiunile vechi se reverifică.

## 9.20: secțiunea 🔒 Incomplete

- Filmele cu episoade blocate (VIP / monede) sau care se opresc pe drum stau într-o secțiune separată, **🔒 Incomplete** (nu mai sunt amestecate cu cele stricate din 🗑 Coș). Pe fiecare scrie motivul.
- Se reverifică singure la câteva zile (cu verificarea automată); cele care devin complete se întorc singure în listă. Butonul **Reverifică acum** le reverifică pe loc.
- Ține apăsat pe un film → **↩ Repune în listă**: îl pui tu înapoi, dacă știi că merge.

## 9.21: „Data Not Found / No Cache Available” → altă copie

- Pagina de eroare a site-ului e căutată 30 s de la deschidere (înainte doar la 2,5 s și 7 s), și din nou când site-ul schimbă pagina fără reîncărcare. Mesajele care apar târziu (serverul răspunde greu) sunt prinse.
- Filmul se deschide automat de pe alt site care îl are; dacă nu există altă copie, e căutat după titlu pe toate site-urile. Merge și dacă filmul fusese deja marcat stricat.

## 9.23

- Am scos schimbarea de la 9.22 (18+ Strict / Larg): secțiunea 🔥 18+ funcționează din nou ca înainte.

## 10.0: ReelFren primește lista DramaFren

- ReelFren (Android și Windows) folosește acum aceeași listă și aceleași funcții ca DramaFren, doar cu filmele de pe **reelfren.net**: Caută filme (robotul citește până la 2000 de pagini din reelfren.net), căutare strictă, 🎯 Ce vrei să vezi, cifre pe butoane, ▶ În curs / Continuă, ✨ Pentru tine, ⭐ note, 🔒 Incomplete, 🗑 Coș, verificarea filmelor, dubluri cu mai multe variante, ☑ Selectează + Șterge de tot, PIN 18+, backup zilnic + Trimite / Încarcă backup (`ReelFren-backup-…`), widgetul „ReelFren: Continuă”, notificări, merge cu ecranul blocat.
- La prima pornire, lista ta din ReelFren-ul de dinainte (filmele salvate, De văzut, Văzute) e adusă automat în lista nouă.
- Filmele se deschid tot pe reelfren.net.

## 10.1: șterge site-urile care te trimit în altă parte

- Ține apăsat pe un film → **🌐 Site: … → 🗑 Site**: șterge site-ul cu toate filmele lui. La fel 🗑 din 🌐 Site-uri.
- Un site șters nu mai e adăugat singur (din meniurile altor site-uri, redirecturi, backup); îl poți adăuga tu din nou cu ➕ Adaugă site.
- Paginile care te trimit pe alt site („Anda akan dialihkan ke…”, „You will be redirected to…”) sunt tratate ca film stricat: aplicația deschide altă copie, iar la verificare filmul ajunge în 🗑 Coș.

## 10.2: câmpul de gen nu mai blochează aplicația

- La fiecare literă scrisă în 🎯 (și la deschiderea listei de genuri), aplicația număra filmele fiecărui gen trecând prin toată lista (24.000 × 14 genuri): pe telefon 1–2 s blocat la fiecare literă → „DramaFren nu răspunde”, iar dacă închideai, se oprea și căutarea. Acum numărătoarea se face o singură dată, în fundal, și e ținută minte (≈1 ms pe literă).

## 10.3

- Anul din titlu (ex. „(2026) - Series”) nu mai e citit ca număr de episoade („2026 EP”); filmele deja salvate cu un an în loc de episoade sunt corectate.

## 10.4: ștergerea site-urilor se vede imediat

- 🗑 pe un site (în 🌐 Site-uri sau din meniul filmului) îl scoate imediat din listă și din Site-uri. Înainte, cât rula o căutare în fundal, lista nouă venea cu întârziere și o listă calculată înainte de ștergere aducea site-ul înapoi pe ecran.
- Căutarea adâncă / robotul nu mai trec prin site-ul șters (căutările rămase pentru el sunt scoase din coadă).

## 10.5: aplicația FreeDrama

- Aplicație nouă, **FreeDrama** (Android `net.reelfren.freedrama`, Windows `FreeDrama.exe`): aceeași listă și aceleași funcții ca DramaFren / ReelFren, doar cu filmele de pe **freedrama.ai**.
- Te conectezi cu contul tău direct în pagina site-ului (🌐 Site-uri → Deschide, sau meniul ⋯ → Deschide freedrama.ai). Parola rămâne la site; aplicația ține minte doar conectarea (cookie), ca un browser. Robotul, căutarea și verificarea folosesc aceeași conectare.
- Filmele se văd în **playerul site-ului**, cu ecranul lui complet (fără modul cinema și fără bara aplicației peste el); ecranul se rotește după telefon. Progresul („Continuă”), viteza și butonul „Sari intro” din pagină merg în continuare.
- Windows (2.1.6): buton vizibil **← Înapoi** jos în stânga pe paginile site-urilor (de la episod direct la pagina filmului, apoi închide fereastra și revii la listă). Ascuns cât playerul e pe tot ecranul. Merg în continuare și Alt+←, butonul lateral al mouse-ului și Esc.

## 10.6: FreeDrama = site-ul freedrama.ai

- FreeDrama nu mai folosește lista DramaFren: ecranul aplicației e chiar **freedrama.ai** (designul lui, secțiunile Populare / Clasament / Noi / Categorii, filtrul „Aplicații”, secțiunea lui de 18+), fără bara și filtrele noastre peste el.
- Rămân, nevăzute: Înapoi de la episod la pagina filmului, merge cu ecranul blocat, blocarea reclamelor-capcană, conectarea ținută minte, playerul site-ului cu ecranul lui complet.

## 10.7: FreeDrama — numărul de filme și Înapoi exact de unde ai plecat

- Lângă fiecare secțiune apare numărul de filme: Populare / Noi (tot catalogul), 18+, fiecare categorie, fiecare aplicație (rafturile și lista „Aplicații” din filtru). Pe paginile cu liste, jos în dreapta: „🎬 N filme”. Numerele vin de la site (aceeași cerere pe care o folosește și el, cu „total”) și sunt ținute minte 15 minute.
- Înapoi dintr-un film (de la orice episod) te duce în lista din care ai pornit, **la aceeași poziție**: lista site-ului se derulează într-un panou și pornea de sus; acum poziția e ținută minte și pusă la loc (filmele se reîncarcă până acolo).
- 10.8 (FreeDrama): pe fiecare poster apare numărul de episoade („61 EP”, jos în stânga), luat din datele pe care site-ul le primește oricum — fără cereri în plus.
- 10.9 (FreeDrama): numărul de episoade apare acum pe toate posterele (poza e lângă linkul filmului, nu în el; datele din pagină sunt scrise fără ghilimele). Pe Windows, butonul „← Înapoi” stă la mijloc jos pe freedrama.ai (nu mai acoperă meniul din stânga).
- 10.10 (FreeDrama): titlul complet pe poster (fără „…”; și la atingere lungă / mouse deasupra). Butonul **🗣 Doar EN / RO** (dreapta jos, ținut minte) ascunde filmele care nu sunt vorbite (în original sau dublate) în engleză sau română; filmele a căror limbă nu e încă știută rămân.
- 10.11: FreeDrama — aplicația nu mai trece ea la episodul următor (o face site-ul; înainte îl reîncărca a doua oară și pornea de la ~15–20 s). Pe pagina episodului scripturile aplicației nu mai lucrează la fiecare schimbare a paginii (bara de timp a playerului), iar blocarea reclamelor caută rar cât rulează un film (în toate aplicațiile) — playerul are procesorul liber și nu se mai blochează.
- 10.12 (FreeDrama): trecând la episodul următor (derulând în jos sau automat), episodul pornește de la 0. Site-ul reia fiecare episod de la minutul salvat în cont (și episoadele atinse de reîncărcarea dublă de dinainte rămăseseră salvate la ~15–20 s). Un film deschis din listă continuă în continuare de unde ai rămas.
- 10.13 (FreeDrama): butonul **↕ Sortează după episoade** (dreapta jos): multe → puține, puține → multe, apoi înapoi la ordinea site-ului. Se schimbă doar ordinea de pe ecran; filmele încărcate la derulare intră și ele la locul lor.
- 10.14 (FreeDrama): pe fiecare poster, dreapta sus, butonul **👁** („Am văzut filmul”): îl atingi și filmul dispare din liste (nu se deschide). Butonul **👁 Văzute: ascunse (N)** (dreapta jos) le arată din nou, estompate, cu ✓ verde; atingi ✓ ca să pui filmul înapoi în listă. Ținute minte în aplicație.
- 10.15 (FreeDrama): toate opțiunile aplicației într-un singur panou, deschis din butonul mic **⚙** de pe marginea din stânga (nu mai stau peste butoanele site-ului): sortare (ordinea site-ului / episoade ↓ / episoade ↑ / cele mai noi / alfabetic A–Z), limbă (toate / doar EN-RO), filme văzute (ascunse / arătate), **filme noi** (câte au apărut de la ultima vizită, eticheta NOU pe ele, buton spre „Noi”), **notificări** pentru filme noi: telefonul verifică din oră în oră, și cu aplicația închisă; pe Windows, cât e deschisă aplicația.
- 10.16 (FreeDrama): aspect nou **Ocean** (albastru închis + turcoaz, colțuri rotunjite) peste site; în panoul ⚙ → Aspect: Ocean / Cinema / Trandafir / Luminos / Original. Cifrele apar și în lista „Categorii” din filtru (și sunt ca ale site-ului, cu filmele din rafturile aplicațiilor). **Aplicații — alegi oricâte**: lista cu toate cele 96 de aplicații (filtrul site-ului se oprește la 20). **🌐 Site-urile mele**: adaugi adrese de alte site-uri și le deschizi în aplicație.
- 10.17 (FreeDrama): numărul de episoade foarte vizibil pe fiecare poster („🎬 60 EP”, galben cu scris negru îngroșat, contur și umbră). Așezări noi în panoul ⚙ → Așezare: **Grilă de 3** (implicit), **Listă**, **Postere mari**, sau Ca pe site; fără butoanele plutitoare de promoție și fără bara „Instalează aplicația”.
- 10.18 (FreeDrama): în panoul ⚙ → 🌐 Site-urile mele apar site-urile din DramaFren și ReelFren (20 cunoscute, adăugate o singură dată; „➕ Toate din DramaFren + ReelFren” le pune la loc dacă le ștergi). „📂 Din backup DramaFren / ReelFren” ia exact site-urile tale din fișierul de backup al acelor aplicații (doar pe cele care lipsesc).
- 10.19 (toate aplicațiile): în timpul episodului, **glisezi orizontal pe film**: spre dreapta = înainte, spre stânga = înapoi (5–90 s, după cât de mult glisezi; apare „⏩ +15 s”). Glisarea în sus / jos rămâne a site-ului (ex. episodul următor).
- 10.20: **DramaFren / ReelFren** → 🌐 Site-uri → **Oprește toate / Pornește toate** (o atingere; filmele site-urilor oprite dispar din listă, dar rămân salvate). **FreeDrama** → ⚙ → 🌐 Site-urile mele: site-urile sunt grupate (DramaFren, ReelFren, ShortMax, ale tale), fiecare grup cu **Activ / Dezactivat** și **🗑 Șterge grupul**.
- 10.21: **FreeDrama** → Aplicații → **Toate**: deschide filmele din toate aplicațiile fără filtru (site-ul nu încărca pagina cu 96 de aplicații în filtru). Dacă site-ul tot nu poate încărca un filtru cu multe aplicații, aplicația trece singură pe „toate aplicațiile” și îți spune.
- 10.22: **FreeDrama**: numărul de filme la categorii / secțiuni / aplicații e acum **galben pe negru**, ca la episoade: pe carduri, în colțul de sus (mărimea se potrivește cardului, cifra apare întreagă), iar la butoanele de filtru, în interiorul butonului (nu mai e tăiat sus).
- 10.23: **FreeDrama**: apar acum numerele **la toate**: „Toate” (toate filmele), 18+, AI, fiecare aplicație (DramaBox, ReelShort…), Pentru femei / bărbați. Cauza: secțiunea 18+ era cerută greșit și strica tot pachetul de 25 de numere; acum, dacă o cerere e respinsă, celelalte se cer pe rând.
- 10.24: **FreeDrama**: filmele în altă limbă care au subtitrarea **scrisă direct în imagine** (nu poate fi tradusă) au eticheta roșie **„🚫 fără RO / EN”**. Filtrul ⚙ → Limbă → **„Doar ce înțeleg (EN / RO)”** le ascunde, dar păstrează filmele în altă limbă cu subtitrare separată (pe care site-ul ți-o arată în română). La fel și notificările de filme noi.
- 10.25: **FreeDrama**: Înapoi te duce iar **la filmul pe care ai apăsat** în listă (îl caută și îl pune la mijlocul ecranului, chiar dacă lista s-a reîncărcat sau ai sortat / ascuns filme). Poziția nu mai e ștearsă când site-ul urcă singur pagina sus. Dacă derulezi tu între timp, se oprește.
- 10.26: **FreeDrama** → ⚙ → **⬇ Încarcă toate filmele de aici**: derulează singur lista până la capăt, cu bară de progres, „cca N s rămase” și buton Stop. Listele se țin minte 24 h pe telefon (și după ce ieși din aplicație): a doua oară se încarcă singure și mult mai repede, iar filmele apărute între timp primesc eticheta **NOU** (+ mesaj cu câte sunt noi). Prima pagină vine mereu proaspătă de la site.
- 10.27: **FreeDrama**: filmele încărcate într-o listă **rămân** când schimbi secțiunea sau ieși din aplicație (24 h, pe telefon). Când revii, ajungi la capătul primei pagini și apar **toate deodată**, fără să mai încarci câte 50. Fără reîncărcare automată. Prima pagină vine mereu de la site; filmele apărute între timp primesc NOU. Butonul „Încarcă toate” rămâne pentru prima dată.
- 10.28: **FreeDrama** „Încarcă toate” nu se mai oprește când pică internetul o clipă („Fără conexiune”): reîncearcă singur (apare „📶 Conexiunea a căzut, reîncerc singur…”) și continuă. Timpul rămas e calculat după ritmul din ultimul minut. Pentru liste uriașe (Populare ~67.000): avertisment despre durată / memorie și buton **„⬇ Următoarele 2.000”**. Telefonul desenează doar filmele de pe ecran (listele lungi merg mai ușor). Filmele ținute minte revin câte 1.000 deodată.
- 10.29: **FreeDrama** „Încarcă toate” e de ~2 ori mai rapid: cere câte 50 de filme o dată (site-ul cere singur doar 24 la Populare), iar aplicația nu mai redesenează filmele deja desenate (doar pe cele noi). Repară și: după 1.500 de filme, cele de mai jos nu primeau numărul de episoade / NOU / 👁 / sortarea.
- 10.30: **FreeDrama → ⚙ → 📚 Biblioteca**: descarci o singură dată toate filmele site-ului (cca 68.000, ~30–45 min, în fundal, reia de unde a rămas) și rămân pe telefon până le ștergi tu. Le vezi în **pagini de 1.000** (◀ 📚 3 / 65 ▶), pe pagina site-ului (cu playerul lui), sortate / filtrate **peste toate filmele**: Episoade ↓↑, A–Z, Cele mai noi, **Cele mai văzute**, Doar EN/RO, fără cele văzute; pe gen sau 18+ / AI / Pentru femei / bărbați / Asiatic (pe aplicații nu se poate: site-ul nu spune aplicația filmului). La fiecare deschidere vin singure **filmele noi** (cu NOU); o dată pe săptămână (la încărcat, dacă se poate) o verificare completă în fundal **scoate singură filmele dispărute** de pe site.
- 10.31: **FreeDrama**: în Bibliotecă nu mai apar „Încarcă toate” / „Următoarele 2.000” (pagina are deja cele 1.000 de filme ale ei; mergi mai departe cu ▶). Mesajul „📶 Conexiunea a căzut” apare doar când chiar pică internetul; când lista doar s-a terminat, se oprește singur („atât are lista acum”).
- 10.32: **FreeDrama**: reparat „Aici nu e nimic încă” când treci din Bibliotecă pe altă secțiune (ex. 18+): biblioteca răspundea și cererii noii pagini. Reparat: numărul de episoade lipsea la unele filme (dacă poza apărea mai târziu, nu mai primea eticheta).
- 10.33: **FreeDrama**: numărul de episoade apare la toate filmele chiar dacă aplicația pornește prea târziu în pagină: îl ia din Bibliotecă sau cere singură lista paginii de la site; plus refolosirea cardurilor de către site nu mai lasă eticheta greșită.
- 10.34: **FreeDrama**: numărul de episoade e citit și când site-ul îl trimite sub alt nume sau ca text (ex. cont logat) și potrivit după codul filmului; în panoul ⚙ apare un rând „Diagnostic episoade” dacă tot lipsesc.
- 10.35: **FreeDrama**: eticheta „🎬 N EP” mutată sus pe poster, pe același strat cu butonul 👁 (nu mai poate fi acoperită de site); dacă tot lipsesc numere, apare singur un mesaj „Diagnostic episoade”.
- 10.36: **FreeDrama**: reparat numărul de episoade lipsă la o parte din filme când lista vine din memorie (se citeau doar primele 500 din fiecare tranșă de 1.000).
- 10.37: **FreeDrama**: aplicația merge mai ușor: căutarea de rezervă a numărului de episoade rulează o singură dată pe pagină (max. 10 cereri, nu în timpul „Încarcă toate”), biblioteca e parcursă o singură dată, salvarea episoadelor se face rar, iar citirea datelor nu mai intră în pozele/categoriile fiecărui film. „Încarcă toate” pe 18+: 121 s → 38 s.
- 10.38: **FreeDrama**: secțiune nouă **🔥 HOT** în panoul ⚙: „Toate filmele HOT (din bibliotecă)” (toate filmele cu flăcări de pe site, cele mai fierbinți primele, pagini de 1.000) și „Doar HOT pe pagina asta” (ascunde restul filmelor din lista deschisă).
- 10.39: **FreeDrama**: „Înapoi” din orice serial / episod (și după ce ai trecut prin alte seriale în player) duce direct la lista de unde ai plecat, la filmul deschis (telefon și Windows). Reparat: temporizatorul salvării episoadelor (10.37) se încurca cu cel care ține minte poziția în listă.
- 10.40: **FreeDrama**: listă nouă **🔖 Mai târziu**: butonul 🔖 pe fiecare poster adaugă / scoate filmul; lista se deschide din ⚙ (cu ✕ pentru scos), iar Înapoi dintr-un film te aduce în ea. **🔥 HOT acum** refăcut: se ia proaspăt de la site (topul celor populare + topul 18+, la 6 ore), cele mai fierbinți primele, fără să mai depindă de bibliotecă (site-ul marchează doar câteva zeci de filme HOT odată).
- 10.41: **FreeDrama**: pe ecran lat (calculator / tabletă) grila are 6–8 filme pe rând (6 la 1366 px, 8 la 1920 px); pe telefon rămân 3. La fel și în „Mai târziu” / „HOT acum”.
- 10.42: **FreeDrama**: mai rapid în timpul „Încarcă toate”: nu mai citește tot textul paginii la 0,2 s, nu mai rescrie toată lista în memorie după fiecare 50 de filme (salvare la 15 s + la ieșire), nu mai forțează recalcularea paginii la fiecare film nou; desenarea etichetelor 18 s → 0,5 s pe același interval, blocajul maxim 1,1 s → 0,15–0,2 s. Stop răspunde la prima atingere și spune unde s-a oprit; butonul devine „Continuă de unde ai rămas”. Reparat (10.40): cardurile nu se mai actualizau după prima desenare (👁 / 🔖 nu-și schimbau culoarea).
- 10.43: **FreeDrama**: temă nouă **✨ Aurora** (implicită; celelalte rămân în ⚙ → Aspect): fundal cu lumini violet / roz, postere rotunjite cu umbră, bare de sus / jos ca sticla, butoane cu degrade. Etichete refăcute: „N EP” auriu sus-dreapta, 👁 și 🔖 ca iconițe desenate jos pe poster (nu se mai suprapun cu numărul), panoul ⚙ ca foaie de sticlă cu secțiuni clare; la fel „Mai târziu” / „HOT acum”, bara de încărcare și mesajele.
- 10.44: **FreeDrama**: mereu la vedere câte filme sunt încărcate și câte mai sunt: pe butonul ⚙ din margine („820 / 1.669 · mai sunt 849”, apoi „✓ toate 1.669”), în panou (cu timpul estimat), pe bara de încărcare și în mesajul de la Stop.
- 10.45: **FreeDrama**: listele încărcate nu mai sunt aruncate a doua zi (la „Populare” site-ul schimbă ordinea zilnic — acum filmele rămân, prima pagină nouă vine deasupra) și sunt ținute 30 de zile (nu 24 h), până la 70.000 de filme pe listă (fără rezumate, ca să încapă). „Încărcate” numără și filmele ținute minte (și după repornire), iar panoul spune clar „mai trebuie încărcate N” sau „✓ toate încărcate, nu mai e nevoie”; la liste foarte mari recomandă Biblioteca.
- 10.46: **FreeDrama**: reparat „Continuă” care derula la nesfârșit la „mai sunt 78”: la listele pe care site-ul le amestecă zilnic (Populare, 18+...) filmele lipsă nu mai sunt la coadă; acum, dacă lista se oprește dar mai lipsesc filme, aplicația le caută în ordinea stabilă „Noi” (cu bară „🔎 Caut filmele care lipsesc”), le adaugă în lista ținută minte și o reafișează completă. Din memorie filmele vin câte 500 (nu 1.000), ca telefonul să nu se blocheze la desenare.
- 10.47: **FreeDrama**: reparat „Fără conexiune” / „Ești offline” rămas pe ecran după ce revii în aplicație (din fundal sau din imaginea mică): când internetul e iar ok, aplicația apasă singură „Încearcă din nou” (întâi repede, apoi tot mai rar, de cel mult 6 ori pe pagină).
- 10.48: **FreeDrama**: lista „✓ Văzute” (în panou, lângă „Mai târziu” și HOT): doar filmele marcate văzut, cele mai recente primele, cu poză, ca să poți revedea ceva; ✕ scoate un film din ea. În „Mai târziu” fiecare film are butonul „✓ Văzut”, care îl mută la „Văzute”.
- 10.49: **FreeDrama**: sortarea merge peste tot: și în „Mai târziu”, „Văzute” și „HOT acum” (Adăugate recent / Episoade ↓ ↑ / Cele mai noi / Alfabetic A–Z / Cele mai văzute), aceeași alegere ca în panou.
- 10.50: **FreeDrama**: site-ul și-a schimbat adresa listelor (`/api/public/read/catalogue`), așa că aplicația nu mai recunoștea cererile: reparat (listele se țin iar minte, „Încarcă toate” cere iar bucăți mari). În plus, în timp ce site-ul desenează, aplicația aduce deja următoarele filme, și caută mult mai rar zona care se derulează (pe calculator: 18+ încărcat în 27 s în loc de 39 s). Căutare: site-ul arată doar primele ~45 de rezultate; „Încarcă toate” pe pagina de căutare aduce acum toate rezultatele (până la 1.000) într-o listă cu sortări.
- 10.51: aplicație nouă, **FreeDrama New** (Android `net.reelfren.freedramanew`, Windows `FreeDramaNew.exe`), care se instalează alături de FreeDrama: lista aplicației ca în **DramaFren** (căutare, genuri, „De văzut”, „Văzute”, Continuă, widget, backup), cu toate filmele de pe **freedrama.ai** (~71.000 + 18+). „Caută filme” le ia direct din lista site-ului (cca 110 filme/s, cu poză, titlu în română, episoade, categorii și eticheta 18+); filmele se văd în playerul site-ului, cu contul tău. FreeDrama rămâne neschimbată (site-ul cu panoul ⚙).
  - **Lista se actualizează singură**: la prima deschidere aduce toate filmele; apoi, la fiecare deschidere (cel mult o dată pe oră, și din oră în oră cât e deschisă) adaugă doar filmele noi (câteva secunde: citește doar cu cât a crescut lista site-ului). O dată la 3 zile, pe Wi-Fi și la încărcat (calculatorul: în priză), recitește toată lista și **scoate filmele care nu mai sunt pe site** — doar dacă a citit lista complet, fără erori. „Caută filme” face oricând citirea completă. La final: „FreeDrama: N filme noi · M scoase”.
- 10.52: **FreeDrama New** păstrează și **dublurile**: filmele cu aceeași poză (alt titlu/variantă pe site) nu mai sunt strânse într-unul singur — fiecare film de pe freedrama.ai apare separat. DramaFren/ReelFren grupează ca înainte.
- 10.53: **FreeDrama New** nu mai are filtrul **🧬 Dubluri**: nu mai apare bannerul „Alegi tu care rămâne” și nici ecranul de alegere; toate filmele rămân în listă (și cele cu același titlu sau poză), nimic nu se ascunde ca dublură.
- 10.54: **FreeDrama New** — citirea listei întregi (~73.000 de filme, cca 15 min) **continuă de unde a rămas** dacă e întreruptă (ecran stins, aplicația închisă), în loc s-o ia de la capăt; o reia singură la următoarea pornire / din jumătate în jumătate de oră până ajunge la capăt. Sus se vede progresul: „📥 citesc lista freedrama.ai: 40.100 / 73.143”.
- 10.55: **FreeDrama New** citește lista și **în fundal** (când te uiți la un film, ecran stins, altă aplicație): pagina ascunsă a robotului nu mai depinde de temporizatoare (pe care telefonul le încetinește la o dată pe minut), deci nu mai rămâne la ~40.000. Și de ~4 ori mai repede: 3 pagini deodată — lista întreagă (~73.000) în cca 4–5 min.
- 10.56: **FreeDrama New** (mai ales pe calculator) nu mai rămâne blocată la citirea listei (ex. la 5.800): o cerere fără răspuns se abandonează după 25 s și se reîncearcă (până la 8 ori, cu pauze tot mai mari dacă site-ul cere); dacă 3 minute nu mai avansează deloc, se oprește și data viitoare continuă de unde a rămas. Nu mai descarcă toate cele ~73.000 de postere ca să compare dublurile (nu se mai grupează oricum) — mai puțin trafic, site-ul nu mai limitează cererile.
- 10.57: **FreeDrama** și **FreeDrama New**: filmele merg **fără opriri** (fără rotița „D” în timpul episodului). Playerul site-ului aducea doar câteva secunde înainte; acum aplicația aduce din timp bucățile următoare (cca 90 s înainte, câte 3 deodată), iar playerul le primește pe loc din memorie. Același player și aceleași adrese ale site-ului.
- 10.58: **pe date mobile nu se mai descarcă nimic în fundal** (FreeDrama și FreeDrama New): fără descărcarea bibliotecii (~73.000 de filme), fără actualizarea listei FreeDrama New, fără verificarea filmelor noi (din 5 în 5 min și cea orară cu notificare), fără topul HOT, fără bucățile de film aduse din timp și fără liste preîncărcate — doar ce deschizi tu pe site. Pe Wi‑Fi totul merge ca înainte; aplicația vede singură când treci de pe una pe alta.
- 10.59: **FreeDrama** — pe **calculator** butoanele 🔖 „Mai târziu” și 👁 „Văzut” merg din nou (la trecerea cu mouse-ul site-ul punea peste ele rândul lui de butoane și clicul deschidea filmul): pe calculator stau acum sus în stânga posterului, iar clicul e recunoscut și dacă site-ul pune ceva peste. Pe fiecare poster scrie **limba**: „🔊 EN · 💬 sub EN” — 🔊 limba vorbită, 💬 subtitrarea (separată / scrisă în imagine); verde = vorbit în engleză/română, albastru = altă limbă cu subtitrare separată, roșu 🚫 = altă limbă cu subtitrarea scrisă în imagine.
- 10.60: **FreeDrama** — sortarea **„Cele mai noi”** pune acum toate filmele din listă în ordinea apariției pe site (înainte doar primele 50 erau ordonate, restul rămâneau în ordinea site-ului): aplicația citește ordinea secțiunii bucată cu bucată până găsește locul fiecărui film de pe ecran; pe lista mare de pe prima pagină deschide „Apariții noi”. **☑ Selectează mai multe filme** (în panoul ⚙, la „Listele mele”): atingi filmele (sau „Toate de pe ecran”), apoi le pui deodată la 🔖 „Mai târziu” sau 👁 „Văzute”.
- 10.61: **FreeDrama** — la **Înapoi** de la un film revii din nou la filmul de la care ai plecat, și cu sortarea „Cele mai noi” (pe telefon lista fugea la capăt și site-ul încărca filme la nesfârșit; acum filmul e ținut la mijlocul ecranului până se termină de încărcat lista, iar ordinea calculată se păstrează la întoarcere).
- 10.62: **FreeDrama** — ordonarea se face **doar la comandă** (când alegi o sortare, apeși „↻ Ordonează din nou” sau deschizi o listă) și apoi rămâne fixă: filmele încărcate mai jos se pun la coadă, nu se mai amestecă, iar în timpul filmelor nu mai ordonează nimic și nu mai apar mesaje. Ordinea standard e **„Cele mai noi”** (după vechimea pe platformă). Nou: **🎞 filtru după numărul de episoade** (în ⚙: „de la … până la …” sau rapid până la 30 / 30–60 / 60–100 / peste 100), merge împreună cu orice sortare, de ex. „Cele mai noi” + 25–52 episoade.
- 10.63: **FreeDrama (Windows)** — butoanele 🔖 „Mai târziu” și 👁 „Văzut” merg din nou pe toate posterele (și la 18+): la mouse deasupra, site-ul mărea poza, iar butoanele fugeau de sub mouse și ajungeau sub stratul care deschide filmul; acum poza nu se mai mărește sub ele.
- 10.64: **FreeDrama** — **HOT de mână**: butonul 🔥 de pe fiecare poster pune filmul în HOT sau îl scoate (și în „Selectează mai multe”: 🔥 HOT / Scoate din HOT); în lista 🔥 HOT, „✕ HOT” scoate filmul. Cele puse de tine rămân (📌), cele scoase nu mai revin când lista HOT se ia proaspăt de la site.
- 10.65: **FreeDrama** — când site-ul blochează pornirea episodului pe rețeaua ta (protecția Cloudflare a freedrama.ai, se întâmplă mai ales pe date mobile), aplicația spune clar ce s-a întâmplat (cu „↻ Reîncearcă”; dacă site-ul cere o verificare, „🛡 Verifică” deschide pagina site-ului ca s-o faci tu), în loc de rotița care se învârte la nesfârșit. Pe date mobile, aplicația trimite mult mai puține cereri singură: „Cele mai noi” se aplică doar când apeși tu, cu o singură cerere odată.
- 10.66: **FreeDrama** — în listele tale („Mai târziu”, „Văzute”, HOT) „Cele mai noi” nu mai pornește singur ordonarea peste toate filmele site-ului (cele ~88.000): ordonează după **data apariției** fiecărui film pe platformă, aflată doar când apeși „Cele mai noi” (o cerere pe film, o singură dată, apoi ținută minte). Sortarea aleasă într-o listă de-a ta nu mai reordonează pagina de dedesubt.
- 10.67: **FreeDrama** — filmele marcate 👁 „văzut” dispar de peste tot: categorii, căutare, bibliotecă și acum și din „Mai târziu” și HOT (și din numărul lor); rămân doar în lista „✓ Văzute”. Opțiunea „Arată-le” a fost scoasă. Dacă scoți un film din „Văzute”, apare din nou unde era.
- 10.68: **FreeDrama** — **📅 Cele mai noi din toată categoria, pe pagini de câte 100**: buton sus pe fiecare categorie / secțiune (și „Cele mai noi” din ⚙ îl deschide). Ordinea vine gata făcută de la site pentru toate filmele categoriei (ex. Dragoste: 3.330 filme = 34 de pagini), nu doar pentru cele câteva sute încărcate pe ecran; ⏮ ◀ ▶ ⏭ și „mergi la pagina”. Filmele văzute, filtrul de episoade și limba se aplică și aici; după Înapoi de la un film revii la aceeași pagină și același loc.
- 10.69: **FreeDrama** — pe pagina **📅 Cele mai noi** fiecare film are din nou 👁 „Văzut”, 🔥 HOT și 🔖 „Mai târziu” (cu titlul și poza salvate corect); filmul pus la „Văzute” dispare imediat din pagină. Mesajul „Ordonez…” al paginii de dedesubt nu mai apare peste listele tale.
- 10.70: **FreeDrama** — butonul „Mai târziu” de pe postere e acum același 🔖 ca în meniu (semnul de carte alb nu se recunoștea); pe pagina 📅 Cele mai noi e și o legendă: 👁 = Văzut · 🔥 = HOT · 🔖 = Mai târziu.
- 10.71: **FreeDrama** — biblioteca: 🌙 se descarcă / actualizează singură noaptea (00:00–07:00, doar pe Wi-Fi; pe Android și cu aplicația închisă); după prima descărcare ține minte și ia doar filmele noi + scoate ce a dispărut de pe site (câteva zeci de cereri, nu iar 130.000); Pauză rămâne pauză (nu mai pornește singură); buton 🗑 „Anulează și șterge” chiar în timpul descărcării; pe postere eticheta 🆕 azi / 1 zi … 5 zile de când a apărut filmul.
- 10.72: **FreeDrama** — biblioteca nu mai face site-ul să arate „Fără conexiune”: site-ul refuza (429, prea multe cereri) după ~120 de cereri rapide; acum cere în ritmul pe care site-ul îl acceptă (0,7 s între cereri, ~45 min pentru toată biblioteca), încetinește singură dacă site-ul se plânge, iar timpul rămas e calculat din ultimele 3 minute.
- 10.73: **FreeDrama** — căutarea: butoanele 🔥 / 🔖 / 👁 și etichetele stau pe poster (se agățau de iconița aplicației de lângă titlu și acopereau numele); filmele văzute dispar cu toată căsuța (nu mai rămân goluri și „N versiuni” plutind); eticheta EP coboară sub „N versiuni” / HOT ale site-ului.
- 10.74: **FreeDrama** — biblioteca ia absolut toate filmele: site-ul nu dă mai departe de 100.000 într-o listă (descărcarea se bloca la 100.050); restul, cele mai vechi, se iau acum de la coada fiecărei categorii. Actualizarea merge pe categorii (ajunge și la cele de după 100.000) și, înainte să scoată un film, întreabă site-ul dacă mai există — scoate doar ce nu mai merge.
- 10.75: **FreeDrama** — eticheta 🆕 azi / 1 zi … 5 zile apare acum pe pagina 📅 Cele mai noi și pe „Noi”: data apariției se ia de pe site doar pentru filmele de sus, până dă de 5 filme vechi la rând (câteva zeci de cereri). Ordinea rămâne cea a site-ului (de la cel mai nou); filmele mai vechi de 5 zile apar fără etichetă.
- 10.76: **FreeDrama** — sortare pe TOATĂ categoria: sus pe fiecare categorie / secțiune (și 18+) o bară „Sortează toată categoria”: 📅 Cele mai noi · 🎞 Episoade ↓ · 🎞 Episoade ↑ · 🔤 A–Z, pe pagini de câte 100, cu schimbarea sortării și din pagină. Fără bibliotecă, lista categoriei se ia o dată pe zi de la site (în ritmul acceptat de site); cu biblioteca descărcată se deschide imediat. Sortările din ⚙ fac același lucru pe o categorie.
- 10.77: **FreeDrama** — sortarea pe categorie (Episoade / A–Z) ia lista categoriei chiar de la site, nu din bibliotecă: la 18+ biblioteca găsea doar ~550 din 5.300 de filme (site-ul alege filmele 18+ după reguli care nu apar în datele din listă). Acum sortarea are aceleași filme ca „Cele mai noi”.
- 10.78: **FreeDrama** — sortările pe categorie sunt totale: înainte de sortare numărul de filme e comparat cu cel de pe site și, dacă diferă, lista se ia din nou (o listă veche / incompletă nu mai e folosită). Sus scrie câte filme are site-ul și câte sunt ascunse de filtre (văzute, episoade, limbă).
- 10.79: **FreeDrama** — 🌙 noaptea (00–07, Wi-Fi) biblioteca ia de la site lista fiecărei categorii și secțiuni (18+, For women / men, AI, Asian): adaugă filmele noi, actualizează episoadele, scoate filmele care nu mai apar nicăieri (după ce întreabă site-ul că nu mai există) și păstrează listele pentru sortare — ziua sortarea pe orice categorie se deschide imediat, fără să mai ia lista. Reia de unde a rămas dacă noaptea se întrerupe.
