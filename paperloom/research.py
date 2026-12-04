"""Live academic reference search against free, public, no-auth-required APIs.

Primary: OpenAlex (https://api.openalex.org) — broad coverage, includes abstracts.
Fallback: Crossref (https://api.crossref.org) — used if OpenAlex errors or returns nothing.

Both are real external services: results are real publications, not sample data.
A polite User-Agent with a contact mailto is sent per each API's etiquette guidance.
"""
import requests

_USER_AGENT = "PaperLoom/1.0 (local academic-writing helper; mailto:paperloom.local@example.com)"
_TIMEOUT = 8

OPENALEX_URL = "https://api.openalex.org/works"
CROSSREF_URL = "https://api.crossref.org/works"


def _reconstruct_abstract(inverted_index):
    if not inverted_index:
        return ""
    positions = {}
    for word, idxs in inverted_index.items():
        for i in idxs:
            positions[i] = word
    if not positions:
        return ""
    max_pos = max(positions)
    return " ".join(positions.get(i, "") for i in range(max_pos + 1))


def search_openalex(query, limit=12):
    try:
        resp = requests.get(
            OPENALEX_URL,
            params={"search": query, "per-page": limit},
            headers={"User-Agent": _USER_AGENT},
            timeout=_TIMEOUT,
        )
        resp.raise_for_status()
        data = resp.json()
    except Exception:
        return None

    results = []
    for w in data.get("results", []):
        authorships = w.get("authorships") or []
        authors = "; ".join(
            a["author"]["display_name"]
            for a in authorships[:4]
            if a.get("author") and a["author"].get("display_name")
        )
        source = (w.get("primary_location") or {}).get("source") or {}
        abstract = _reconstruct_abstract(w.get("abstract_inverted_index"))
        doi = (w.get("doi") or "").replace("https://doi.org/", "")
        results.append({
            "title": w.get("display_name") or "Sans titre",
            "authors": authors,
            "year": str(w.get("publication_year") or ""),
            "venue": source.get("display_name") or "",
            "abstract": abstract[:500],
            "doi": doi,
            "cited_by": w.get("cited_by_count", 0),
        })
    return results


def search_crossref(query, limit=12):
    try:
        resp = requests.get(
            CROSSREF_URL,
            params={"query": query, "rows": limit},
            headers={"User-Agent": _USER_AGENT},
            timeout=_TIMEOUT,
        )
        resp.raise_for_status()
        items = (resp.json().get("message") or {}).get("items") or []
    except Exception:
        return None

    results = []
    for it in items:
        authors = "; ".join(
            f"{a.get('family')}, {a.get('given', '')[:1]}."
            for a in (it.get("author") or [])[:4]
            if a.get("family")
        )
        year = ""
        date_parts = ((it.get("issued") or {}).get("date-parts") or [[None]])[0]
        if date_parts and date_parts[0]:
            year = str(date_parts[0])
        venue = ((it.get("container-title") or [""])[0])
        title = ((it.get("title") or ["Sans titre"])[0])
        results.append({
            "title": title,
            "authors": authors,
            "year": year,
            "venue": venue or "",
            "abstract": "",
            "doi": it.get("DOI") or "",
            "cited_by": it.get("is-referenced-by-count", 0),
        })
    return results


def search_references(query, limit=12):
    """Returns (results, source_name). source_name is 'openalex', 'crossref' or None."""
    query = (query or "").strip()
    if not query:
        return [], None

    results = search_openalex(query, limit)
    if results:
        return results, "openalex"

    results = search_crossref(query, limit)
    if results:
        return results, "crossref"

    return [], None
