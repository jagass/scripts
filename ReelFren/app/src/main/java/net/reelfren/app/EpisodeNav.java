package net.reelfren.app;

import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Recunoaste adresele care sunt episoade diferite ale aceluiasi film (ex. /ep-3 si /ep-4, ?episode=2 si ?episode=5). */
final class EpisodeNav {
    private EpisodeNav() { }

    private static final Pattern EP = Pattern.compile(
            "([?&](?:ep|episode|eps|e|episodeNumber|episode_number|episodeNo|index|num|no|chapter)=)\\d+"
                    + "|(/(?:ep|episode|episodes|eps|e|chapter|episodio|capitulo)[/_-]?)\\d+(?=[/?#]|$)",
            Pattern.CASE_INSENSITIVE);
    private static final Pattern TOK = Pattern.compile("[A-Za-z0-9]+");

    static boolean sameFilm(String a, String b) {
        if (a == null || b == null) return false;
        a = noHash(a); b = noHash(b);
        if (a.equals(b)) return true;
        // 1) cu marcaj de episod in adresa: la fel dupa ce scoatem numarul episodului
        String ea = stripEp(a), eb = stripEp(b);
        if (ea != null && ea.equals(eb)) return true;
        // 2) adrese identice cu exceptia unui singur numar mic (numarul episodului, max. 4 cifre)
        java.util.List<String> ta = tokens(a), tb = tokens(b);
        if (ta.size() != tb.size()) return false;
        int diff = 0;
        for (int i = 0; i < ta.size(); i++) {
            String x = ta.get(i), y = tb.get(i);
            if (x.equals(y)) continue;
            if (++diff > 1) return false;
            if (!x.matches("\\d{1,4}") || !y.matches("\\d{1,4}")) return false;
        }
        return diff == 1;
    }

    private static final Pattern EP_NUM = Pattern.compile(
            "[?&](?:ep|episode|eps|e|episodeNumber|episode_number|episodeNo|index|num|no|chapter)=(\\d{1,4})(?!\\d)"
                    + "|/(?:ep|episode|episodes|eps|e|chapter)[/_-]?(\\d{1,4})(?=[/?#]|$)",
            Pattern.CASE_INSENSITIVE);

    /** numarul episodului din adresa (0 = nu se vede) */
    static int epNumber(String u) {
        if (u == null) return 0;
        Matcher m = EP_NUM.matcher(u);
        if (!m.find()) return 0;
        try { return Integer.parseInt(m.group(1) != null ? m.group(1) : m.group(2)); } catch (Exception e) { return 0; }
    }

    private static String noHash(String u) {
        int i = u.indexOf('#');
        return i < 0 ? u : u.substring(0, i);
    }

    private static String stripEp(String u) {
        Matcher m = EP.matcher(u);
        if (!m.find()) return null;
        StringBuffer sb = new StringBuffer();
        m.reset();
        while (m.find()) m.appendReplacement(sb, Matcher.quoteReplacement(m.group(1) != null ? m.group(1) : m.group(2)) + "#");
        m.appendTail(sb);
        return sb.toString();
    }

    private static java.util.List<String> tokens(String u) {
        java.util.List<String> l = new java.util.ArrayList<>();
        Matcher m = TOK.matcher(u);
        while (m.find()) l.add(m.group());
        return l;
    }
}
