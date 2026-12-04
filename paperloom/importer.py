"""Import an article from a pasted link (auto-fetch) or pasted text.

For a URL this only reads what the page already exposes to any visitor:
either the standard academic "citation_*" meta tags most publishers and
repositories embed (the same tags Google Scholar itself relies on), or a
downloadable PDF's text. It never bypasses a paywall or login wall — a
paywalled page simply yields little beyond its public title/abstract,
same as it would for any other automated crawler.
"""
import html
import io
import re

import requests

_USER_AGENT = "Nexium-Partners/1.0 (local academic-writing helper; mailto:nexium.local@example.com)"
_TIMEOUT = 15
_MAX_BYTES = 15 * 1024 * 1024

_META_RE = re.compile(
    r'<meta\s+(?:name=["\'](?P<name1>citation_[a-z_]+)["\']\s+content=["\'](?P<content1>[^"\']*)["\']'
    r'|content=["\'](?P<content2>[^"\']*)["\']\s+name=["\'](?P<name2>citation_[a-z_]+)["\'])',
    re.IGNORECASE,
)
_TITLE_TAG_RE = re.compile(r"<title[^>]*>(.*?)</title>", re.IGNORECASE | re.DOTALL)


class ImportError_(Exception):
    pass


def _strip_tags(html):
    text = re.sub(r"<(script|style)[^>]*>.*?</\1>", " ", html, flags=re.IGNORECASE | re.DOTALL)
    text = re.sub(r"<[^>]+>", " ", text)
    text = re.sub(r"\s+", " ", text)
    return text.strip()


def _unescape(s):
    return html.unescape(s)


def fetch_url(url):
    url = (url or "").strip()
    if not re.match(r"^https?://", url, re.IGNORECASE):
        raise ImportError_("Lien invalide : utilisez une URL complète (https://...).")
    try:
        resp = requests.get(url, headers={"User-Agent": _USER_AGENT}, timeout=_TIMEOUT)
    except requests.RequestException as exc:
        raise ImportError_(f"Impossible de récupérer ce lien : {exc}")
    if not resp.ok:
        raise ImportError_(f"Le serveur a répondu {resp.status_code} pour ce lien.")
    if len(resp.content) > _MAX_BYTES:
        raise ImportError_("Fichier trop volumineux (plus de 15 Mo).")

    content_type = resp.headers.get("Content-Type", "").lower()
    if "application/pdf" in content_type or url.lower().endswith(".pdf"):
        return _from_pdf_bytes(resp.content, url)
    return _from_html(resp.text, url)


def _from_html(html, url):
    fields = {}
    authors = []
    for m in _META_RE.finditer(html):
        name = (m.group("name1") or m.group("name2") or "").lower()
        content = _unescape((m.group("content1") or m.group("content2") or "").strip())
        if not name or not content:
            continue
        if name == "citation_author":
            authors.append(content)
        elif name not in fields:
            fields[name] = content

    title = fields.get("citation_title", "")
    if not title:
        tm = _TITLE_TAG_RE.search(html)
        title = _unescape(_strip_tags(tm.group(1))) if tm else ""

    year = ""
    for key in ("citation_publication_date", "citation_date", "citation_online_date"):
        if fields.get(key):
            ym = re.search(r"(19|20)\d{2}", fields[key])
            if ym:
                year = ym.group(0)
                break

    abstract = fields.get("citation_abstract", "")
    snippet = abstract
    if not snippet:
        snippet = _strip_tags(html)[:4000]

    return {
        "title": title.strip(),
        "authors": "; ".join(authors),
        "year": year,
        "source": fields.get("citation_journal_title", "") or fields.get("citation_conference_title", ""),
        "doi": fields.get("citation_doi", ""),
        "link": url,
        "abstract": abstract,
        "source_text": snippet,
        "extraction": "meta" if fields.get("citation_title") else "fallback",
    }


def _from_pdf_bytes(raw, url):
    try:
        from pypdf import PdfReader
    except ImportError:
        raise ImportError_(
            "L'extraction de PDF nécessite le paquet 'pypdf' (pip install -r requirements.txt)."
        )
    try:
        reader = PdfReader(io.BytesIO(raw))
        pages_text = [(page.extract_text() or "") for page in reader.pages[:25]]
        text = "\n".join(pages_text).strip()
    except Exception as exc:
        raise ImportError_(f"Impossible de lire ce PDF : {exc}")
    if not text:
        raise ImportError_("Aucun texte extrait de ce PDF (probablement un scan sans OCR).")
    first_line = next((ln.strip() for ln in text.splitlines() if len(ln.strip()) > 8), "")
    return {
        "title": first_line[:180],
        "authors": "",
        "year": "",
        "source": "",
        "doi": "",
        "link": url,
        "abstract": "",
        "source_text": text[:8000],
        "extraction": "pdf",
    }


def from_text(text):
    text = (text or "").strip()
    if not text:
        raise ImportError_("Collez d'abord le texte de l'article.")
    lines = [ln.strip() for ln in text.splitlines() if ln.strip()]
    title_guess = lines[0][:180] if lines else ""
    return {
        "title": title_guess,
        "authors": "",
        "year": "",
        "source": "",
        "doi": "",
        "link": "",
        "abstract": "",
        "source_text": text[:8000],
        "extraction": "pasted",
    }
