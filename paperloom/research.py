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
        primary_location = w.get("primary_location") or {}
        source = primary_location.get("source") or {}
        abstract = _reconstruct_abstract(w.get("abstract_inverted_index"))
        doi = (w.get("doi") or "").replace("https://doi.org/", "")
        link = ""
        if doi:
            link = f"https://doi.org/{doi}"
        elif primary_location.get("landing_page_url"):
            link = primary_location["landing_page_url"]
        elif w.get("id"):
            link = w["id"]  # OpenAlex's own page for the work
        results.append({
            "title": w.get("display_name") or "Sans titre",
            "authors": authors,
            "year": str(w.get("publication_year") or ""),
            "venue": source.get("display_name") or "",
            "abstract": abstract[:500],
            "doi": doi,
            "link": link,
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
        doi = it.get("DOI") or ""
        link = f"https://doi.org/{doi}" if doi else (it.get("URL") or "")
        results.append({
            "title": title,
            "authors": authors,
            "year": year,
            "venue": venue or "",
            "abstract": "",
            "doi": doi,
            "link": link,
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


def reference_articles(query, limit=10):
    """Most-cited results for a query — a heuristic "seminal papers" finder,
    not a curated or vetted list."""
    results, source = search_references(query, limit=max(limit, 20))
    ranked = sorted(results, key=lambda r: r.get("cited_by") or 0, reverse=True)
    return ranked[:limit], source


def consensus_signal(query):
    """Describes the literature returned for a query (volume, average citations,
    time span) as a heuristic. This is NOT a measure of scientific consensus —
    it only summarizes search-result metadata.
    """
    results, source = search_references(query, limit=30)
    if not results:
        return {
            "query": query, "source": None, "result_count": 0,
            "avg_citations": 0, "year_min": None, "year_max": None,
            "label": "Aucune publication trouvée pour cette requête.",
            "disclaimer": (
                "Ce baromètre décrit uniquement la couverture de la littérature trouvée "
                "via OpenAlex/Crossref (volume, citations moyennes, étendue temporelle). "
                "Ce n'est pas une mesure du consensus scientifique réel sur le sujet."
            ),
        }

    years = [int(r["year"]) for r in results if r.get("year") and r["year"].isdigit()]
    citations = [r.get("cited_by") or 0 for r in results]
    avg_citations = round(sum(citations) / len(citations), 1) if citations else 0
    year_min = min(years) if years else None
    year_max = max(years) if years else None

    count = len(results)
    if count < 4:
        label = "Littérature limitée : peu de publications indexées trouvées pour cette requête."
    elif year_max and year_min and (year_max - year_min) <= 6 and avg_citations < 15:
        label = "Sujet probablement récent et actif : publications groupées sur une période courte."
    elif avg_citations >= 50:
        label = "Littérature établie et largement citée sur ce sujet."
    else:
        label = "Littérature étendue mais hétérogène : volume correct, citations variables."

    return {
        "query": query, "source": source, "result_count": count,
        "avg_citations": avg_citations, "year_min": year_min, "year_max": year_max,
        "label": label,
        "disclaimer": (
            "Ce baromètre décrit uniquement la couverture de la littérature trouvée "
            "via OpenAlex/Crossref (volume, citations moyennes, étendue temporelle). "
            "Ce n'est pas une mesure du consensus scientifique réel sur le sujet."
        ),
    }
