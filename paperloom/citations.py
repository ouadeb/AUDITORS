"""Heuristic citation-completeness analysis.

This does not verify that a reference is real or accurate — it only checks
whether a pasted citation string contains the structural elements a complete
bibliographic reference is expected to have (author, year, title, source,
locator). It is a completeness/formatting aid, not a fact-checker.
"""
import re

_YEAR_RE = re.compile(r"\b(1[89]\d{2}|20\d{2})\b")
_AUTHOR_RE = re.compile(r"^[A-ZÀ-Ü][\wÀ-ÿ'’-]+,?\s*[A-ZÀ-Ü]\.?")
_ET_AL_RE = re.compile(r"\bet al\.?", re.IGNORECASE)
_QUOTED_TITLE_RE = re.compile(r"[\"“].{6,}[\"”]")
_COLON_TITLE_RE = re.compile(r":\s*[A-ZÀ-Ü]")
_SOURCE_RE = re.compile(
    r"(journal|revue|press|éditions|university|université|vol\.?|pp\.?|conference|actes|thèse|rapport)",
    re.IGNORECASE,
)
_LOCATOR_RE = re.compile(r"(doi|https?://|pp\.?\s*\d|p\.\s*\d|vol\.?\s*\d)", re.IGNORECASE)


def analyze_citation(raw_text):
    text = (raw_text or "").strip()
    checks = []

    has_year = bool(_YEAR_RE.search(text))
    checks.append({
        "ok": has_year,
        "label": "Contient une année de publication plausible",
        "hint": "Ajoutez l'année entre parenthèses, ex. (2021).",
    })

    has_author = bool(_AUTHOR_RE.search(text)) or bool(_ET_AL_RE.search(text))
    checks.append({
        "ok": has_author,
        "label": "Commence par un nom d'auteur identifiable",
        "hint": "Format attendu : Nom, Initiale. (ex. Ouédraogo, K.)",
    })

    has_title = (
        bool(_QUOTED_TITLE_RE.search(text))
        or bool(_COLON_TITLE_RE.search(text))
        or len([p for p in re.split(r"[.,]", text) if len(p.strip()) > 12]) >= 2
    )
    checks.append({
        "ok": has_title,
        "label": "Un titre distinct est repérable",
        "hint": "Isolez le titre entre guillemets ou après deux-points.",
    })

    has_source = bool(_SOURCE_RE.search(text))
    checks.append({
        "ok": has_source,
        "label": "Mentionne une source ou un support (revue, éditeur, vol.)",
        "hint": "Précisez la revue, l'éditeur ou le numéro de volume.",
    })

    has_locator = bool(_LOCATOR_RE.search(text))
    checks.append({
        "ok": has_locator,
        "label": "Fournit un repère de localisation (DOI, pages, lien)",
        "hint": "Ajoutez un DOI, une URL ou une pagination.",
    })

    passed = sum(1 for c in checks if c["ok"])
    score = round((passed / len(checks)) * 100)

    if score >= 80:
        status = {"label": "Vérifiée", "cls": "success"}
    elif score >= 50:
        status = {"label": "À compléter", "cls": "warning"}
    else:
        status = {"label": "Incomplète", "cls": "critical"}

    return {"score": score, "status": status, "checks": checks}
