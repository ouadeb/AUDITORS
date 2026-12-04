from typing import List

from pydantic import BaseModel, Field


class DocumentIn(BaseModel):
    title: str = ""
    content: str = ""
    citations: List[str] = Field(default_factory=list)


class LibraryIn(BaseModel):
    title: str
    authors: str = ""
    year: str = ""
    source: str = ""
    type: str = "Article"
    link: str = ""
    notes: str = ""
    source_text: str = ""


class CitationCheckIn(BaseModel):
    text: str


class ResearchAddIn(BaseModel):
    title: str
    authors: str = ""
    year: str = ""
    venue: str = ""
    doi: str = ""
    link: str = ""


class TextIn(BaseModel):
    text: str = ""


class SimilarityIn(BaseModel):
    text: str = ""
    exclude_doc_id: str = ""


class CsvIn(BaseModel):
    csv: str = ""


class DraftIn(BaseModel):
    template_id: str
    title: str = ""


class ImportIn(BaseModel):
    url: str = ""
    text: str = ""


class SettingsIn(BaseModel):
    anthropic_api_key: str = ""


class LitReviewIn(BaseModel):
    article_ids: List[str]
    topic: str = ""


class ImportBatchIn(BaseModel):
    urls: str = ""
    texts: str = ""


class ZoteroImportIn(BaseModel):
    content: str = ""
