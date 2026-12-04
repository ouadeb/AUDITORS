"""Nexium Partners — academic writing assistant (local app).

Run with:
    python paperloom/app.py
Then open http://localhost:8000
"""
import os

from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

import ai_assist
import analysis
import citations
import datalab
import importer
import keywords
import research
import storage
import templates_lib
import zotero_import
from models import (
    CitationCheckIn, CsvIn, DocumentIn, DraftIn, ImportBatchIn, ImportIn,
    LibraryIn, LitReviewIn, ResearchAddIn, SettingsIn, SimilarityIn, TextIn,
    ZoteroImportIn,
)

BASE_DIR = os.path.dirname(os.path.abspath(__file__))

app = FastAPI(title="Nexium Partners")
app.mount("/static", StaticFiles(directory=os.path.join(BASE_DIR, "static")), name="static")


@app.get("/")
def index():
    return FileResponse(os.path.join(BASE_DIR, "templates", "index.html"))


@app.get("/api/state")
def get_state():
    return storage.load()


@app.post("/api/documents")
def create_document(doc: DocumentIn):
    state = storage.load()
    now = storage.now_ms()
    new_doc = {
        "id": storage.new_id(),
        "title": doc.title.strip() or "Sans titre",
        "content": doc.content,
        "citations": doc.citations,
        "createdAt": now,
        "updatedAt": now,
    }
    state["documents"].append(new_doc)
    storage.save(state)
    return new_doc


@app.put("/api/documents/{doc_id}")
def update_document(doc_id: str, doc: DocumentIn):
    state = storage.load()
    target = next((d for d in state["documents"] if d["id"] == doc_id), None)
    if target is None:
        raise HTTPException(404, "Document introuvable")
    target["title"] = doc.title.strip() or "Sans titre"
    target["content"] = doc.content
    target["citations"] = doc.citations
    target["updatedAt"] = storage.now_ms()
    storage.save(state)
    return target


@app.delete("/api/documents/{doc_id}")
def delete_document(doc_id: str):
    state = storage.load()
    before = len(state["documents"])
    state["documents"] = [d for d in state["documents"] if d["id"] != doc_id]
    if len(state["documents"]) == before:
        raise HTTPException(404, "Document introuvable")
    storage.save(state)
    return {"ok": True}


def _analyze_and_build_entry(title, authors, year, source, type_, link, notes, source_text=""):
    combined = f"{authors} ({year}). {title}. {source}. {link}".strip()
    result = citations.analyze_citation(combined)
    entry = {
        "id": storage.new_id(),
        "title": title,
        "authors": authors,
        "year": year,
        "source": source,
        "type": type_,
        "link": link,
        "notes": notes,
        "source_text": source_text,
        "verified": result["status"]["cls"] == "success",
        "score": result["score"],
        "addedAt": storage.now_ms(),
    }
    return entry, result


@app.post("/api/library")
def add_library_item(item: LibraryIn):
    if not item.title.strip():
        raise HTTPException(400, "Le titre est obligatoire.")
    state = storage.load()
    entry, result = _analyze_and_build_entry(
        item.title.strip(), item.authors.strip(), item.year.strip(),
        item.source.strip(), item.type, item.link.strip(), item.notes.strip(),
        item.source_text.strip(),
    )
    state["library"].append(entry)
    storage.save(state)
    return {"item": entry, "analysis": result}


@app.put("/api/library/{item_id}/reverify")
def reverify_library_item(item_id: str):
    state = storage.load()
    target = next((l for l in state["library"] if l["id"] == item_id), None)
    if target is None:
        raise HTTPException(404, "Référence introuvable")
    combined = f"{target['authors']} ({target['year']}). {target['title']}. {target['source']}. {target.get('link', '')}"
    result = citations.analyze_citation(combined)
    target["verified"] = result["status"]["cls"] == "success"
    target["score"] = result["score"]
    storage.save(state)
    return {"item": target, "analysis": result}


@app.delete("/api/library/{item_id}")
def delete_library_item(item_id: str):
    state = storage.load()
    before = len(state["library"])
    state["library"] = [l for l in state["library"] if l["id"] != item_id]
    if len(state["library"]) == before:
        raise HTTPException(404, "Référence introuvable")
    for d in state["documents"]:
        d["citations"] = [c for c in d.get("citations", []) if c != item_id]
    storage.save(state)
    return {"ok": True}


@app.post("/api/citations/check")
def check_citation(payload: CitationCheckIn):
    text = (payload.text or "").strip()
    if not text:
        raise HTTPException(400, "Collez d'abord une référence à analyser.")
    state = storage.load()
    if state["credits"] <= 0:
        raise HTTPException(402, "Crédits insuffisants. Rechargez depuis l'en-tête.")
    result = citations.analyze_citation(text)
    state["credits"] -= 1
    storage.save(state)
    return {"analysis": result, "credits": state["credits"]}


@app.post("/api/citations/save")
def save_checked_citation(payload: CitationCheckIn):
    text = (payload.text or "").strip()
    if not text:
        raise HTTPException(400, "Rien à enregistrer.")
    state = storage.load()
    result = citations.analyze_citation(text)
    entry = {
        "id": storage.new_id(),
        "title": text[:90],
        "authors": "", "year": "", "source": "", "type": "Article", "link": "",
        "notes": "Ajoutée depuis le vérificateur de citations.",
        "verified": result["status"]["cls"] == "success",
        "score": result["score"],
        "addedAt": storage.now_ms(),
    }
    state["library"].append(entry)
    storage.save(state)
    return entry


@app.post("/api/credits/recharge")
def recharge_credits():
    state = storage.load()
    state["credits"] += 20
    storage.save(state)
    return {"credits": state["credits"]}


@app.post("/api/reset")
def reset_data():
    state = storage.seed()
    storage.save(state)
    return state


@app.get("/api/research")
def do_research(q: str = ""):
    q = (q or "").strip()
    if not q:
        return {"query": q, "source": None, "results": []}
    results, source = research.search_references(q, limit=12)
    return {"query": q, "source": source, "results": results}


@app.post("/api/library/from-research")
def add_from_research(item: ResearchAddIn):
    state = storage.load()
    dup = next(
        (l for l in state["library"] if l["title"] == item.title and l["year"] == item.year),
        None,
    )
    if dup:
        return {"item": dup, "duplicate": True}
    link = f"https://doi.org/{item.doi}" if item.doi else (item.link or "")
    entry = {
        "id": storage.new_id(),
        "title": item.title,
        "authors": item.authors,
        "year": item.year,
        "source": item.venue,
        "type": "Article",
        "link": link,
        "notes": "Ajoutée depuis la recherche académique.",
        "verified": True,
        "score": 90,
        "addedAt": storage.now_ms(),
    }
    state["library"].append(entry)
    storage.save(state)
    return {"item": entry, "duplicate": False}


@app.get("/api/reference-articles")
def get_reference_articles(q: str = ""):
    q = (q or "").strip()
    if not q:
        return {"query": q, "source": None, "results": []}
    results, source = research.reference_articles(q, limit=10)
    return {"query": q, "source": source, "results": results}


@app.get("/api/consensus")
def get_consensus(q: str = ""):
    q = (q or "").strip()
    if not q:
        raise HTTPException(400, "Indiquez un sujet à analyser.")
    return research.consensus_signal(q)


@app.post("/api/quality-audit")
def post_quality_audit(payload: TextIn):
    text = (payload.text or "").strip()
    if not text:
        raise HTTPException(400, "Collez d'abord un texte à analyser.")
    return analysis.quality_audit(text)


@app.post("/api/style-indicators")
def post_style_indicators(payload: TextIn):
    text = (payload.text or "").strip()
    if not text:
        raise HTTPException(400, "Collez d'abord un texte à analyser.")
    return analysis.style_indicators(text)


@app.post("/api/similarity")
def post_similarity(payload: SimilarityIn):
    text = (payload.text or "").strip()
    if not text:
        raise HTTPException(400, "Collez d'abord un texte à comparer.")
    state = storage.load()
    corpus = []
    for d in state["documents"]:
        if d["id"] == payload.exclude_doc_id:
            continue
        corpus.append({"id": d["id"], "label": d["title"], "text": d.get("content", "")})
    for l in state["library"]:
        note = l.get("notes", "")
        if note:
            corpus.append({"id": l["id"], "label": l["title"], "text": note})
    return analysis.similarity_against(text, corpus)


@app.post("/api/rewrite")
def post_rewrite(payload: TextIn):
    text = (payload.text or "").strip()
    if not text:
        raise HTTPException(400, "Collez d'abord un texte à reformuler.")
    return analysis.rewrite_text(text)


@app.post("/api/datalab/analyze")
def post_datalab_analyze(payload: CsvIn):
    try:
        return datalab.analyze_csv(payload.csv)
    except ValueError as exc:
        raise HTTPException(400, str(exc))


@app.post("/api/keywords/decompose")
def post_keywords_decompose(payload: TextIn):
    text = (payload.text or "").strip()
    if not text:
        raise HTTPException(400, "Collez d'abord un sujet de recherche.")
    return keywords.decompose_subject(text)


@app.post("/api/library/import")
def import_article(payload: ImportIn):
    url = (payload.url or "").strip()
    text = (payload.text or "").strip()
    try:
        if url:
            return importer.fetch_url(url)
        if text:
            return importer.from_text(text)
        raise HTTPException(400, "Collez un lien ou un texte d'article.")
    except importer.ImportError_ as exc:
        raise HTTPException(400, str(exc))


def _save_imported(state, data, notes):
    title = (data.get("title") or "").strip() or "(sans titre)"
    entry, _ = _analyze_and_build_entry(
        title, (data.get("authors") or "").strip(), (data.get("year") or "").strip(),
        (data.get("source") or "").strip(), "Article",
        (data.get("link") or (("https://doi.org/" + data["doi"]) if data.get("doi") else "")).strip(),
        notes, (data.get("source_text") or data.get("abstract") or "").strip(),
    )
    state["library"].append(entry)
    return entry


@app.post("/api/library/import-batch")
def import_batch(payload: ImportBatchIn):
    state = storage.load()
    created = []
    errors = []
    for line in [l.strip() for l in (payload.urls or "").splitlines() if l.strip()]:
        try:
            data = importer.fetch_url(line)
            created.append(_save_imported(state, data, "Importé en lot (lien) — Revue de littérature IA."))
        except importer.ImportError_ as exc:
            errors.append({"input": line, "error": str(exc)})
    for chunk in importer.split_batch_text(payload.texts or ""):
        try:
            data = importer.from_text(chunk)
            created.append(_save_imported(state, data, "Importé en lot (texte) — Revue de littérature IA."))
        except importer.ImportError_ as exc:
            errors.append({"input": chunk[:80], "error": str(exc)})
    if not created and not errors:
        raise HTTPException(400, "Collez au moins un lien ou un texte d'article à importer.")
    storage.save(state)
    return {"created": created, "errors": errors}


@app.post("/api/library/import-zotero")
def import_zotero(payload: ZoteroImportIn):
    content = (payload.content or "").strip()
    if not content:
        raise HTTPException(400, "Collez ou chargez d'abord un fichier .bib ou .ris exporté de Zotero.")
    refs = zotero_import.parse_auto(content)
    if not refs:
        raise HTTPException(400, "Aucune référence reconnue (format BibTeX ou RIS attendu).")
    state = storage.load()
    created = []
    for r in refs:
        if not (r.get("title") or "").strip():
            continue
        created.append(_save_imported(state, r, "Importé depuis Zotero."))
    storage.save(state)
    return {"created": created, "count": len(created)}


def _api_key_preview(key):
    key = key or ""
    return ("•" * 6 + key[-4:]) if key else ""


@app.get("/api/settings")
def get_settings():
    state = storage.load()
    key = state.get("settings", {}).get("anthropic_api_key", "")
    return {"anthropic_api_key_set": bool(key), "anthropic_api_key_preview": _api_key_preview(key)}


@app.post("/api/settings")
def set_settings(payload: SettingsIn):
    state = storage.load()
    state.setdefault("settings", {})
    state["settings"]["anthropic_api_key"] = payload.anthropic_api_key.strip()
    storage.save(state)
    key = state["settings"]["anthropic_api_key"]
    return {"anthropic_api_key_set": bool(key), "anthropic_api_key_preview": _api_key_preview(key)}


@app.post("/api/documents/literature-review")
def create_literature_review(payload: LitReviewIn):
    state = storage.load()
    api_key = state.get("settings", {}).get("anthropic_api_key", "")
    sources = [l for l in state["library"] if l["id"] in payload.article_ids]
    if not sources:
        raise HTTPException(400, "Sélectionnez au moins un article de la bibliothèque.")
    try:
        text = ai_assist.generate_literature_review(api_key, payload.topic, sources)
    except ai_assist.AIAssistError as exc:
        raise HTTPException(400, str(exc))
    now = storage.now_ms()
    new_doc = {
        "id": storage.new_id(),
        "title": payload.topic.strip() or "Revue de littérature (brouillon IA)",
        "content": text,
        "citations": [l["id"] for l in sources],
        "createdAt": now,
        "updatedAt": now,
    }
    state["documents"].append(new_doc)
    storage.save(state)
    return new_doc


@app.get("/api/draft-templates")
def get_draft_templates():
    return {"templates": templates_lib.list_templates()}


@app.post("/api/documents/draft")
def create_draft_document(payload: DraftIn):
    template = templates_lib.get_template(payload.template_id)
    if template is None:
        raise HTTPException(404, "Modèle introuvable.")
    state = storage.load()
    now = storage.now_ms()
    new_doc = {
        "id": storage.new_id(),
        "title": payload.title.strip() or template["name"],
        "content": template["skeleton"],
        "citations": [],
        "createdAt": now,
        "updatedAt": now,
    }
    state["documents"].append(new_doc)
    storage.save(state)
    return new_doc


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(app, host="0.0.0.0", port=8000)
