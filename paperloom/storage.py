"""JSON-file persistence for Nexium Partners. Single-user, single-process local tool."""
import json
import os
import threading
import time
import uuid

DATA_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "data")
DATA_FILE = os.path.join(DATA_DIR, "paperloom_data.json")

_lock = threading.Lock()


def new_id():
    return uuid.uuid4().hex[:10]


def now_ms():
    return int(time.time() * 1000)


def seed():
    now = now_ms()
    day = 86400000
    return {
        "credits": 24,
        "documents": [
            {
                "id": new_id(),
                "title": "L'impact de la rotation des auditeurs sur la qualité des états financiers",
                "content": (
                    "Cette étude examine la relation entre la rotation obligatoire des cabinets "
                    "d'audit et la qualité perçue des états financiers dans les PME ouest-africaines. "
                    "La littérature existante souligne un effet ambigu : certains auteurs documentent "
                    "un gain d'indépendance, d'autres une perte de connaissance spécifique à la firme "
                    "auditée durant les premières années de mandat."
                ),
                "citations": [],
                "createdAt": now - 6 * day,
                "updatedAt": now - 1 * day,
            },
            {
                "id": new_id(),
                "title": "Biais cognitifs chez les auditeurs juniors : une revue de littérature",
                "content": (
                    "Les biais d'ancrage et de confirmation affectent la façon dont les auditeurs "
                    "juniors évaluent le risque inhérent lors des missions de certification."
                ),
                "citations": [],
                "createdAt": now - 3 * day,
                "updatedAt": now - 3 * day,
            },
        ],
        "library": [
            {
                "id": new_id(),
                "title": "Audit Quality and Auditor Tenure: A Review",
                "authors": "DeAngelo, L.",
                "year": "1981",
                "source": "Journal of Accounting and Economics",
                "type": "Article",
                "link": "",
                "notes": "Référence fondatrice sur l'indépendance perçue.",
                "verified": True,
                "score": 92,
                "addedAt": now - 5 * day,
            },
            {
                "id": new_id(),
                "title": "Cognitive Biases in Professional Judgment",
                "authors": "Kahneman, D.; Tversky, A.",
                "year": "1974",
                "source": "Science, vol. 185",
                "type": "Article",
                "link": "",
                "notes": "",
                "verified": True,
                "score": 88,
                "addedAt": now - 4 * day,
            },
            {
                "id": new_id(),
                "title": "Rapport sur la réforme de l'audit en zone UEMOA",
                "authors": "Ouédraogo, K.",
                "year": "2021",
                "source": "Revue Africaine de Gouvernance",
                "type": "Rapport",
                "link": "",
                "notes": "À relire avant la section réglementaire.",
                "verified": False,
                "score": 46,
                "addedAt": now - 2 * day,
            },
        ],
        "settings": {},
    }


def _write_unlocked(state):
    os.makedirs(DATA_DIR, exist_ok=True)
    tmp_path = DATA_FILE + ".tmp"
    with open(tmp_path, "w", encoding="utf-8") as f:
        json.dump(state, f, ensure_ascii=False, indent=2)
    os.replace(tmp_path, DATA_FILE)


def load():
    with _lock:
        if not os.path.exists(DATA_FILE):
            state = seed()
            _write_unlocked(state)
            return state
        try:
            with open(DATA_FILE, "r", encoding="utf-8") as f:
                state = json.load(f)
            if not isinstance(state, dict) or "documents" not in state or "library" not in state:
                raise ValueError("unexpected shape")
            state.setdefault("credits", 0)
            state.setdefault("documents", [])
            state.setdefault("library", [])
            state.setdefault("settings", {})
            return state
        except Exception:
            state = seed()
            _write_unlocked(state)
            return state


def save(state):
    with _lock:
        _write_unlocked(state)
