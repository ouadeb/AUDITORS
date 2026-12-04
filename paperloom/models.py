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


class CitationCheckIn(BaseModel):
    text: str


class ResearchAddIn(BaseModel):
    title: str
    authors: str = ""
    year: str = ""
    venue: str = ""
    doi: str = ""
