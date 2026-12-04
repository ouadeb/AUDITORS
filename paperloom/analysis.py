"""Heuristic writing-quality tools: quality audit, style indicators, local
similarity check, and rule-based rewriting.

None of these use machine learning or call an external AI service — they are
plain text statistics and pattern matching. Two of them replace ideas that
cannot honestly be built as reliable products:

- "style_indicators" replaces "AI detection". No tool can reliably tell
  whether a text was written by a person or a language model; this only
  reports plain stylometric signals (repetition, sentence-length variance,
  vocabulary richness) and says so explicitly.
- "similarity_against" replaces "plagiarism checking". It only compares a
  text against the user's own documents/library notes stored locally — it
  has no web index and cannot detect plagiarism against external sources.
"""
import re
import statistics

_WORD_RE = re.compile(r"[A-Za-zÀ-ÖØ-öø-ÿ'’-]+")
_SENTENCE_SPLIT_RE = re.compile(r"[.!?…]+")
_VOWEL_GROUP_RE = re.compile(r"[aeiouyàâäéèêëïîôöùûüœæ]+", re.IGNORECASE)
_PASSIVE_RE = re.compile(
    r"\b(est|sont|était|étaient|fut|furent|a été|ont été|sera|seront)\s+\w*[ée](e|s|es)?\b",
    re.IGNORECASE,
)
_CITATION_RE = re.compile(r"\([A-ZÀ-Ü][\wÀ-ÿ.'’\s]*,?\s*(?:19|20)\d{2}\)")


def _words(text):
    return _WORD_RE.findall(text or "")


def _sentences(text):
    return [s.strip() for s in _SENTENCE_SPLIT_RE.split(text or "") if s.strip()]


def _syllable_estimate(word):
    return max(1, len(_VOWEL_GROUP_RE.findall(word)))


def quality_audit(text):
    """Real, rule-based writing metrics. Not an opinion on content quality."""
    text = text or ""
    words = _words(text)
    sentences = _sentences(text)
    wc = len(words)
    sc = max(1, len(sentences))

    avg_sentence_len = round(wc / sc, 1) if wc else 0.0
    syllables = sum(_syllable_estimate(w) for w in words)
    # Kandel & Moles' French adaptation of Flesch Reading Ease.
    readability = 207 - 1.015 * (wc / sc if sc else 0) - 73.6 * (syllables / wc if wc else 0)
    readability = round(max(0, min(100, readability)), 1) if wc else 0.0

    lower_words = [w.lower() for w in words]
    lexical_diversity = round(len(set(lower_words)) / wc, 3) if wc else 0.0

    passive_hits = len(_PASSIVE_RE.findall(text))
    passive_ratio = round((passive_hits / sc) * 100, 1) if sc else 0.0

    citation_hits = len(_CITATION_RE.findall(text))
    citation_density = round((citation_hits / wc) * 100, 2) if wc else 0.0

    if readability >= 70:
        readability_label = "Facile à lire"
    elif readability >= 45:
        readability_label = "Modérément complexe"
    else:
        readability_label = "Dense / complexe"

    flags = [
        {
            "ok": 12 <= avg_sentence_len <= 28,
            "label": "Longueur moyenne de phrase raisonnable",
            "hint": "Visez environ 15 à 25 mots par phrase pour un texte académique lisible.",
        },
        {
            "ok": lexical_diversity >= 0.35,
            "label": "Vocabulaire suffisamment varié",
            "hint": "Le texte répète souvent les mêmes mots ; variez le vocabulaire.",
        },
        {
            "ok": passive_ratio <= 40,
            "label": "Usage raisonnable de la voix passive",
            "hint": "Une proportion élevée de tournures passives peut alourdir le style.",
        },
        {
            "ok": citation_hits > 0,
            "label": "Contient des citations entre parenthèses (Auteur, année)",
            "hint": "Ajoutez des références pour appuyer vos affirmations.",
        },
    ]

    return {
        "word_count": wc,
        "sentence_count": sc,
        "avg_sentence_length": avg_sentence_len,
        "readability_score": readability,
        "readability_label": readability_label,
        "lexical_diversity": lexical_diversity,
        "passive_ratio": passive_ratio,
        "citation_density_per_100w": citation_density,
        "flags": flags,
    }


def style_indicators(text):
    """Plain stylometric signals. NOT an AI-content detector — see module docstring."""
    text = text or ""
    words = [w.lower() for w in _words(text)]
    sentences = _sentences(text)
    wc = len(words)

    bigrams = list(zip(words, words[1:])) if wc > 1 else []
    repeated_bigrams = wc and bigrams and (
        len(bigrams) - len({b for b in bigrams})
    )
    repetition_rate = round((repeated_bigrams / len(bigrams)) * 100, 1) if bigrams else 0.0

    sentence_lengths = [len(_WORD_RE.findall(s)) for s in sentences]
    length_variance = round(statistics.pstdev(sentence_lengths), 1) if len(sentence_lengths) > 1 else 0.0

    lexical_diversity = round(len(set(words)) / wc, 3) if wc else 0.0
    avg_word_len = round(sum(len(w) for w in words) / wc, 2) if wc else 0.0

    signals = [
        {
            "label": "Taux de répétition de paires de mots",
            "value": f"{repetition_rate}%",
            "note": "Élevé peut indiquer un style répétitif — ne prouve rien à lui seul.",
        },
        {
            "label": "Variance de longueur des phrases",
            "value": length_variance,
            "note": "Une variance faible signale des phrases de longueur homogène — indicatif seulement.",
        },
        {
            "label": "Richesse lexicale (type/token)",
            "value": lexical_diversity,
            "note": "Proportion de mots distincts sur le total de mots.",
        },
        {
            "label": "Longueur moyenne des mots",
            "value": f"{avg_word_len} caractères",
            "note": "",
        },
    ]

    return {
        "signals": signals,
        "disclaimer": (
            "Ces signaux sont purement statistiques et indicatifs. Aucun outil, y compris "
            "celui-ci, ne peut détecter de façon fiable si un texte a été écrit par une IA. "
            "Ne vous en servez pas pour accuser qui que ce soit de fraude."
        ),
    }


def _shingles(text, n=8):
    words = _words(text)
    if len(words) < n:
        return {" ".join(w.lower() for w in words)} if words else set()
    return {" ".join(w.lower() for w in words[i:i + n]) for i in range(len(words) - n + 1)}


def similarity_against(text, corpus):
    """corpus: list of {"id", "label", "text"}. Local comparison only — see module docstring."""
    target = _shingles(text)
    matches = []
    for item in corpus:
        other = _shingles(item.get("text", ""))
        if not target or not other:
            overlap = 0.0
        else:
            overlap = round((len(target & other) / len(target)) * 100, 1)
        if overlap > 0:
            matches.append({"id": item.get("id"), "label": item.get("label", ""), "overlap_pct": overlap})
    matches.sort(key=lambda m: -m["overlap_pct"])
    return {
        "matches": matches[:10],
        "disclaimer": (
            "Comparaison locale uniquement, contre vos propres documents et références "
            "enregistrées. Aucune base de données externe ni le web ne sont consultés : "
            "ceci n'est pas un détecteur de plagiat académique complet."
        ),
    }


_SYNONYMS = {
    "important": ["significatif", "essentiel", "notable"],
    "montre": ["révèle", "indique", "fait apparaître"],
    "montrent": ["révèlent", "indiquent", "font apparaître"],
    "cependant": ["toutefois", "néanmoins", "or"],
    "donc": ["ainsi", "par conséquent", "dès lors"],
    "en effet": ["de fait", "effectivement"],
    "beaucoup": ["de nombreux", "un grand nombre de"],
    "problème": ["difficulté", "enjeu"],
    "étude": ["recherche", "travail"],
    "résultat": ["conclusion", "constat"],
    "résultats": ["conclusions", "constats"],
    "utilise": ["emploie", "mobilise"],
    "utilisent": ["emploient", "mobilisent"],
    "permet": ["autorise", "rend possible"],
    "permettent": ["autorisent", "rendent possible"],
    "souligne": ["met en évidence", "relève"],
    "soulignent": ["mettent en évidence", "relèvent"],
    "nécessaire": ["indispensable", "requis"],
    "différent": ["distinct", "autre"],
    "différents": ["distincts", "divers"],
    "actuellement": ["à l'heure actuelle", "de nos jours"],
    "finalement": ["en définitive", "au final"],
}


def rewrite_text(text):
    """Deterministic rule-based paraphrase: common-word synonym substitution.

    This is mechanical, not an AI rewrite — see module docstring for why.
    """
    text = text or ""

    def repl(match):
        word = match.group(0)
        key = word.lower()
        options = _SYNONYMS.get(key)
        if not options:
            return word
        idx = len(word) % len(options)
        choice = options[idx]
        if word[0].isupper():
            choice = choice[0].upper() + choice[1:]
        return choice

    pattern = re.compile(
        r"\b(" + "|".join(sorted((re.escape(k) for k in _SYNONYMS), key=len, reverse=True)) + r")\b",
        re.IGNORECASE,
    )
    rewritten = pattern.sub(repl, text)
    changed = sum(1 for a, b in zip(text.split(), rewritten.split()) if a != b)
    return {
        "rewritten": rewritten,
        "changed_word_count": changed,
        "disclaimer": (
            "Reformulation mécanique par substitution de synonymes courants (pas une IA "
            "générative). Relisez et adaptez le résultat — le sens de certaines phrases "
            "peut nécessiter un ajustement manuel."
        ),
    }
