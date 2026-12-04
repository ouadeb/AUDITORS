"""Decompose a research subject/title into interchangeable keyword groups.

This is a rule-based lexical tool: a hand-built dictionary of academic,
economic, management and public-governance terms (French + English), used
to split a research subject into independent "concepts", each with a set
of interchangeable synonyms/translations, plus ready-to-use boolean search
queries for scientific databases. It is NOT an AI summarizer — it is a
deterministic dictionary lookup, and results should always be reviewed and
adjusted by the user.
"""
import re
import unicodedata

STOPWORDS_FR = {
    "a", "au", "aux", "avec", "ce", "ces", "cet", "cette", "d", "dans", "de",
    "des", "du", "elle", "en", "entre", "et", "eux", "il", "ils", "j", "l",
    "la", "le", "les", "leur", "leurs", "lui", "ma", "mais", "me", "meme",
    "mes", "moi", "mon", "ne", "nos", "notre", "nous", "on", "ou", "par",
    "pas", "plus", "pour", "qu", "que", "qui", "sa", "se", "ses", "si",
    "son", "sous", "sur", "ta", "te", "tes", "toi", "ton", "tu", "un",
    "une", "vos", "votre", "vous", "c", "s", "n", "y", "est", "sont",
    "etre", "ete", "avoir", "a", "aux",
}
FILLER_WORDS = {
    "cas", "etude", "analyse", "role", "place", "apport", "contribution",
    "approche", "perspective", "regard", "exemple", "convention",
}
_ELISIONS = {"d", "l", "j", "n", "c", "m", "t", "qu", "s"}

# (trigger phrase, group_key) — trigger is matched as a case/accent-insensitive
# substring. Longer triggers are tried first so multi-word phrases win over
# their component words.
_DICTIONARY = {
    "impact_effet": {
        "label": "Impact / effet",
        "triggers": ["incidence", "impact", "effet de", "influence de"],
        "fr": ["incidence", "impact", "effet", "influence"],
        "en": ["impact", "effect", "influence"],
    },
    "dependance": {
        "label": "Dépendance / exposition",
        "triggers": ["dependance", "exposition financiere", "vulnerabilite financiere"],
        "fr": ["dépendance", "exposition financière", "vulnérabilité financière"],
        "en": ["dependency", "dependence", "reliance", "financial vulnerability"],
    },
    "subventions_exploitation": {
        "label": "Subventions d'exploitation",
        "triggers": [
            "subvention d'exploitation", "subventions d'exploitation",
            "subvention publique", "aide publique", "transfert public",
            "financement public",
        ],
        "fr": [
            "subventions d'exploitation", "subventions publiques",
            "aides publiques", "financement public",
        ],
        "en": [
            "operating subsidies", "operating subsidy", "public subsidies",
            "government grants", "public funding",
        ],
    },
    "maitrise_ouvrage_deleguee": {
        "label": "Maîtrise d'ouvrage déléguée",
        "triggers": [
            "maitrise d'ouvrage deleguee", "convention de maitrise d'ouvrage",
            "delegation de maitrise d'ouvrage", "gestion deleguee de projet",
        ],
        "fr": [
            "maîtrise d'ouvrage déléguée", "délégation de maîtrise d'ouvrage",
            "convention de maîtrise d'ouvrage",
        ],
        "en": [
            "delegated project ownership", "delegated contracting authority",
            "delegated project management agreement",
        ],
    },
    "performance_financiere": {
        "label": "Performance financière",
        "triggers": [
            "performance financiere", "rentabilite", "resultat financier",
            "resultats financiers", "sante financiere",
        ],
        "fr": [
            "performance financière", "rentabilité", "résultats financiers",
            "santé financière",
        ],
        "en": [
            "financial performance", "profitability", "financial results",
            "financial health",
        ],
    },
    "entreprise_publique": {
        "label": "Entreprise publique / société d'État",
        "triggers": [
            "societe d'etat", "entreprise publique", "entreprise d'etat",
            "societe publique", "societe nationale", "societe d'economie mixte",
        ],
        "fr": [
            "société d'État", "entreprise publique", "entreprise d'État",
            "société nationale",
        ],
        "en": [
            "state-owned enterprise", "SOE", "public enterprise",
            "state enterprise",
        ],
    },
    "gouvernance": {
        "label": "Gouvernance",
        "triggers": ["gouvernance d'entreprise", "gouvernance publique", "gouvernance"],
        "fr": ["gouvernance", "gouvernance d'entreprise", "gouvernance publique"],
        "en": ["governance", "corporate governance", "public governance"],
    },
    "audit_interne": {
        "label": "Audit interne",
        "triggers": ["audit interne", "controle interne"],
        "fr": ["audit interne", "contrôle interne"],
        "en": ["internal audit", "internal control"],
    },
    "audit_externe": {
        "label": "Audit externe / commissariat aux comptes",
        "triggers": ["audit externe", "commissariat aux comptes", "commissaire aux comptes"],
        "fr": ["audit externe", "commissariat aux comptes"],
        "en": ["external audit", "statutory audit"],
    },
    "efficacite_efficience": {
        "label": "Efficacité / efficience",
        "triggers": ["efficacite", "efficience"],
        "fr": ["efficacité", "efficience"],
        "en": ["effectiveness", "efficiency"],
    },
    "autonomie_financiere": {
        "label": "Autonomie financière",
        "triggers": ["autonomie financiere", "independance financiere"],
        "fr": ["autonomie financière", "indépendance financière"],
        "en": ["financial autonomy", "financial independence"],
    },
    "endettement": {
        "label": "Endettement / dette",
        "triggers": ["endettement", "dette publique", "niveau d'endettement"],
        "fr": ["endettement", "dette publique"],
        "en": ["indebtedness", "public debt", "leverage"],
    },
    "gestion_risques": {
        "label": "Gestion des risques",
        "triggers": ["gestion des risques", "risque financier", "risques financiers"],
        "fr": ["gestion des risques", "risque financier"],
        "en": ["risk management", "financial risk"],
    },
    "transparence_redevabilite": {
        "label": "Transparence / redevabilité",
        "triggers": ["transparence", "redevabilite", "reddition de comptes"],
        "fr": ["transparence", "redevabilité", "reddition de comptes"],
        "en": ["transparency", "accountability"],
    },
    "etats_financiers": {
        "label": "États financiers / comptabilité",
        "triggers": ["etats financiers", "comptabilite publique", "reporting financier"],
        "fr": ["états financiers", "comptabilité publique", "reporting financier"],
        "en": ["financial statements", "public accounting", "financial reporting"],
    },
    "tresorerie_liquidite": {
        "label": "Trésorerie / liquidité",
        "triggers": ["tresorerie", "liquidite", "solvabilite"],
        "fr": ["trésorerie", "liquidité", "solvabilité"],
        "en": ["cash flow", "liquidity", "solvency"],
    },
    "investissement_public": {
        "label": "Investissement public",
        "triggers": ["investissement public", "depense publique", "depenses publiques"],
        "fr": ["investissement public", "dépense publique"],
        "en": ["public investment", "public expenditure"],
    },
    "partenariat_public_prive": {
        "label": "Partenariat public-privé",
        "triggers": ["partenariat public-prive", "partenariat public prive", "ppp"],
        "fr": ["partenariat public-privé"],
        "en": ["public-private partnership", "PPP"],
    },
    "delegation_service_public": {
        "label": "Délégation de service public",
        "triggers": ["delegation de service public", "concession de service public"],
        "fr": ["délégation de service public", "concession de service public"],
        "en": ["public service delegation", "public service concession"],
    },
    "decentralisation": {
        "label": "Décentralisation",
        "triggers": ["decentralisation", "deconcentration"],
        "fr": ["décentralisation", "déconcentration"],
        "en": ["decentralization", "deconcentration"],
    },
    "politique_publique": {
        "label": "Politique publique",
        "triggers": ["politique publique", "politiques publiques", "reforme publique"],
        "fr": ["politique publique", "réforme publique"],
        "en": ["public policy", "public reform"],
    },
    "secteur_public": {
        "label": "Secteur public",
        "triggers": ["secteur public", "service public"],
        "fr": ["secteur public", "service public"],
        "en": ["public sector", "public service"],
    },
    "privatisation": {
        "label": "Privatisation",
        "triggers": ["privatisation"],
        "fr": ["privatisation"],
        "en": ["privatization"],
    },
    "developpement_durable": {
        "label": "Développement durable / RSE",
        "triggers": ["developpement durable", "responsabilite sociale", "rse"],
        "fr": ["développement durable", "responsabilité sociale des entreprises"],
        "en": ["sustainable development", "corporate social responsibility", "CSR"],
    },
    "performance_organisationnelle": {
        "label": "Performance organisationnelle",
        "triggers": ["performance organisationnelle", "performance globale"],
        "fr": ["performance organisationnelle", "performance globale"],
        "en": ["organizational performance", "overall performance"],
    },
    "capital_humain": {
        "label": "Capital humain / ressources humaines",
        "triggers": ["capital humain", "ressources humaines", "gestion des ressources humaines"],
        "fr": ["capital humain", "ressources humaines"],
        "en": ["human capital", "human resources"],
    },
    "innovation_numerique": {
        "label": "Innovation / transformation numérique",
        "triggers": ["transformation numerique", "digitalisation", "innovation technologique"],
        "fr": ["transformation numérique", "digitalisation"],
        "en": ["digital transformation", "digitalization", "innovation"],
    },
    "competitivite_croissance": {
        "label": "Compétitivité / croissance économique",
        "triggers": ["competitivite", "croissance economique"],
        "fr": ["compétitivité", "croissance économique"],
        "en": ["competitiveness", "economic growth"],
    },
    "corruption_fraude": {
        "label": "Corruption / fraude",
        "triggers": ["corruption", "fraude", "detournement de fonds"],
        "fr": ["corruption", "fraude"],
        "en": ["corruption", "fraud"],
    },
    "conformite": {
        "label": "Conformité réglementaire",
        "triggers": ["conformite reglementaire", "conformite", "compliance"],
        "fr": ["conformité réglementaire"],
        "en": ["regulatory compliance", "compliance"],
    },
}

_TRIGGER_TO_GROUP = []
for _key, _entry in _DICTIONARY.items():
    for _trig in _entry["triggers"]:
        _TRIGGER_TO_GROUP.append((_trig, _key))
_TRIGGER_TO_GROUP.sort(key=lambda t: len(t[0]), reverse=True)

_ACRONYM_RE = re.compile(r"\b[A-Z]{2,}\b")
_YEAR_RANGE_RE = re.compile(r"\(?\b(1[89]\d{2}|20\d{2})\s*[-–—àa]\s*(1[89]\d{2}|20\d{2})\b\)?")
_WORD_RE = re.compile(r"[a-zà-ÿ]+(?:'[a-zà-ÿ]+)?")


def _strip_accents(s):
    decomposed = unicodedata.normalize("NFKD", s)
    return "".join(ch for ch in decomposed if not unicodedata.combining(ch))


def _quote_if_phrase(term):
    return f'"{term}"' if " " in term.strip() else term


def decompose_subject(text):
    text = (text or "").strip()
    if not text:
        return {"groups": [], "period": None, "case_terms": [], "query_fr": "", "query_en": ""}

    acronyms = sorted(set(_ACRONYM_RE.findall(text)))

    year_match = _YEAR_RANGE_RE.search(text)
    period = None
    norm = _strip_accents(text).lower()
    if year_match:
        period = {"start": year_match.group(1), "end": year_match.group(2)}
        start, end = year_match.span()
        norm = norm[:start] + (" " * (end - start)) + norm[end:]

    for acro in acronyms:
        norm = re.sub(r"\b" + re.escape(acro.lower()) + r"\b", lambda m: " " * len(m.group(0)), norm)

    matched_keys = []
    for trig, key in _TRIGGER_TO_GROUP:
        trig_norm = _strip_accents(trig).lower()
        pattern = re.compile(r"\b" + re.escape(trig_norm).replace(r"\ ", r"\s+") + r"\b")
        m = pattern.search(norm)
        if m:
            if key not in matched_keys:
                matched_keys.append(key)
            start, end = m.span()
            norm = norm[:start] + (" " * (end - start)) + norm[end:]

    def _is_noise(word):
        candidates = {word}
        if "'" in word:
            prefix, _, suffix = word.partition("'")
            if prefix in _ELISIONS and suffix:
                candidates.add(suffix)
            else:
                candidates.add(word.replace("'", ""))
        for c in list(candidates):
            if len(c) > 3 and c.endswith("s"):
                candidates.add(c[:-1])
        return any(
            len(c) <= 2 or c in STOPWORDS_FR or c in FILLER_WORDS
            for c in candidates
        )

    leftover = []
    seen_leftover = set()
    for w in _WORD_RE.findall(norm):
        if _is_noise(w):
            continue
        if w in seen_leftover:
            continue
        seen_leftover.add(w)
        leftover.append(w)

    groups = []
    for key in matched_keys:
        entry = _DICTIONARY[key]
        groups.append({
            "label": entry["label"],
            "fr": entry["fr"],
            "en": entry["en"],
        })
    for w in leftover:
        groups.append({
            "label": w.capitalize(),
            "fr": [w],
            "en": [],
            "unlisted": True,
        })

    def _group_query(terms):
        if not terms:
            return ""
        if len(terms) == 1:
            return _quote_if_phrase(terms[0])
        return "(" + " OR ".join(_quote_if_phrase(t) for t in terms) + ")"

    query_fr = " AND ".join(q for q in (_group_query(g["fr"]) for g in groups) if q)
    query_en = " AND ".join(q for q in (_group_query(g["en"]) for g in groups if g["en"]) if q)
    quick_terms = [g["fr"][0] for g in groups if g["fr"]]

    return {
        "groups": groups,
        "period": period,
        "case_terms": acronyms,
        "query_fr": query_fr,
        "query_en": query_en,
        "quick_search": " ".join(quick_terms),
    }
