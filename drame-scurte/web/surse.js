// AICI se schimbă cel mai ușor aplicația: ce caută pe YouTube, genurile și ce se exclude.

const DURATA_MINIMA_MIN = 45;      // filmele mai scurte nu intră niciodată în catalog
const VECHIME_MAXIMA_ANI = 3;      // înainte de asta nu existau drame scurte, doar filme obișnuite
const ORE_INTRE_ACTUALIZARI = 3;   // cât de des caută singură filme noi
const ORE_INTRE_VERIFICARI = 22;   // cât de des verifică dacă filmele din catalog mai există pe YouTube
const CANALE_PE_RUNDA = 200;       // canale verificate la o actualizare; se iau pe rând, până trec toate

const CAUTARI = [
  "short drama full movie eng sub",
  "short drama full movie english dub",
  "mini drama full episodes",
  "chinese short drama full movie eng sub",
  "korean short drama full movie eng sub",
  "ceo billionaire short drama full movie",
  "contract marriage short drama full",
  "revenge short drama full movie",
  "reborn rebirth short drama full movie",
  "hidden identity heiress short drama full",
  "mafia boss short drama full movie",
  "werewolf alpha short drama full movie",
  "vampire short drama full movie",
  "historical palace short drama full eng sub",
  "fantasy cultivation short drama full eng sub",
  "war god short drama full movie",
  "pregnant twins baby short drama full",
  "campus school short drama full movie",
  "doctor medical short drama full movie",
  "time travel short drama full movie",
  "reelshort full movie",
  "dramabox full movie",
  "drame scurte film complet dublat romana",
  "drama scurta film complet subtitrat romana",
  "miliardar drama complet dublat in romana",
  "【Complet】 iubire dragoste miliardar drama",
  "ai drama full movie she left him",
  "ai short drama husband betrayal full story",
  "wife leaves cheating husband full drama",
  "girlfriend chose another man drama full movie",
  "divorce regret ex husband short drama full",
  "family favors sister drama full movie",
  "fake heiress real heiress drama full movie",
  "mother in law bully drama full movie",
  "poor man secretly rich drama full movie",
  "single dad ceo drama full movie",
  "goodshort full movie",
  "shortmax full movie",
  "netshort full movie",
  "flextv full movie",
  "kalos tv full movie",
  "drama scurta dublata in romana film complet iubire",
  "vertical drama full movie love story",
  "enemies to lovers short drama full movie",
  "arranged marriage mafia drama full movie",
  "system urban drama full movie eng dub"
];

// [nume afișat, cuvinte din titlu]. Un film poate avea mai multe genuri.
const GENURI = [
  ["Vârcolaci și vampiri", /werewol|\bwol(f|ves)\b|\balphas?\b|\bluna\b|lycan|vampire?|v[aâ]rcolac|fated mate/i],
  ["Mafia", /mafi|mob boss|gangster|godfather|underworld|\bdon's\b/i],
  ["Renaștere și timp", /reborn|rebirth|transmigrat|time[- ]?travel|past life|second life|back in time|went back|rena[sș]|ren[aă]scut|via[tț]a trecut/i],
  ["Istoric și regal", /emperor|empress|princess|\bprince\b|palace|concubine|dynasty|ancient|crown|\bking\b|\bqueen\b|\bduke\b|royal|[iî]mp[aă]r[aă]t|prin[tț]|regin[aă]|\brege|palat/i],
  ["Fantezie și puteri", /magic|witch|\bmage\b|immortal|cultivat|dragon|talisman|x-ray|mermaid|superpower|divine|goddess|sees the future|\bsystem\b|\bdemon|fairy|vr[aă]j|zei[tț]|puteri|nemuritor/i],
  ["Acțiune", /marshal|war god|god of war|kung ?fu|martial|soldier|assassin|killer|commander|bodyguard|warrior|special forces|maestr|r[aă]zboi|lupt[aă]tor/i],
  ["Medical", /doctor|\bnurse|surgeon|hospital|\bmedic|\bheal(er|s|ed)?\b|spital/i],
  ["Liceu și campus", /campus|school|student|college|academy|professor|university|scholarship|[sș]coal|liceu|profesor/i],
  ["Miliardari și CEO", /\bceo\b|billionaire|millionaire|tycoon|\brich\b|wealthy|wealth|heir(ess)?\b|heirs\b|miliardar|bogat|titanul|avere/i],
  ["Familie și copii", /\bbab(y|ies)\b|twins?\b|triplet|daughter|\bsons?\b|mother|\bmom|\bdad|father|pregnan|\bkids?\b|\bchild|little girl|family|copi[il]|gravid|feti[tț]|\bmam[aă]|\btat[aăl]|famili|p[aă]rin[tț]/i],
  ["Căsătorie", /marr(y|i)|\bwed|husband|\bwife|bride|groom|divorc|fianc|c[aă]s[aă]tor|m[aă]rit|nunt[aă]|\bso[tț](ul|ie|ia|ii)?\b|mireas|logod/i],
  ["Răzbunare și trădare", /reveng|vengeance|betray|regret|cheat|mistress|humiliat|mocked|abandon|dumped|kneel|\bleft (me|him|her|us|for)\b|\bex\b|affair|chose (him|her|another)|walked away|r[aă]zbun|tr[aă]dat|[iî]n[sș]el|dispre[tț]/i],
  ["Identitate ascunsă", /hidden|\bhid\b|secret|disguis|identity|unaware|pretend|poses? as|(didn.t|never|not|no one) kn[eo]w|little did|undercover|ascun[sd]|f[aă]r[aă] s[aă] [sș]tie|nu [sș]tia/i],
  ["Romantic", /\blov(e|es|ed|ers?|ing)\b|romance|romantic|kiss|crush|obsess|spoil|iubi|dragoste|[iî]ndr[aă]gosti/i]
];
const GEN_IMPLICIT = "Alte drame";

// Rezultate care nu sunt drame scurte.
const EXCLUSE = /manhwa|manhua|webtoon|\banime\b|ghibli|\brecap|explained|explain\b|trailer|podcast|karaoke|playlist|soundtrack|gameplay|reaction|audiobook|audio ?story|documentar|bedtime|cartoon|lyrics|telenovel|stand-?up|\bnews\b/i;

// Un film fără gen recunoscut este păstrat doar dacă titlul arată a dramă.
const PARE_DRAMA = /drama|full|movie|episod|\bsub\b|\bdub\b|complet|dublat|subtitrat|reelshort/i;

// Canalele cu un asemenea nume sunt de drame: de pe ele intră toate filmele destul de lungi, oricum s-ar numi.
const CANAL_DE_DRAME = /drama|drame|short(s|tv|max|film)|reel|theat(er|re)|playhouse|novel|romance|iubire|pove[sș]ti|短剧|短劇|劇場|剧场/i;

// Cum se recunosc singure filmele asiatice. YouTube nu spune ce personaje apar, deci se strâng dovezi:
// - sigure: titlul sau canalul o spune, ori limba vorbită e asiatică;
// - slabe: textul descrierii, numele din descriere, etichetele. Multe canale pun „#chinesedrama” la orice film,
//   așa că una singură nu ajunge, trebuie cel puțin două feluri diferite.
const ASIA_SCRIS = /[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/;
const ASIA_CUVINTE = /\b(chinese|china|korean?|japan(ese)?|thai(land)?|taiwan(ese)?|vietnam(ese)?|asian|mandarin|cantonese|[ck]-?dramas?|wuxia|xianxia|shaolin|chinez\w*|core(ea|ean\w*)|japonez\w*|asiatic\w*)\b/i;
const ASIA_NUME = /\b(mr|mrs|ms|miss|ceo|president|master|madam)\.? (gu|fu|lu|huo|shen|lin|chen|zhou|zhao|xu|wang|zhang|jiang|qin|xiao|cheng|pei|feng|liu)\b/i;
const ASIA_SUBTITRARE = /\b(chinese|korean|japanese|thai|vietnamese|mandarin)[ -]?(sub(s|bed|titles?)?|cc)\b/gi;   // spune limba subtitrării, nu a filmului
const LIMBI_ASIATICE = /^(zh|yue|cmn|ko|ja|th|vi)\b/i;
const VERSIUNE_ASIATICE = 2;       // la schimbarea regulilor de mai sus se mărește, ca să se reverifice tot catalogul

// Canale lămurite deja (numele exact -> 1 asiatic, 0 nu). Alegerile făcute în aplicație au întâietate.
const CANALE_STIUTE = {
  "PinkPetal Drama": 1, "Dragon King Drama": 1, "Dragon Lord Drama": 1,
  "Mini Drama777": 0, "Dragon X-No1Drama": 0, "Supreme Boss Dramas": 0
};
