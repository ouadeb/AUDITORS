from fastapi import FastAPI, APIRouter, HTTPException, Depends, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, EmailStr, ConfigDict
from typing import List, Optional, Literal
import uuid
from datetime import datetime, timezone, timedelta
import bcrypt
import jwt as pyjwt

from syscohada_data import SYSCOHADA_ACCOUNTS, SYSCOHADA_KNOWLEDGE
from emergentintegrations.llm.chat import LlmChat, UserMessage


ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

JWT_SECRET = os.environ.get('JWT_SECRET', 'dev-secret')
JWT_ALGO = "HS256"
EMERGENT_LLM_KEY = os.environ.get('EMERGENT_LLM_KEY', '')

app = FastAPI(title="SYSCOHADA Automate API")
api_router = APIRouter(prefix="/api")
security = HTTPBearer(auto_error=False)


# ============================ MODELS ============================
class UserRegister(BaseModel):
    email: EmailStr
    password: str = Field(min_length=6)
    name: str
    company: Optional[str] = None


class UserLogin(BaseModel):
    email: EmailStr
    password: str


class UserPublic(BaseModel):
    id: str
    email: str
    name: str
    company: Optional[str] = None


class AuthResponse(BaseModel):
    token: str
    user: UserPublic


class Account(BaseModel):
    numero: str
    libelle: str
    classe: int
    type: str


class JournalLine(BaseModel):
    compte: str
    libelle_compte: Optional[str] = None
    debit: float = 0.0
    credit: float = 0.0


class JournalEntryCreate(BaseModel):
    date: str  # ISO date
    piece: str  # numéro de pièce
    libelle: str
    lines: List[JournalLine]


class JournalEntry(BaseModel):
    id: str
    user_id: str
    date: str
    piece: str
    libelle: str
    lines: List[JournalLine]
    total_debit: float
    total_credit: float
    created_at: str


class ChatMessageIn(BaseModel):
    session_id: str
    message: str


class ChatMessage(BaseModel):
    id: str
    session_id: str
    role: Literal["user", "assistant"]
    content: str
    created_at: str


# ============================ UTILS ============================
def hash_password(pw: str) -> str:
    return bcrypt.hashpw(pw.encode('utf-8'), bcrypt.gensalt()).decode('utf-8')


def verify_password(pw: str, hashed: str) -> bool:
    return bcrypt.checkpw(pw.encode('utf-8'), hashed.encode('utf-8'))


def create_token(user_id: str) -> str:
    payload = {
        "sub": user_id,
        "exp": datetime.now(timezone.utc) + timedelta(days=30),
        "iat": datetime.now(timezone.utc),
    }
    return pyjwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGO)


async def get_current_user(credentials: Optional[HTTPAuthorizationCredentials] = Depends(security)):
    if not credentials:
        raise HTTPException(status_code=401, detail="Token manquant")
    try:
        payload = pyjwt.decode(credentials.credentials, JWT_SECRET, algorithms=[JWT_ALGO])
        user_id = payload.get("sub")
    except Exception:
        raise HTTPException(status_code=401, detail="Token invalide")
    user = await db.users.find_one({"id": user_id}, {"_id": 0, "password_hash": 0})
    if not user:
        raise HTTPException(status_code=401, detail="Utilisateur introuvable")
    return user


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


# ============================ ROUTES ============================
@api_router.get("/")
async def root():
    return {"message": "SYSCOHADA Automate API", "version": "1.0"}


# --- Auth ---
@api_router.post("/auth/register", response_model=AuthResponse)
async def register(payload: UserRegister):
    existing = await db.users.find_one({"email": payload.email.lower()})
    if existing:
        raise HTTPException(status_code=400, detail="Email déjà utilisé")
    user_id = str(uuid.uuid4())
    doc = {
        "id": user_id,
        "email": payload.email.lower(),
        "name": payload.name,
        "company": payload.company,
        "password_hash": hash_password(payload.password),
        "created_at": now_iso(),
    }
    await db.users.insert_one(doc)
    token = create_token(user_id)
    return AuthResponse(
        token=token,
        user=UserPublic(id=user_id, email=doc["email"], name=doc["name"], company=doc["company"]),
    )


@api_router.post("/auth/login", response_model=AuthResponse)
async def login(payload: UserLogin):
    user = await db.users.find_one({"email": payload.email.lower()})
    if not user or not verify_password(payload.password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="Identifiants invalides")
    token = create_token(user["id"])
    return AuthResponse(
        token=token,
        user=UserPublic(id=user["id"], email=user["email"], name=user["name"], company=user.get("company")),
    )


@api_router.get("/auth/me", response_model=UserPublic)
async def me(user=Depends(get_current_user)):
    return UserPublic(id=user["id"], email=user["email"], name=user["name"], company=user.get("company"))


# --- Plan comptable ---
@api_router.get("/accounts", response_model=List[Account])
async def list_accounts(q: Optional[str] = None, classe: Optional[int] = None):
    accounts = SYSCOHADA_ACCOUNTS
    if classe is not None:
        accounts = [a for a in accounts if a["classe"] == classe]
    if q:
        ql = q.lower()
        accounts = [a for a in accounts if ql in a["numero"].lower() or ql in a["libelle"].lower()]
    return [Account(**a) for a in accounts]


def _find_account(numero: str) -> Optional[dict]:
    for a in SYSCOHADA_ACCOUNTS:
        if a["numero"] == numero:
            return a
    return None


# --- Journal ---
@api_router.post("/journal", response_model=JournalEntry)
async def create_entry(payload: JournalEntryCreate, user=Depends(get_current_user)):
    if not payload.lines or len(payload.lines) < 2:
        raise HTTPException(status_code=400, detail="Une écriture doit contenir au moins 2 lignes")
    total_d = round(sum(l.debit for l in payload.lines), 2)
    total_c = round(sum(l.credit for l in payload.lines), 2)
    if total_d != total_c or total_d == 0:
        raise HTTPException(status_code=400, detail=f"Écriture non équilibrée (D={total_d} / C={total_c})")

    enriched_lines = []
    for l in payload.lines:
        acc = _find_account(l.compte)
        enriched_lines.append({
            "compte": l.compte,
            "libelle_compte": acc["libelle"] if acc else (l.libelle_compte or ""),
            "debit": l.debit,
            "credit": l.credit,
        })

    entry_id = str(uuid.uuid4())
    doc = {
        "id": entry_id,
        "user_id": user["id"],
        "date": payload.date,
        "piece": payload.piece,
        "libelle": payload.libelle,
        "lines": enriched_lines,
        "total_debit": total_d,
        "total_credit": total_c,
        "created_at": now_iso(),
    }
    await db.journal_entries.insert_one(doc)
    doc.pop("_id", None)
    return JournalEntry(**doc)


@api_router.get("/journal", response_model=List[JournalEntry])
async def list_entries(user=Depends(get_current_user)):
    entries = await db.journal_entries.find(
        {"user_id": user["id"]}, {"_id": 0}
    ).sort("date", -1).to_list(1000)
    return [JournalEntry(**e) for e in entries]


@api_router.delete("/journal/{entry_id}")
async def delete_entry(entry_id: str, user=Depends(get_current_user)):
    res = await db.journal_entries.delete_one({"id": entry_id, "user_id": user["id"]})
    if res.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Écriture introuvable")
    return {"ok": True}


# --- Grand livre ---
@api_router.get("/grand-livre/{compte}")
async def grand_livre(compte: str, user=Depends(get_current_user)):
    entries = await db.journal_entries.find(
        {"user_id": user["id"]}, {"_id": 0}
    ).sort("date", 1).to_list(10000)
    rows = []
    total_d = 0.0
    total_c = 0.0
    for e in entries:
        for l in e["lines"]:
            if l["compte"] == compte:
                rows.append({
                    "date": e["date"],
                    "piece": e["piece"],
                    "libelle": e["libelle"],
                    "debit": l["debit"],
                    "credit": l["credit"],
                })
                total_d += l["debit"]
                total_c += l["credit"]
    acc = _find_account(compte)
    return {
        "compte": compte,
        "libelle": acc["libelle"] if acc else "",
        "lines": rows,
        "total_debit": round(total_d, 2),
        "total_credit": round(total_c, 2),
        "solde": round(total_d - total_c, 2),
    }


# --- Balance ---
@api_router.get("/balance")
async def balance(user=Depends(get_current_user)):
    entries = await db.journal_entries.find(
        {"user_id": user["id"]}, {"_id": 0}
    ).to_list(10000)
    totals = {}
    for e in entries:
        for l in e["lines"]:
            k = l["compte"]
            if k not in totals:
                totals[k] = {"compte": k, "libelle": l.get("libelle_compte", ""),
                             "debit": 0.0, "credit": 0.0}
            totals[k]["debit"] += l["debit"]
            totals[k]["credit"] += l["credit"]
    rows = []
    for k, v in totals.items():
        d = round(v["debit"], 2)
        c = round(v["credit"], 2)
        solde = d - c
        rows.append({
            "compte": k,
            "libelle": v["libelle"],
            "debit": d,
            "credit": c,
            "solde_debiteur": round(max(solde, 0), 2),
            "solde_crediteur": round(max(-solde, 0), 2),
        })
    rows.sort(key=lambda x: x["compte"])
    return {
        "rows": rows,
        "total_debit": round(sum(r["debit"] for r in rows), 2),
        "total_credit": round(sum(r["credit"] for r in rows), 2),
    }


# --- États financiers ---
def _class_of(numero: str) -> int:
    try:
        return int(numero[0])
    except Exception:
        return 0


@api_router.get("/etats-financiers")
async def etats_financiers(user=Depends(get_current_user)):
    entries = await db.journal_entries.find(
        {"user_id": user["id"]}, {"_id": 0}
    ).to_list(10000)
    totals = {}
    for e in entries:
        for l in e["lines"]:
            k = l["compte"]
            if k not in totals:
                totals[k] = {"debit": 0.0, "credit": 0.0, "libelle": l.get("libelle_compte", "")}
            totals[k]["debit"] += l["debit"]
            totals[k]["credit"] += l["credit"]

    bilan_actif = []
    bilan_passif = []
    charges = []
    produits = []

    for num, v in totals.items():
        solde = round(v["debit"] - v["credit"], 2)
        cls = _class_of(num)
        row = {"compte": num, "libelle": v["libelle"], "montant": abs(solde)}
        if cls in (2, 3, 5):
            if solde != 0:
                bilan_actif.append({**row, "montant": solde if solde > 0 else 0})
                if solde < 0:
                    bilan_passif.append({**row, "montant": -solde})
        elif cls == 1:
            if solde < 0:
                bilan_passif.append({**row, "montant": -solde})
            elif solde > 0:
                bilan_actif.append(row)
        elif cls == 4:
            if solde > 0:
                bilan_actif.append(row)
            elif solde < 0:
                bilan_passif.append({**row, "montant": -solde})
        elif cls == 6 or cls == 8 and num.startswith("83") or num.startswith("89"):
            charges.append({**row, "montant": round(v["debit"] - v["credit"], 2)})
        elif cls == 7 or (cls == 8 and num.startswith("84")):
            produits.append({**row, "montant": round(v["credit"] - v["debit"], 2)})

    bilan_actif = [r for r in bilan_actif if r["montant"] > 0]
    bilan_passif = [r for r in bilan_passif if r["montant"] > 0]
    charges = [r for r in charges if r["montant"] != 0]
    produits = [r for r in produits if r["montant"] != 0]

    total_charges = round(sum(r["montant"] for r in charges), 2)
    total_produits = round(sum(r["montant"] for r in produits), 2)
    resultat = round(total_produits - total_charges, 2)

    if resultat > 0:
        bilan_passif.append({
            "compte": "120",
            "libelle": "Résultat net : bénéfice",
            "montant": resultat,
        })
    elif resultat < 0:
        bilan_actif.append({
            "compte": "129",
            "libelle": "Résultat net : perte",
            "montant": -resultat,
        })

    total_actif = round(sum(r["montant"] for r in bilan_actif), 2)
    total_passif = round(sum(r["montant"] for r in bilan_passif), 2)

    return {
        "bilan": {
            "actif": bilan_actif,
            "passif": bilan_passif,
            "total_actif": total_actif,
            "total_passif": total_passif,
        },
        "compte_resultat": {
            "charges": charges,
            "produits": produits,
            "total_charges": total_charges,
            "total_produits": total_produits,
            "resultat_net": resultat,
        },
    }


# --- Dashboard ---
@api_router.get("/dashboard")
async def dashboard(user=Depends(get_current_user)):
    entries = await db.journal_entries.find(
        {"user_id": user["id"]}, {"_id": 0}
    ).to_list(10000)
    nb_entries = len(entries)
    total_d = round(sum(e["total_debit"] for e in entries), 2)

    # Recent
    recent = sorted(entries, key=lambda e: e["created_at"], reverse=True)[:5]

    # By class (charges vs produits)
    charges_total = 0.0
    produits_total = 0.0
    for e in entries:
        for l in e["lines"]:
            cls = _class_of(l["compte"])
            if cls == 6:
                charges_total += l["debit"] - l["credit"]
            elif cls == 7:
                produits_total += l["credit"] - l["debit"]

    # Monthly stats (last 6 months)
    from collections import defaultdict
    monthly = defaultdict(lambda: {"charges": 0.0, "produits": 0.0})
    for e in entries:
        try:
            d = datetime.fromisoformat(e["date"])
            key = d.strftime("%Y-%m")
        except Exception:
            continue
        for l in e["lines"]:
            cls = _class_of(l["compte"])
            if cls == 6:
                monthly[key]["charges"] += l["debit"] - l["credit"]
            elif cls == 7:
                monthly[key]["produits"] += l["credit"] - l["debit"]
    monthly_list = [{"mois": k, **v} for k, v in sorted(monthly.items())][-6:]

    return {
        "nb_entries": nb_entries,
        "total_debit": total_d,
        "charges_total": round(charges_total, 2),
        "produits_total": round(produits_total, 2),
        "resultat": round(produits_total - charges_total, 2),
        "recent_entries": recent,
        "monthly": monthly_list,
    }


# --- Assistant IA ---
@api_router.post("/assistant/chat", response_model=ChatMessage)
async def assistant_chat(payload: ChatMessageIn, user=Depends(get_current_user)):
    if not EMERGENT_LLM_KEY:
        raise HTTPException(status_code=500, detail="Clé LLM non configurée")

    # Save user message
    user_msg = {
        "id": str(uuid.uuid4()),
        "user_id": user["id"],
        "session_id": payload.session_id,
        "role": "user",
        "content": payload.message,
        "created_at": now_iso(),
    }
    await db.chat_messages.insert_one(user_msg)

    try:
        chat = LlmChat(
            api_key=EMERGENT_LLM_KEY,
            session_id=f"{user['id']}-{payload.session_id}",
            system_message=SYSCOHADA_KNOWLEDGE,
        ).with_model("anthropic", "claude-sonnet-4-5-20250929")
        response = await chat.send_message(UserMessage(text=payload.message))
    except Exception as e:
        logging.error(f"LLM error: {e}")
        raise HTTPException(status_code=500, detail=f"Erreur IA: {str(e)}")

    assistant_msg = {
        "id": str(uuid.uuid4()),
        "user_id": user["id"],
        "session_id": payload.session_id,
        "role": "assistant",
        "content": response,
        "created_at": now_iso(),
    }
    await db.chat_messages.insert_one(assistant_msg)
    assistant_msg.pop("_id", None)
    assistant_msg.pop("user_id", None)
    return ChatMessage(**assistant_msg)


@api_router.get("/assistant/history/{session_id}", response_model=List[ChatMessage])
async def assistant_history(session_id: str, user=Depends(get_current_user)):
    messages = await db.chat_messages.find(
        {"user_id": user["id"], "session_id": session_id},
        {"_id": 0, "user_id": 0}
    ).sort("created_at", 1).to_list(1000)
    return [ChatMessage(**m) for m in messages]


app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)


@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
