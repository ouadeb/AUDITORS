"""Import references exported from Zotero (or any other reference manager)
as BibTeX or RIS text.

This is the standard, offline, no-account way to bring an existing
reference library into this app: in Zotero, right-click a collection ->
Export Collection -> choose "BibTeX" or "RIS", then paste or load that
exported file's content here. There is no official read API for a local
Zotero library without a zotero.org account and sync, so file export is
the reliable path that works for anyone, online or not.
"""
import re


def _clean(s):
    return re.sub(r"\s+", " ", (s or "")).strip().strip("{}").strip()


def parse_ris(text):
    records = re.split(r"\n\s*ER\s*-\s*\n?", text or "")
    out = []
    for rec in records:
        if not rec.strip():
            continue
        fields = {}
        authors = []
        for line in rec.splitlines():
            m = re.match(r"^([A-Z0-9]{2})\s*-\s*(.*)$", line.strip())
            if not m:
                continue
            tag, val = m.group(1), m.group(2).strip()
            if tag in ("AU", "A1", "A2"):
                authors.append(val)
            elif tag not in fields:
                fields[tag] = val
        if not fields.get("TI") and not fields.get("T1") and not authors:
            continue
        out.append({
            "title": fields.get("TI") or fields.get("T1") or "",
            "authors": "; ".join(authors),
            "year": (fields.get("PY") or fields.get("Y1") or "")[:4],
            "source": fields.get("JO") or fields.get("T2") or fields.get("JF") or "",
            "doi": fields.get("DO", ""),
            "link": fields.get("UR", ""),
            "abstract": fields.get("AB", ""),
        })
    return out


def parse_bibtex(text):
    out = []
    for block in re.split(r"(?=@\w+\s*\{)", text or ""):
        if not block.strip().startswith("@"):
            continue
        fields = {}
        for m in re.finditer(r"(\w+)\s*=\s*[{\"]([^{}\"]*)[}\"]", block):
            fields[m.group(1).lower()] = _clean(m.group(2))
        if not fields.get("title") and not fields.get("author"):
            continue
        authors_raw = fields.get("author", "")
        authors = "; ".join(a.strip() for a in re.split(r"\s+and\s+", authors_raw) if a.strip())
        out.append({
            "title": fields.get("title", ""),
            "authors": authors,
            "year": fields.get("year", "")[:4],
            "source": fields.get("journal") or fields.get("booktitle") or "",
            "doi": fields.get("doi", ""),
            "link": fields.get("url", ""),
            "abstract": fields.get("abstract", ""),
        })
    return out


def parse_auto(text):
    text = text or ""
    if re.search(r"^\s*TY\s*-\s*\w+", text, re.MULTILINE):
        return parse_ris(text)
    if "@" in text:
        return parse_bibtex(text)
    return []
