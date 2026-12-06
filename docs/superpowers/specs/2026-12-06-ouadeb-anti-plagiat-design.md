# Ouadeb Anti-Plagiat — Design

## Intent & why

The user wants a standalone, original plagiarism-detection tool branded
"Ouadeb_anti_plagiat", in the same spirit as the other small `Ouadeb`
utilities already in this repo (e.g. `taxes/is_calculator.py`). The
explicit starting request was to reverse-engineer the commercial product
Compilatio; that was declined (would violate Compilatio's ToS and
copyright — reverse engineering a competitor's proprietary product to
clone it is not something this session will do). Instead, the tool is
built from scratch using publicly documented, decades-old plagiarism
detection techniques (shingling, Jaccard similarity, TF-IDF, cosine
similarity) plus legitimate external search (no Google Scholar scraping,
no circumventing any service's terms).

## Goals

- Compare a target document against:
  1. A local folder of reference documents the user supplies.
  2. Academic literature (via an official API: Semantic Scholar /
     OpenAlex / PubMed, already available as a connected tool).
  3. The open web, by searching exact-quote segments of the target
     document (the standard technique behind most online plagiarism
     checkers).
- Produce one combined report: an overall similarity score per source,
  plus the specific overlapping passages ("evidence"), for both local
  and online sources.
- Keep local comparison fully offline; only the two new source types
  make network calls, and only read-only search calls (no scraping
  behind auth walls, no bypassing CAPTCHAs or rate limits).

## Non-goals

- No Google Scholar scraping (no public API; scraping breaks its ToS
  and is reliably blocked). Academic coverage comes from Semantic
  Scholar / OpenAlex / PubMed instead — large, free, and queried via an
  official API already connected in this environment (the `Consensus`
  tool).
- No reverse-engineering, calling, or imitating Compilatio or any other
  commercial plagiarism SaaS.
- No PDF/DOCX parsing in v1 — plain text (`.txt`) input only. Documented
  as a natural follow-up, not built now.
- No accounts, database, job queue, or multi-user system.
- No exhaustive web coverage claim — this is a best-effort check across
  a bounded number of search queries, not a licensed commercial index.

## Anti-goals (would make this a failure even if "it runs")

- Silently reporting 0% similarity when a source genuinely matches
  because a network call failed — failures must be visible in the
  report, not swallowed.
- An interface so generic it could be mistaken for, or passed off as,
  Compilatio or another named product.
- Unbounded web/academic queries that could look like scraping abuse
  (must cap the number of outbound searches per run).

## Constraints

- No new heavy dependency for the core algorithm: implement TF-IDF by
  hand with the standard library, report tables via `pandas` (already
  in `requirements.txt`).
- External search goes only through the tools already available in
  this environment: the `Consensus` academic-search tool and the
  general `WebSearch` tool. No custom scraper, no new unofficial API
  client.
- French-language text is the primary use case — normalization must
  keep accented characters intact.

## Approaches considered

### Core similarity algorithm (decided earlier, restated for completeness)
- A. Shingles + Jaccard only — precise passage localization, weak
  overall score.
- B. TF-IDF + cosine only — good overall score, can't point at the
  copied sentences.
- **C. Combination (chosen)** — shingles (5-word windows) to locate and
  highlight overlapping passages; TF-IDF + cosine for an overall
  document-level score per source. Gives both a number and evidence.

### Sourcing plagiarism candidates beyond local files
- A. Scrape Google Scholar directly — rejected: no API, ToS violation,
  CAPTCHA-blocked in practice, not something this session will build.
- B. Academic search only (Semantic Scholar/OpenAlex/PubMed via
  `Consensus`) — legitimate, free, good recall for published academic
  text, but misses non-academic web pages (blogs, student-paper
  repositories, course sites) where a lot of real-world copying happens.
- **C. Academic search + general web search by exact-quote segments
  (chosen)** — the target document is split into representative,
  distinctive segments (short, rare n-grams rather than common
  phrases); each is searched twice: once via `Consensus` to surface
  candidate papers (whose abstracts then go through the same
  shingles+TF-IDF comparison as local files), and once via `WebSearch`
  as a quoted exact-phrase query to find web pages containing that
  exact wording. This mirrors how real online plagiarism checkers work,
  without touching any specific vendor's proprietary system.

## Decisions (the "how", made by the builder/agent)

- Language/runtime: Python 3, no new dependency beyond what
  `requirements.txt` already lists.
- Text normalization: lowercase, strip punctuation, collapse
  whitespace, **keep accents** (French text).
- Shingle size: 5 consecutive normalized words (configurable
  parameter, default 5).
- Matched-passage reconstruction: merge overlapping/adjacent matched
  shingles into contiguous spans for the report (minimum span length
  configurable, default ~3 shingles ≈ 7 words, to avoid noise from
  trivial common phrases).
- TF-IDF: computed over the corpus formed by [target] + [every
  candidate source currently being scored] — unigram, standard
  log-scaled term frequency × inverse document frequency, cosine
  similarity between the target vector and each source vector.
- Segment selection for web/academic queries: pick the N most
  "distinctive" sentences/windows from the target (longest + rarest
  words by local corpus frequency, skipping boilerplate/short
  sentences), capped at a small constant (e.g. 8) to bound the number
  of outbound queries per run.
- Network sourcing is **additive**: results from `Consensus` (paper
  abstracts) and `WebSearch` (page snippets/URLs) are turned into the
  same "candidate source" shape used for local files, then scored with
  the identical shingles+TF-IDF pipeline — one scoring code path for
  every source type.
- Failure handling: if a network search tool errors or returns nothing,
  that source type is marked `unavailable` in the report rather than
  silently omitted.
- Interface: two entry points —
  1. CLI: `python ouadeb_anti_plagiat.py cible.txt --references dossier/
     [--web] [--academic]` — prints a text report.
  2. Streamlit app (`app.py`): upload the target file, optionally a
     folder/zip of reference files, toggle web/academic search on or
     off, view a report with highlighted overlapping passages per
     source.
- Location: new top-level `anti_plagiat/` directory, structured as:
  - `anti_plagiat/core.py` — normalization, shingling, Jaccard, TF-IDF,
    cosine, passage reconstruction (no I/O, no network — unit-testable).
  - `anti_plagiat/sources.py` — local-file loading, web search
    (`WebSearch`), academic search (`Consensus`) adapters, each
    returning the same candidate-source shape.
  - `anti_plagiat/report.py` — assembling scores + evidence into a
    report (text and a simple HTML view with highlights), pandas table
    for the summary.
  - `anti_plagiat/cli.py` — CLI entry point.
  - `anti_plagiat/app.py` — Streamlit UI.
  - `anti_plagiat/README.md` — usage docs, explicitly noting the
    Google-Scholar-scraping non-goal and why.

## What's left to the builder

- Exact CLI flag names and help text.
- Exact HTML/text report layout and highlight styling.
- Exact thresholds for "is this score worth flagging" (e.g. color
  bands in the report) — pick reasonable defaults, make them named
  constants so they're easy to tune later.
- Whether `WebSearch`/`Consensus` calls run sequentially or are batched
  — pick whatever the available tool interfaces make simplest.
