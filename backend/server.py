"""ZELO API — intermediação entre famílias e prestadores de cuidado e casa."""
import asyncio
import logging
import math
import os
import random
import re
import uuid
from contextlib import suppress
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import List, Optional

import bcrypt
import jwt
from dotenv import load_dotenv
from fastapi import APIRouter, Depends, FastAPI, File, HTTPException, Query, Request, UploadFile
from fastapi.concurrency import run_in_threadpool
from fastapi.responses import Response
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel, Field
from pymongo import ASCENDING, DESCENDING, IndexModel
from starlette.middleware.cors import CORSMiddleware

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / ".env")

import storage  # noqa: E402
from mocks import background_check, payment_gateway  # noqa: E402
from revenue import FEES, PARTNERSHIPS, PLANS, PRICE_LIMITS  # noqa: E402
from seed import apply_demo_photos, seed_database  # noqa: E402

client = AsyncIOMotorClient(os.environ["MONGO_URL"])
db = client[os.environ["DB_NAME"]]
JWT_SECRET = os.environ["JWT_SECRET"]
logger = logging.getLogger("zelo")

INDEXES = {
    "users": [IndexModel([("email", ASCENDING)], name="email", unique=True), IndexModel([("id", ASCENDING)], name="id", unique=True)],
    "providers": [IndexModel([("id", ASCENDING)], name="id", unique=True), IndexModel([("category", ASCENDING), ("approval_status", ASCENDING)], name="cat_status")],
    "reviews": [IndexModel([("provider_id", ASCENDING), ("created_at", DESCENDING)], name="prov_date"), IndexModel([("booking_id", ASCENDING)], name="booking", unique=True)],
    "bookings": [IndexModel([("id", ASCENDING)], name="id", unique=True), IndexModel([("client_id", ASCENDING)], name="client"), IndexModel([("provider_id", ASCENDING)], name="provider")],
    "payments": [IndexModel([("id", ASCENDING)], name="id", unique=True), IndexModel([("booking_id", ASCENDING)], name="booking")],
    "messages": [IndexModel([("booking_id", ASCENDING), ("created_at", ASCENDING)], name="booking_date")],
    "notifications": [IndexModel([("user_id", ASCENDING), ("created_at", DESCENDING)], name="user_date")],
}

PAID_STATUSES = ["confirmado", "a_caminho", "chegou", "em_andamento", "concluido"]
CHAT_STATUSES = ["confirmado", "a_caminho", "chegou", "em_andamento", "concluido"]
URGENT_TIMEOUT_S = 60
TRACK_DURATION_S = 120
EDIT_WINDOW_H = 48
CATEGORIES = {"baba": "Babás", "cuidador": "Cuidadores", "diarista": "Diaristas", "outros": "Outros"}
EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[a-zA-Z]{2,}$")

app = FastAPI(title="Zelo API")
api = APIRouter(prefix="/api")


@app.get("/health", include_in_schema=False)
async def health():
    return {"status": "ok"}


# ---------------------------------------------------------------- helpers
def now() -> datetime:
    return datetime.now(timezone.utc)


def iso(dt: Optional[datetime] = None) -> str:
    return (dt or now()).isoformat()


def parse(s: str) -> datetime:
    return datetime.fromisoformat(s)


def new_id() -> str:
    return str(uuid.uuid4())


def haversine(lat1, lng1, lat2, lng2) -> float:
    r = 6371.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp, dl = math.radians(lat2 - lat1), math.radians(lng2 - lng1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.asin(math.sqrt(a))


def public_user(u: dict) -> dict:
    return {k: v for k, v in u.items() if k not in ("_id", "password_hash")}


async def notify(user_id: str, ntype: str, title: str, body: str, data: Optional[dict] = None):
    await db.notifications.insert_one({"id": new_id(), "user_id": user_id, "type": ntype, "title": title, "body": body,
                                       "data": data or {}, "read": False, "created_at": iso()})


async def rating_stats(provider_ids: Optional[List[str]] = None) -> dict:
    """Nota média e nº de avaliações SEMPRE calculados da lista de avaliações (fonte única)."""
    match = {"hidden": {"$ne": True}}
    if provider_ids is not None:
        match["provider_id"] = {"$in": provider_ids}
    rows = await db.reviews.aggregate([{"$match": match}, {"$group": {"_id": "$provider_id", "avg": {"$avg": "$rating"}, "count": {"$sum": 1}}}]).to_list(None)
    return {r["_id"]: (round(r["avg"], 1), r["count"]) for r in rows}


async def completed_counts(provider_ids: List[str]) -> dict:
    rows = await db.bookings.aggregate([{"$match": {"provider_id": {"$in": provider_ids}, "status": "concluido"}},
                                        {"$group": {"_id": "$provider_id", "n": {"$sum": 1}}}]).to_list(None)
    return {r["_id"]: r["n"] for r in rows}


def verification_text(p: dict) -> Optional[str]:
    v = p.get("verification") or {}
    if v.get("status") == "aprovado" and v.get("certificate_submitted_at"):
        d = parse(v["certificate_submitted_at"]).strftime("%d/%m/%Y")
        return f"Certidão de antecedentes apresentada em {d} e conferida pela equipe Zelo"
    return None


def provider_out(p: dict, stats: dict, completed: dict, lat=None, lng=None, favorites=None) -> dict:
    avg, count = stats.get(p["id"], (0.0, 0))
    out = {k: v for k, v in p.items() if k not in ("_id", "sim_behavior")}
    out.update({"rating_avg": avg, "review_count": count, "completed_services": completed.get(p["id"], 0),
                "verified": (p.get("verification") or {}).get("status") == "aprovado",
                "verification_text": verification_text(p),
                "min_price": min((x["value"] for x in p.get("pricing", [])), default=0),
                "is_favorite": p["id"] in (favorites or [])})
    if lat is not None and lng is not None:
        out["distance_km"] = round(haversine(lat, lng, p["lat"], p["lng"]), 1)
    return out


def validate_pricing(pricing: list, category: str) -> list:
    if not pricing:
        raise HTTPException(400, "Escolha pelo menos um tipo de cobrança.")
    seen, clean = set(), []
    for item in pricing:
        t = item.get("type")
        if t not in PRICE_LIMITS:
            raise HTTPException(400, f"Tipo de cobrança inválido: {t}")
        if t in seen:
            raise HTTPException(400, "Tipo de cobrança repetido.")
        seen.add(t)
        try:
            value = round(float(item.get("value")), 2)
        except (TypeError, ValueError):
            raise HTTPException(400, "Valor inválido.")
        lo, hi = PRICE_LIMITS[t]
        label = {"empreitada": "empreitada", "hora": "por hora", "turno": "por turno"}[t]
        if value < lo or value > hi:
            raise HTTPException(400, f"Valor {label} deve ficar entre R$ {lo:.2f} e R$ {hi:.2f}".replace(".", ","))
        clean.append({"type": t, "value": value})
    if category == "baba" and "turno" not in seen:
        raise HTTPException(400, "Para babás, a cobrança por turno é obrigatória.")
    return clean


# ---------------------------------------------------------------- auth
def hash_pw(p: str) -> str:
    return bcrypt.hashpw(p.encode(), bcrypt.gensalt()).decode()


def make_token(uid: str, role: str) -> str:
    return jwt.encode({"sub": uid, "role": role, "exp": now() + timedelta(days=30)}, JWT_SECRET, algorithm="HS256")


async def current_user(request: Request) -> dict:
    auth = request.headers.get("Authorization", "")
    token = auth[7:] if auth.startswith("Bearer ") else request.query_params.get("token")
    if not token:
        raise HTTPException(401, "Faça login para continuar.")
    try:
        payload = jwt.decode(token, JWT_SECRET, algorithms=["HS256"])
    except jwt.PyJWTError:
        raise HTTPException(401, "Sessão expirada. Entre novamente.")
    u = await db.users.find_one({"id": payload.get("sub")}, {"_id": 0})
    if not u or u.get("disabled"):
        raise HTTPException(401, "Sessão inválida.")
    return u


def require(*roles):
    async def dep(u=Depends(current_user)):
        if u["role"] not in roles:
            raise HTTPException(403, "Sem permissão para esta ação.")
        return u
    return dep


class RegisterIn(BaseModel):
    email: str
    password: str
    role: str
    name: str
    city: str = ""
    neighborhood: str = ""


class LoginIn(BaseModel):
    email: str
    password: str


class ForgotIn(BaseModel):
    email: str


class ResetIn(BaseModel):
    email: str
    code: str
    new_password: str


def check_email_pw(email: str, password: str):
    if not EMAIL_RE.match(email):
        raise HTTPException(400, "E-mail inválido.")
    if len(password) < 8:
        raise HTTPException(400, "A senha precisa ter pelo menos 8 caracteres.")


async def me_payload(u: dict) -> dict:
    out = {"user": public_user(u)}
    if u["role"] == "prestador":
        p = await db.providers.find_one({"id": u["id"]}, {"_id": 0})
        if p:
            stats = await rating_stats([p["id"]])
            out["provider"] = provider_out(p, stats, await completed_counts([p["id"]]))
    return out


@api.post("/auth/register")
async def register(body: RegisterIn):
    email = body.email.strip().lower()
    check_email_pw(email, body.password)
    if body.role not in ("contratante", "prestador"):
        raise HTTPException(400, "Perfil inválido.")
    if len(body.name.strip()) < 2:
        raise HTTPException(400, "Informe seu nome.")
    if await db.users.find_one({"email": email}):
        raise HTTPException(409, "Este e-mail já tem cadastro. Tente entrar.")
    u = {"id": new_id(), "email": email, "password_hash": hash_pw(body.password), "role": body.role,
         "name": body.name.strip(), "city": body.city, "neighborhood": body.neighborhood, "phone": "",
         "photo_path": None, "favorites": [], "wallet_balance": 200.0 if body.role == "contratante" else 0.0,
         "sos_contact": None, "lat": -23.5614, "lng": -46.6820, "created_at": iso()}
    await db.users.insert_one(dict(u))
    if body.role == "prestador":
        await db.providers.insert_one({
            "id": u["id"], "user_id": u["id"], "name": u["name"], "category": "baba", "services": [],
            "city": body.city, "neighborhood": body.neighborhood, "lat": -23.5614 + random.uniform(-0.05, 0.05),
            "lng": -46.6820 + random.uniform(-0.05, 0.05), "bio": "", "experience_years": 0, "experience_desc": "",
            "ages": [], "shifts": {}, "pricing": [], "disponivel_urgencia": False, "urgency_fee": 0.0,
            "avg_response_min": None, "available_now": True, "sim_behavior": None, "premium": False,
            "approval_status": "incompleto", "verification": {"status": "nao_enviado"}, "photo_path": None,
            "created_at": iso()})
    return {"token": make_token(u["id"], u["role"]), **(await me_payload(u))}


@api.post("/auth/login")
async def login(body: LoginIn):
    u = await db.users.find_one({"email": body.email.strip().lower()}, {"_id": 0})
    if not u or not bcrypt.checkpw(body.password.encode(), u["password_hash"].encode()):
        raise HTTPException(401, "E-mail ou senha incorretos.")
    return {"token": make_token(u["id"], u["role"]), **(await me_payload(u))}


@api.get("/auth/me")
async def auth_me(u=Depends(current_user)):
    return await me_payload(u)


@api.post("/auth/forgot")
async def forgot(body: ForgotIn):
    """Fluxo SIMULADO: em produção, enviar o código por e-mail (ex.: Resend) e não retorná-lo."""
    email = body.email.strip().lower()
    if not EMAIL_RE.match(email):
        raise HTTPException(400, "E-mail inválido.")
    code = f"{random.randint(0, 999999):06d}"
    u = await db.users.find_one({"email": email})
    if u:
        await db.password_resets.insert_one({"email": email, "code_hash": hash_pw(code), "used": False,
                                             "expires_at": iso(now() + timedelta(minutes=15))})
    return {"message": "Se o e-mail tiver cadastro, enviamos um código.",
            "simulated_email": {"to": email, "code": code if u else None}}


@api.post("/auth/reset")
async def reset(body: ResetIn):
    email = body.email.strip().lower()
    check_email_pw(email, body.new_password)
    recs = await db.password_resets.find({"email": email, "used": False}, {"_id": 0}).sort("expires_at", -1).to_list(5)
    rec = next((r for r in recs if parse(r["expires_at"]) > now() and bcrypt.checkpw(body.code.encode(), r["code_hash"].encode())), None)
    if not rec:
        raise HTTPException(400, "Código inválido ou expirado.")
    await db.password_resets.update_many({"email": email}, {"$set": {"used": True}})
    await db.users.update_one({"email": email}, {"$set": {"password_hash": hash_pw(body.new_password)}})
    return {"message": "Senha alterada. Entre com a nova senha."}


# ---------------------------------------------------------------- perfil e fotos
class ProfileIn(BaseModel):
    name: Optional[str] = None
    city: Optional[str] = None
    neighborhood: Optional[str] = None
    phone: Optional[str] = None
    sos_contact_name: Optional[str] = None
    sos_contact_phone: Optional[str] = None


@api.put("/me")
async def update_me(body: ProfileIn, u=Depends(current_user)):
    upd = {k: v.strip() for k, v in body.model_dump().items() if v is not None and not k.startswith("sos")}
    if "name" in upd and len(upd["name"]) < 2:
        raise HTTPException(400, "Nome muito curto.")
    if body.sos_contact_name is not None:
        upd["sos_contact"] = {"name": body.sos_contact_name.strip(), "phone": (body.sos_contact_phone or "").strip()}
    await db.users.update_one({"id": u["id"]}, {"$set": upd})
    pupd = {k: upd[k] for k in ("name", "city", "neighborhood") if k in upd}
    if u["role"] == "prestador" and pupd:
        await db.providers.update_one({"id": u["id"]}, {"$set": pupd})
    return await me_payload(await db.users.find_one({"id": u["id"]}, {"_id": 0}))


@api.post("/me/photo")
async def upload_photo(file: UploadFile = File(...), u=Depends(current_user)):
    ctype = file.content_type or "image/jpeg"
    if not ctype.startswith("image/"):
        raise HTTPException(400, "Envie uma imagem.")
    data = await file.read()
    if len(data) > 5 * 1024 * 1024:
        raise HTTPException(400, "Imagem muito grande (máx. 5 MB).")
    ext = "png" if "png" in ctype else "jpg"
    path = f"{storage.APP_NAME}/uploads/{u['id']}/{uuid.uuid4()}.{ext}"
    try:
        res = await run_in_threadpool(storage.put_object, path, data, ctype)
    except Exception as exc:
        logger.error("upload failed: %s", exc)
        raise HTTPException(502, "Não foi possível enviar a foto. Tente novamente.")
    await db.files.insert_one({"path": res["path"], "owner_id": u["id"], "content_type": ctype, "created_at": iso(), "deleted": False})
    await db.users.update_one({"id": u["id"]}, {"$set": {"photo_path": res["path"]}})
    await db.providers.update_one({"id": u["id"]}, {"$set": {"photo_path": res["path"]}})
    return await me_payload(await db.users.find_one({"id": u["id"]}, {"_id": 0}))


@api.delete("/me/photo")
async def remove_photo(u=Depends(current_user)):
    if u.get("photo_path"):
        await db.files.update_one({"path": u["photo_path"]}, {"$set": {"deleted": True}})
    await db.users.update_one({"id": u["id"]}, {"$set": {"photo_path": None}})
    await db.providers.update_one({"id": u["id"]}, {"$set": {"photo_path": None}})
    return await me_payload(await db.users.find_one({"id": u["id"]}, {"_id": 0}))


@api.get("/files/{path:path}")
async def get_file(path: str, u=Depends(current_user)):
    rec = await db.files.find_one({"path": path, "deleted": False})
    if not rec:
        raise HTTPException(404, "Arquivo não encontrado.")
    data, ctype = await run_in_threadpool(storage.get_object, path)
    return Response(content=data, media_type=rec.get("content_type", ctype), headers={"Cache-Control": "private, max-age=86400"})


# ---------------------------------------------------------------- prestador (área do prestador)
class ProviderProfileIn(BaseModel):
    category: str
    services: List[str] = []
    city: str = ""
    neighborhood: str = ""
    bio: str = ""
    experience_years: int = 0
    experience_desc: str = ""
    ages: List[str] = []
    shifts: dict = {}
    pricing: List[dict] = []
    disponivel_urgencia: bool = False
    urgency_fee: float = 0.0


class PricingIn(BaseModel):
    pricing: List[dict]


class CertificateIn(BaseModel):
    lgpd_consent: bool
    file_name: Optional[str] = None


@api.put("/providers/me")
async def update_provider(body: ProviderProfileIn, u=Depends(require("prestador"))):
    if body.category not in CATEGORIES:
        raise HTTPException(400, "Categoria inválida.")
    if not body.services:
        raise HTTPException(400, "Escolha pelo menos um serviço.")
    if not 0 <= body.experience_years <= 60:
        raise HTTPException(400, "Tempo de experiência inválido.")
    pricing = validate_pricing(body.pricing, body.category)
    urg = body.disponivel_urgencia and body.category == "baba"
    if urg and not 0 <= body.urgency_fee <= 200:
        raise HTTPException(400, "Taxa de urgência deve ficar entre R$ 0,00 e R$ 200,00.")
    shifts = {str(k): [s for s in v if s in ("manha", "tarde", "noite")] for k, v in body.shifts.items() if str(k) in "0123456"}
    upd = {**body.model_dump(exclude={"pricing", "shifts"}), "pricing": pricing, "shifts": shifts, "disponivel_urgencia": urg,
           "urgency_fee": round(body.urgency_fee, 2) if urg else 0.0, "avg_response_min": 5 if urg else None}
    await db.providers.update_one({"id": u["id"]}, {"$set": upd})
    await db.users.update_one({"id": u["id"]}, {"$set": {"city": body.city, "neighborhood": body.neighborhood}})
    return await me_payload(u)


@api.put("/providers/me/pricing")
async def update_pricing(body: PricingIn, u=Depends(require("prestador"))):
    p = await db.providers.find_one({"id": u["id"]}, {"_id": 0})
    await db.providers.update_one({"id": u["id"]}, {"$set": {"pricing": validate_pricing(body.pricing, p["category"])}})
    return await me_payload(u)


@api.post("/providers/me/certificate")
async def submit_certificate(body: CertificateIn, u=Depends(require("prestador"))):
    if not body.lgpd_consent:
        raise HTTPException(400, "É preciso aceitar o termo LGPD para enviar a certidão.")
    res = background_check.submit(u["id"], body.file_name)  # MOCK — trocar pela API real
    await db.providers.update_one({"id": u["id"]}, {"$set": {
        "approval_status": "pendente",
        "verification": {"status": "em_analise", "protocol": res["protocol"], "certificate_submitted_at": res["submitted_at"],
                         "approved_at": None, "lgpd_consent_at": iso(), "file_name": res["file_name"]}}})
    return await me_payload(u)


# ---------------------------------------------------------------- busca
@api.get("/categories")
async def categories():
    rows = await db.providers.aggregate([{"$match": {"approval_status": "aprovado"}}, {"$group": {"_id": "$category", "n": {"$sum": 1}}}]).to_list(None)
    counts = {r["_id"]: r["n"] for r in rows}
    return [{"slug": k, "name": v, "count": counts.get(k, 0)} for k, v in CATEGORIES.items()]


@api.get("/providers")
async def list_providers(
    category: Optional[str] = None, mode: str = "normal", q: str = "", min_rating: float = 0, min_reviews: int = 0,
    max_price: Optional[float] = None, charge_type: Optional[str] = None, shift: Optional[str] = None,
    available_now: bool = False, sort: str = "rating", lat: Optional[float] = None, lng: Optional[float] = None,
    favorites_only: bool = False, u=Depends(current_user),
):
    query: dict = {"approval_status": "aprovado"}
    blocked = [b["target_id"] for b in await db.blocks.find({"user_id": u["id"]}, {"_id": 0}).to_list(None)]
    if blocked:
        query["id"] = {"$nin": blocked}
    if category:
        query["category"] = category
    # BABÁS: modo normal mostra SOMENTE quem NÃO atende urgência; modo urgente mostra SOMENTE quem atende.
    if category == "baba":
        query["disponivel_urgencia"] = (mode == "urgente")
    elif mode == "urgente":
        query["disponivel_urgencia"] = True
    if q.strip():
        query["name"] = {"$regex": re.escape(q.strip()), "$options": "i"}
    if charge_type:
        query["pricing.type"] = charge_type
    if available_now:
        query["available_now"] = True
    if shift:
        query["$or"] = [{f"shifts.{d}": shift} for d in range(7)]
    if favorites_only:
        query.setdefault("id", {})["$in"] = u.get("favorites", [])
    docs = await db.providers.find(query, {"_id": 0}).to_list(500)
    ids = [d["id"] for d in docs]
    stats, completed = await rating_stats(ids), await completed_counts(ids)
    lat = lat if lat is not None else u.get("lat")
    lng = lng if lng is not None else u.get("lng")
    items = [provider_out(d, stats, completed, lat, lng, u.get("favorites")) for d in docs]
    items = [i for i in items if i["rating_avg"] >= min_rating and i["review_count"] >= min_reviews]

    def price_of(i):
        if charge_type:
            return next((p["value"] for p in i["pricing"] if p["type"] == charge_type), i["min_price"])
        return i["min_price"]
    if max_price is not None:
        items = [i for i in items if price_of(i) <= max_price]
    keys = {
        "rating": lambda i: (-i["rating_avg"], -i["review_count"]),
        "reviews": lambda i: (-i["review_count"], -i["rating_avg"]),
        "price_asc": lambda i: price_of(i),
        "price_desc": lambda i: -price_of(i),
        "distance": lambda i: i.get("distance_km", 0),
    }
    items.sort(key=keys.get(sort, keys["rating"]))
    items.sort(key=lambda i: not i.get("premium"))  # destaque premium primeiro (modelo de receita)
    return {"items": items, "total": len(items)}


@api.get("/providers/{pid}")
async def get_provider(pid: str, u=Depends(current_user)):
    p = await db.providers.find_one({"id": pid}, {"_id": 0})
    if not p or (p["approval_status"] != "aprovado" and u["role"] != "admin" and u["id"] != pid):
        raise HTTPException(404, "Prestador não encontrado.")
    stats, completed = await rating_stats([pid]), await completed_counts([pid])
    out = provider_out(p, stats, completed, u.get("lat"), u.get("lng"), u.get("favorites"))
    out["recent_reviews"] = await db.reviews.find({"provider_id": pid, "hidden": {"$ne": True}}, {"_id": 0}).sort("created_at", -1).to_list(3)
    out["distribution"] = await distribution(pid)
    return out


async def distribution(pid: str) -> dict:
    rows = await db.reviews.aggregate([{"$match": {"provider_id": pid, "hidden": {"$ne": True}}},
                                       {"$group": {"_id": "$rating", "n": {"$sum": 1}}}]).to_list(None)
    d = {str(i): 0 for i in range(1, 6)}
    for r in rows:
        d[str(r["_id"])] = r["n"]
    return d


@api.get("/providers/{pid}/reviews")
async def provider_reviews(pid: str, page: int = Query(1, ge=1), limit: int = Query(10, ge=1, le=50),
                           rating: Optional[int] = Query(None, ge=1, le=5), sort: str = "recent", u=Depends(current_user)):
    base = {"provider_id": pid, "hidden": {"$ne": True}}
    q = {**base, **({"rating": rating} if rating else {})}
    order = {"recent": [("created_at", -1)], "best": [("rating", -1), ("created_at", -1)], "worst": [("rating", 1), ("created_at", -1)]}
    total = await db.reviews.count_documents(q)
    items = await db.reviews.find(q, {"_id": 0}).sort(order.get(sort, order["recent"])).skip((page - 1) * limit).limit(limit).to_list(limit)
    dist = await distribution(pid)
    all_total = sum(dist.values())
    avg = round(sum(int(k) * v for k, v in dist.items()) / all_total, 1) if all_total else 0.0
    return {"items": items, "total": total, "page": page, "has_more": page * limit < total,
            "distribution": dist, "all_total": all_total, "average": avg}


@api.post("/favorites/{pid}")
async def toggle_favorite(pid: str, u=Depends(require("contratante"))):
    favs = u.get("favorites", [])
    favs = [f for f in favs if f != pid] if pid in favs else favs + [pid]
    await db.users.update_one({"id": u["id"]}, {"$set": {"favorites": favs}})
    return {"favorites": favs, "is_favorite": pid in favs}


# ---------------------------------------------------------------- pedidos
class BookingIn(BaseModel):
    provider_id: str
    pricing_type: str
    hours: int = 1
    date: str
    shift: str = "manha"
    address: str
    notes: str = ""
    urgent: bool = False
    recurring_days: List[int] = []
    dest_lat: Optional[float] = None
    dest_lng: Optional[float] = None


async def labor_warning(client_id: str, provider_id: str, date: str, recurring_days: List[int]) -> bool:
    """Alerta de possível vínculo trabalhista: mais de 2 dias/semana na mesma casa."""
    if len(set(recurring_days)) > 2:
        return True
    d = datetime.fromisoformat(date).date()
    start = d - timedelta(days=d.weekday())
    end = start + timedelta(days=6)
    rows = await db.bookings.find({"client_id": client_id, "provider_id": provider_id, "status": {"$nin": ["cancelado", "recusado", "expirado"]},
                                   "date": {"$gte": start.isoformat(), "$lte": end.isoformat()}}, {"_id": 0, "date": 1}).to_list(None)
    return len({r["date"] for r in rows} | {date}) > 2


def booking_price(p: dict, pricing_type: str, hours: int, urgent: bool) -> dict:
    item = next((x for x in p["pricing"] if x["type"] == pricing_type), None)
    if not item:
        raise HTTPException(400, "Este prestador não oferece esse tipo de cobrança.")
    if pricing_type == "hora" and not 1 <= hours <= 12:
        raise HTTPException(400, "Escolha de 1 a 12 horas.")
    value = round(item["value"] * (hours if pricing_type == "hora" else 1), 2)
    urgency_fee = p.get("urgency_fee", 0.0) if urgent else 0.0
    zelo_fee = round(value * FEES["client_service_fee_pct"], 2)
    return {"value": value, "urgency_fee": urgency_fee, "zelo_fee": zelo_fee, "total": round(value + urgency_fee + zelo_fee, 2)}


@api.post("/bookings")
async def create_booking(body: BookingIn, u=Depends(require("contratante"))):
    p = await db.providers.find_one({"id": body.provider_id, "approval_status": "aprovado"}, {"_id": 0})
    if not p:
        raise HTTPException(404, "Prestador não encontrado.")
    if body.urgent and not (p["category"] == "baba" and p["disponivel_urgencia"]):
        raise HTTPException(400, "Este prestador não atende urgência.")
    try:
        datetime.fromisoformat(body.date)
    except ValueError:
        raise HTTPException(400, "Data inválida.")
    if len(body.address.strip()) < 5:
        raise HTTPException(400, "Informe o endereço do serviço.")
    price = booking_price(p, body.pricing_type, body.hours, body.urgent)
    warn = await labor_warning(u["id"], p["id"], body.date, body.recurring_days)
    b = {"id": new_id(), "client_id": u["id"], "client_name": u["name"], "provider_id": p["id"], "provider_name": p["name"],
         "category": p["category"], "pricing_type": body.pricing_type, "hours": body.hours, **price, "urgent": body.urgent,
         "date": body.date, "shift": body.shift, "address": body.address.strip(), "notes": body.notes.strip(),
         "status": "aguardando_aceite" if body.urgent else "aguardando_pagamento", "paid": False,
         "recurring_days": sorted(set(body.recurring_days)), "labor_warning": warn,
         "dest_lat": body.dest_lat if body.dest_lat is not None else u.get("lat"),
         "dest_lng": body.dest_lng if body.dest_lng is not None else u.get("lng"),
         "created_at": iso(), "expires_at": iso(now() + timedelta(seconds=URGENT_TIMEOUT_S)) if body.urgent else None}
    await db.bookings.insert_one(dict(b))
    if body.urgent:
        await notify(p["id"], "urgente", "Pedido urgente!", f"{u['name']} precisa de babá agora. Responda em 60s.", {"booking_id": b["id"]})
    else:
        await notify(p["id"], "pedido", "Novo pedido", f"{u['name']} quer contratar você para {body.date}.", {"booking_id": b["id"]})
    return b


async def refresh_booking(b: dict) -> dict:
    """Resolve simulações pendentes (aceite urgente, expiração, Pix/boleto, deslocamento)."""
    t = now()
    if b["status"] == "aguardando_aceite":
        p = await db.providers.find_one({"id": b["provider_id"]}, {"_id": 0, "sim_behavior": 1})
        elapsed = (t - parse(b["created_at"])).total_seconds()
        behavior = (p or {}).get("sim_behavior")
        new = None
        if behavior == "aceita" and elapsed >= 6:
            new = "aguardando_pagamento"
        elif behavior == "recusa" and elapsed >= 8:
            new = "recusado"
        elif t > parse(b["expires_at"]):
            new = "expirado"
        if new:
            await db.bookings.update_one({"id": b["id"], "status": "aguardando_aceite"}, {"$set": {"status": new, "responded_at": iso()}})
            b["status"] = new
            msg = {"aguardando_pagamento": ("Pedido aceito!", f"{b['provider_name']} aceitou. Faça o pagamento para confirmar."),
                   "recusado": ("Pedido recusado", f"{b['provider_name']} não pode atender agora. Veja outras babás."),
                   "expirado": ("Tempo esgotado", "A babá não respondeu a tempo. Veja outras babás urgentes.")}[new]
            await notify(b["client_id"], "aceite" if new == "aguardando_pagamento" else "urgente", msg[0], msg[1], {"booking_id": b["id"]})
    if b["status"] == "pagamento_pendente":
        pay = await db.payments.find_one({"booking_id": b["id"], "status": "pendente"}, {"_id": 0})
        if pay:
            await refresh_payment(pay)
            b = await db.bookings.find_one({"id": b["id"]}, {"_id": 0})
    if b["status"] == "a_caminho" and b.get("tracking_started_at"):
        if (t - parse(b["tracking_started_at"])).total_seconds() >= TRACK_DURATION_S:
            await db.bookings.update_one({"id": b["id"], "status": "a_caminho"}, {"$set": {"status": "chegou", "arrived_at": iso()}})
            b["status"] = "chegou"
            await notify(b["client_id"], "chegada", "Prestador chegou", f"{b['provider_name']} chegou ao local. Confirme a chegada.", {"booking_id": b["id"]})
    return b


async def booking_for(bid: str, u: dict) -> dict:
    b = await db.bookings.find_one({"id": bid}, {"_id": 0})
    if not b or (u["id"] not in (b["client_id"], b["provider_id"]) and u["role"] != "admin"):
        raise HTTPException(404, "Pedido não encontrado.")
    return await refresh_booking(b)


async def enrich(bookings: list) -> list:
    pids = list({b["provider_id"] for b in bookings})
    cids = list({b["client_id"] for b in bookings})
    provs = {p["id"]: p for p in await db.providers.find({"id": {"$in": pids}}, {"_id": 0, "id": 1, "photo_path": 1, "category": 1, "demo": 1}).to_list(None)}
    clients = {c["id"]: c for c in await db.users.find({"id": {"$in": cids}}, {"_id": 0, "id": 1, "photo_path": 1}).to_list(None)}
    reviews = {r["booking_id"]: r for r in await db.reviews.find({"booking_id": {"$in": [b["id"] for b in bookings]}}, {"_id": 0}).to_list(None)}
    for b in bookings:
        b["provider_photo"] = provs.get(b["provider_id"], {}).get("photo_path")
        b["client_photo"] = clients.get(b["client_id"], {}).get("photo_path")
        r = reviews.get(b["id"])
        b["review"] = r
        b["can_review"] = b["status"] == "concluido" and b.get("paid") and r is None
        b["chat_enabled"] = b["status"] in CHAT_STATUSES
        b["auto_reply"] = bool(provs.get(b["provider_id"], {}).get("demo"))
        t = b.get("typing")
        b["typing"] = t if t and parse(t["until"]) > now() else None
    return bookings


@api.get("/bookings")
async def my_bookings(u=Depends(current_user)):
    field = "provider_id" if u["role"] == "prestador" else "client_id"
    rows = await db.bookings.find({field: u["id"]}, {"_id": 0}).sort("created_at", -1).to_list(200)
    rows = [await refresh_booking(b) for b in rows]
    return await enrich(rows)


@api.get("/bookings/{bid}")
async def get_booking(bid: str, u=Depends(current_user)):
    return (await enrich([await booking_for(bid, u)]))[0]


class RespondIn(BaseModel):
    accept: bool


@api.post("/bookings/{bid}/respond")
async def respond(bid: str, body: RespondIn, u=Depends(require("prestador"))):
    b = await booking_for(bid, u)
    if b["provider_id"] != u["id"] or b["status"] != "aguardando_aceite":
        raise HTTPException(400, "Este pedido não está mais aguardando resposta.")
    new = "aguardando_pagamento" if body.accept else "recusado"
    await db.bookings.update_one({"id": bid}, {"$set": {"status": new, "responded_at": iso()}})
    await notify(b["client_id"], "aceite" if body.accept else "urgente", "Pedido aceito!" if body.accept else "Pedido recusado",
                 f"{u['name']} {'aceitou. Faça o pagamento.' if body.accept else 'não pode atender agora.'}", {"booking_id": bid})
    return await get_booking(bid, u)


@api.post("/bookings/{bid}/arrive")
async def confirm_arrival(bid: str, u=Depends(current_user)):
    b = await booking_for(bid, u)
    if b["status"] not in ("a_caminho", "chegou"):
        raise HTTPException(400, "Não é possível confirmar a chegada agora.")
    await db.bookings.update_one({"id": bid}, {"$set": {"status": "em_andamento", "arrived_at": b.get("arrived_at") or iso()}})
    await notify(b["provider_id"], "chegada", "Chegada confirmada", "A família confirmou sua chegada. Bom serviço!", {"booking_id": bid})
    return await get_booking(bid, u)


@api.post("/bookings/{bid}/complete")
async def complete(bid: str, u=Depends(current_user)):
    b = await booking_for(bid, u)
    if b["status"] not in ("confirmado", "a_caminho", "chegou", "em_andamento") or not b.get("paid"):
        raise HTTPException(400, "Só é possível concluir um serviço pago e em andamento.")
    await db.bookings.update_one({"id": bid}, {"$set": {"status": "concluido", "completed_at": iso()}})
    await notify(b["client_id"], "concluido", "Serviço concluído", f"Como foi com {b['provider_name']}? Avalie agora.", {"booking_id": bid})
    await notify(b["provider_id"], "concluido", "Serviço concluído", "O serviço foi marcado como concluído.", {"booking_id": bid})
    return await get_booking(bid, u)


@api.post("/bookings/{bid}/cancel")
async def cancel(bid: str, u=Depends(current_user)):
    b = await booking_for(bid, u)
    if b["status"] not in ("aguardando_aceite", "aguardando_pagamento"):
        raise HTTPException(400, "Este pedido não pode mais ser cancelado pelo app. Fale com o suporte.")
    await db.bookings.update_one({"id": bid}, {"$set": {"status": "cancelado"}})
    return await get_booking(bid, u)


@api.post("/bookings/{bid}/repeat")
async def repeat(bid: str, u=Depends(require("contratante"))):
    """Contratação recorrente com um toque: repete o mesmo serviço na semana seguinte."""
    b = await booking_for(bid, u)
    p = await db.providers.find_one({"id": b["provider_id"], "approval_status": "aprovado"}, {"_id": 0})
    if not p:
        raise HTTPException(400, "Prestador indisponível.")
    nd = max(datetime.fromisoformat(b["date"]).date() + timedelta(days=7), now().date() + timedelta(days=1))
    price = booking_price(p, b["pricing_type"], b.get("hours", 1), False)
    days = b.get("recurring_days") or [nd.weekday()]
    nb = {**{k: b[k] for k in ("client_id", "client_name", "provider_id", "provider_name", "category", "pricing_type", "hours", "shift", "address", "dest_lat", "dest_lng")},
          **price, "id": new_id(), "urgent": False, "date": nd.isoformat(), "notes": b.get("notes", ""), "status": "aguardando_pagamento",
          "paid": False, "recurring_days": days, "recurring_from": bid,
          "labor_warning": await labor_warning(u["id"], p["id"], nd.isoformat(), days), "created_at": iso(), "expires_at": None}
    await db.bookings.insert_one(dict(nb))
    await notify(p["id"], "pedido", "Pedido recorrente", f"{u['name']} quer repetir o serviço em {nd.strftime('%d/%m')}.", {"booking_id": nb["id"]})
    return nb


@api.get("/bookings/{bid}/tracking")
async def tracking(bid: str, u=Depends(current_user)):
    """Deslocamento SIMULADO. PONTO DE INTEGRAÇÃO: trocar por posições reais enviadas pelo app do prestador."""
    b = await booking_for(bid, u)
    if b["status"] not in ("a_caminho", "chegou", "em_andamento", "confirmado"):
        raise HTTPException(400, "O acompanhamento é liberado após o pagamento.")
    p = await db.providers.find_one({"id": b["provider_id"]}, {"_id": 0})
    if b["status"] == "confirmado":
        await db.bookings.update_one({"id": bid}, {"$set": {"status": "a_caminho", "tracking_started_at": iso()}})
        b = await booking_for(bid, u)
        await notify(b["client_id"], "a_caminho", "Prestador a caminho", f"{b['provider_name']} saiu para o local.", {"booking_id": bid})
    start_lat, start_lng = p["lat"], p["lng"]
    dlat, dlng = b.get("dest_lat") or -23.5614, b.get("dest_lng") or -46.6820
    elapsed = (now() - parse(b["tracking_started_at"])).total_seconds() if b.get("tracking_started_at") else TRACK_DURATION_S
    prog = 1.0 if b["status"] in ("chegou", "em_andamento") else min(1.0, elapsed / TRACK_DURATION_S)
    lat, lng = start_lat + (dlat - start_lat) * prog, start_lng + (dlng - start_lng) * prog
    total_km = haversine(start_lat, start_lng, dlat, dlng)
    remaining = round(haversine(lat, lng, dlat, dlng), 2)
    eta = 0 if prog >= 1 else max(1, math.ceil((TRACK_DURATION_S - elapsed) / 60 * max(1, total_km / 3)))
    return {"status": b["status"], "provider": {"lat": lat, "lng": lng, "name": b["provider_name"]},
            "destination": {"lat": dlat, "lng": dlng, "address": b["address"]}, "origin": {"lat": start_lat, "lng": start_lng},
            "distance_km": remaining, "eta_min": eta, "progress": round(prog, 3),
            "share_text": f"Acompanhe pelo Zelo: {b['provider_name']} está a {remaining:.1f} km de {b['address']} (chegada em ~{eta} min)."}


@api.post("/bookings/{bid}/sos")
async def sos(bid: str, u=Depends(current_user)):
    """SOS SIMULADO: registra o alerta e avisa contato cadastrado + suporte. Integração futura: SMS/WhatsApp/ligação."""
    b = await booking_for(bid, u)
    contact = u.get("sos_contact") or {}
    await db.sos_alerts.insert_one({"id": new_id(), "booking_id": bid, "user_id": u["id"], "user_name": u["name"], "contact": contact, "created_at": iso()})
    for adm in await db.users.find({"role": "admin"}, {"_id": 0, "id": 1}).to_list(None):
        await notify(adm["id"], "sos", "SOS acionado", f"{u['name']} acionou SOS no pedido de {b['provider_name']}.", {"booking_id": bid})
    who = f"{contact.get('name')} ({contact.get('phone')})" if contact.get("name") else "nenhum contato cadastrado"
    return {"message": f"Alerta enviado ao suporte Zelo e a {who}.", "contact": contact or None}


@api.get("/urgent/suggestions")
async def urgent_suggestions(exclude: str = "", u=Depends(current_user)):
    res = await list_providers(category="baba", mode="urgente", sort="rating", u=u, q="", min_rating=0, min_reviews=0, max_price=None,
                               charge_type=None, shift=None, available_now=True, lat=None, lng=None, favorites_only=False)
    return [i for i in res["items"] if i["id"] != exclude][:5]


# ---------------------------------------------------------------- pagamentos
class CardIn(BaseModel):
    number: str
    name: str
    expiry: str
    cvv: str


class PaymentIn(BaseModel):
    booking_id: str
    method: str
    installments: int = 1
    card: Optional[CardIn] = None


async def apply_approved(pay: dict):
    b = await db.bookings.find_one({"id": pay["booking_id"]}, {"_id": 0})
    await db.bookings.update_one({"id": b["id"]}, {"$set": {"status": "confirmado", "paid": True, "paid_at": iso(), "payment_id": pay["id"]}})
    await notify(b["provider_id"], "pedido", "Serviço confirmado", f"{b['client_name']} pagou. Serviço em {b['date']}.", {"booking_id": b["id"]})
    await notify(b["client_id"], "pagamento", "Pagamento aprovado", f"Comprovante {pay['transaction_id']}. Chat e mapa liberados.", {"booking_id": b["id"], "payment_id": pay["id"]})


async def refresh_payment(pay: dict) -> dict:
    if payment_gateway.auto_confirm_due(pay):
        res = await db.payments.update_one({"id": pay["id"], "status": "pendente"}, {"$set": {"status": "aprovado", "approved_at": iso()}})
        if res.modified_count:
            pay["status"] = "aprovado"
            await apply_approved(pay)
    return pay


@api.post("/payments")
async def pay(body: PaymentIn, u=Depends(require("contratante"))):
    b = await booking_for(body.booking_id, u)
    if b["client_id"] != u["id"]:
        raise HTTPException(403, "Pedido de outra conta.")
    if b["status"] not in ("aguardando_pagamento",):
        raise HTTPException(400, "Este pedido não está aguardando pagamento.")
    if body.method not in ("pix", "credito", "debito", "boleto", "carteira"):
        raise HTTPException(400, "Forma de pagamento inválida.")
    installments = body.installments if body.method == "credito" else 1
    if not 1 <= installments <= 6:
        raise HTTPException(400, "Parcelas de 1x a 6x.")
    card = None
    if body.method in ("credito", "debito"):
        if not body.card:
            raise HTTPException(400, "Informe os dados do cartão.")
        card = body.card.model_dump()
        err = payment_gateway.validate_card(card)
        if err:
            raise HTTPException(400, err)
    res = payment_gateway.process(body.method, b["total"], card, u.get("wallet_balance", 0))  # MOCK
    p = {"id": new_id(), "booking_id": b["id"], "client_id": u["id"], "provider_id": b["provider_id"], "provider_name": b["provider_name"],
         "method": body.method, "installments": installments, "amount": b["total"], "value": b["value"], "urgency_fee": b["urgency_fee"],
         "zelo_fee": b["zelo_fee"], "commission": round(b["value"] * FEES["provider_commission_pct"], 2),
         "pricing_type": b["pricing_type"], "created_at": iso(), **res}
    await db.payments.insert_one(dict(p))
    await db.bookings.update_one({"id": b["id"]}, {"$set": {"payment_id": p["id"]}})
    if res["status"] == "aprovado":
        if body.method == "carteira":
            await db.users.update_one({"id": u["id"]}, {"$inc": {"wallet_balance": -b["total"]}})
        await apply_approved(p)
    elif res["status"] == "pendente":
        await db.bookings.update_one({"id": b["id"]}, {"$set": {"status": "pagamento_pendente"}})
    p.pop("_id", None)
    return p


@api.get("/payments")
async def my_payments(u=Depends(current_user)):
    field = "provider_id" if u["role"] == "prestador" else "client_id"
    rows = await db.payments.find({field: u["id"]}, {"_id": 0}).sort("created_at", -1).to_list(200)
    return [await refresh_payment(r) for r in rows]


@api.get("/payments/{pid}")
async def get_payment(pid: str, u=Depends(current_user)):
    p = await db.payments.find_one({"id": pid}, {"_id": 0})
    if not p or (u["id"] not in (p["client_id"], p["provider_id"]) and u["role"] != "admin"):
        raise HTTPException(404, "Pagamento não encontrado.")
    return await refresh_payment(p)


# ---------------------------------------------------------------- chat
class MessageIn(BaseModel):
    text: str = Field(min_length=1, max_length=1000)


@api.get("/conversations")
async def conversations(u=Depends(current_user)):
    field = "provider_id" if u["role"] == "prestador" else "client_id"
    rows = await db.bookings.find({field: u["id"], "status": {"$in": CHAT_STATUSES}}, {"_id": 0}).sort("created_at", -1).to_list(100)
    rows = await enrich(rows)
    for b in rows:
        last = await db.messages.find({"booking_id": b["id"]}, {"_id": 0}).sort("created_at", -1).to_list(1)
        b["last_message"] = last[0] if last else None
    rows.sort(key=lambda b: (b["last_message"] or {}).get("created_at", b["created_at"]), reverse=True)
    return rows


@api.get("/bookings/{bid}/messages")
async def get_messages(bid: str, u=Depends(current_user)):
    b = await booking_for(bid, u)
    if b["status"] not in CHAT_STATUSES:
        raise HTTPException(403, "O chat é liberado após a contratação.")
    return await db.messages.find({"booking_id": bid}, {"_id": 0}).sort("created_at", 1).to_list(500)


@api.post("/bookings/{bid}/messages")
async def send_message(bid: str, body: MessageIn, u=Depends(current_user)):
    b = await booking_for(bid, u)
    if b["status"] not in CHAT_STATUSES:
        raise HTTPException(403, "O chat é liberado após a contratação.")
    other = b["provider_id"] if u["id"] == b["client_id"] else b["client_id"]
    if await db.blocks.find_one({"user_id": other, "target_id": u["id"]}):
        raise HTTPException(403, "Não é possível enviar mensagens para este usuário.")
    m = {"id": new_id(), "booking_id": bid, "sender_id": u["id"], "sender_name": u["name"], "text": body.text.strip(), "created_at": iso()}
    await db.messages.insert_one(dict(m))
    await notify(other, "mensagem", f"Nova mensagem de {u['name'].split()[0]}", body.text.strip()[:80], {"booking_id": bid})
    if u["id"] == b["client_id"]:
        p = await db.providers.find_one({"id": b["provider_id"]}, {"_id": 0, "demo": 1})
        if p and p.get("demo"):
            task = asyncio.create_task(demo_auto_reply(b))
            _reply_tasks.add(task)
            task.add_done_callback(_reply_tasks.discard)
    return m


# Respostas automáticas SIMULADAS dos prestadores de demonstração (remover ao ter prestadores reais).
DEMO_REPLIES = [
    "Olá! Posso sim, que horário você precisa?",
    "Pode deixar, chego no horário combinado.",
    "Combinado! Qualquer coisa me avise por aqui.",
    "Oi! Tudo certo, já anotei os detalhes.",
    "Perfeito. Preciso levar algum material?",
    "Obrigada pela confiança! Até lá.",
    "Claro! Tem alguma recomendação especial?",
    "Entendi. Estou à disposição para o que precisar.",
]
_reply_tasks: set = set()


async def demo_auto_reply(b: dict):
    try:
        await asyncio.sleep(random.uniform(2, 3))
        await db.bookings.update_one({"id": b["id"]}, {"$set": {"typing": {"user_id": b["provider_id"], "until": iso(now() + timedelta(seconds=5))}}})
        await asyncio.sleep(random.uniform(1.5, 2.5))
        last = await db.messages.find({"booking_id": b["id"], "sender_id": b["provider_id"]}, {"_id": 0, "text": 1}).sort("created_at", -1).to_list(1)
        options = [r for r in DEMO_REPLIES if not last or r != last[0]["text"]]
        m = {"id": new_id(), "booking_id": b["id"], "sender_id": b["provider_id"], "sender_name": b["provider_name"],
             "text": random.choice(options), "created_at": iso(), "auto": True}
        await db.messages.insert_one(dict(m))
        await db.bookings.update_one({"id": b["id"]}, {"$unset": {"typing": ""}})
        await notify(b["client_id"], "mensagem", f"Nova mensagem de {b['provider_name'].split()[0]}", m["text"], {"booking_id": b["id"]})
    except Exception as exc:
        logger.error("demo auto reply failed: %s", exc)


# ---------------------------------------------------------------- avaliações
class Criteria(BaseModel):
    pontualidade: int = Field(ge=1, le=5)
    cuidado: int = Field(ge=1, le=5)
    comunicacao: int = Field(ge=1, le=5)


class ReviewIn(BaseModel):
    booking_id: str
    rating: int = Field(ge=1, le=5)
    criteria: Criteria
    comment: str = Field(default="", max_length=600)


class ReviewEditIn(BaseModel):
    rating: int = Field(ge=1, le=5)
    criteria: Criteria
    comment: str = Field(default="", max_length=600)


class ReplyIn(BaseModel):
    text: str = Field(min_length=1, max_length=400)


@api.post("/reviews")
async def create_review(body: ReviewIn, u=Depends(require("contratante"))):
    b = await db.bookings.find_one({"id": body.booking_id}, {"_id": 0})
    if not b or b["client_id"] != u["id"]:
        raise HTTPException(403, "Só quem contratou pode avaliar.")
    if b["status"] != "concluido" or not b.get("paid"):
        raise HTTPException(400, "Só é possível avaliar serviços concluídos e pagos pelo Zelo.")
    if await db.reviews.find_one({"booking_id": b["id"]}):
        raise HTTPException(409, "Este serviço já foi avaliado.")
    r = {"id": new_id(), "provider_id": b["provider_id"], "booking_id": b["id"], "author_id": u["id"], "author_name": u["name"],
         "rating": body.rating, "criteria": body.criteria.model_dump(), "comment": body.comment.strip(), "reply": None,
         "hidden": False, "created_at": iso(), "updated_at": iso()}
    await db.reviews.insert_one(dict(r))
    await notify(b["provider_id"], "avaliacao", "Nova avaliação", f"Você recebeu {body.rating} estrela(s). Responda se quiser.", {"provider_id": b["provider_id"]})
    return r


@api.put("/reviews/{rid}")
async def edit_review(rid: str, body: ReviewEditIn, u=Depends(require("contratante"))):
    r = await db.reviews.find_one({"id": rid}, {"_id": 0})
    if not r or r["author_id"] != u["id"]:
        raise HTTPException(404, "Avaliação não encontrada.")
    if now() - parse(r["created_at"]) > timedelta(hours=EDIT_WINDOW_H):
        raise HTTPException(400, "O prazo de 48 horas para editar já passou.")
    upd = {"rating": body.rating, "criteria": body.criteria.model_dump(), "comment": body.comment.strip(), "updated_at": iso()}
    await db.reviews.update_one({"id": rid}, {"$set": upd})
    return {**r, **upd}


@api.post("/reviews/{rid}/reply")
async def reply_review(rid: str, body: ReplyIn, u=Depends(require("prestador"))):
    r = await db.reviews.find_one({"id": rid}, {"_id": 0})
    if not r or r["provider_id"] != u["id"]:
        raise HTTPException(404, "Avaliação não encontrada.")
    reply = {"text": body.text.strip(), "created_at": iso()}
    await db.reviews.update_one({"id": rid}, {"$set": {"reply": reply}})
    return {**r, "reply": reply}


# ---------------------------------------------------------------- avisos, denúncias, bloqueios, planos
@api.get("/notifications")
async def notifications(u=Depends(current_user)):
    items = await db.notifications.find({"user_id": u["id"]}, {"_id": 0}).sort("created_at", -1).to_list(100)
    return {"items": items, "unread": sum(1 for i in items if not i["read"])}


@api.post("/notifications/read-all")
async def read_all(u=Depends(current_user)):
    await db.notifications.update_many({"user_id": u["id"]}, {"$set": {"read": True}})
    return {"ok": True}


class ReportIn(BaseModel):
    target_user_id: str
    reason: str = Field(min_length=3, max_length=500)
    block: bool = False


@api.post("/reports")
async def report(body: ReportIn, u=Depends(current_user)):
    target = await db.users.find_one({"id": body.target_user_id}, {"_id": 0})
    if not target:
        raise HTTPException(404, "Usuário não encontrado.")
    await db.reports.insert_one({"id": new_id(), "reporter_id": u["id"], "reporter_name": u["name"], "target_user_id": target["id"],
                                 "target_name": target["name"], "reason": body.reason.strip(), "status": "aberta", "created_at": iso()})
    if body.block:
        await db.blocks.update_one({"user_id": u["id"], "target_id": target["id"]}, {"$set": {"created_at": iso()}}, upsert=True)
    return {"message": "Denúncia enviada. Nossa equipe vai analisar." + (" Usuário bloqueado." if body.block else "")}


@api.post("/blocks/{target_id}")
async def block(target_id: str, u=Depends(current_user)):
    await db.blocks.update_one({"user_id": u["id"], "target_id": target_id}, {"$set": {"created_at": iso()}}, upsert=True)
    return {"message": "Usuário bloqueado. Ele não aparecerá mais para você."}


@api.get("/plans")
async def plans():
    return {"fees": FEES, "plans": PLANS, "partnerships": PARTNERSHIPS, "price_limits": PRICE_LIMITS}


# ---------------------------------------------------------------- admin
class DecisionIn(BaseModel):
    approve: bool
    note: str = ""


class ResolveIn(BaseModel):
    action: str  # arquivar | bloquear


class HideIn(BaseModel):
    hidden: bool


@api.get("/admin/metrics")
async def admin_metrics(u=Depends(require("admin"))):
    pays = await db.payments.find({"status": "aprovado"}, {"_id": 0}).to_list(None)
    stats = await db.reviews.aggregate([{"$match": {"hidden": {"$ne": True}}}, {"$group": {"_id": None, "avg": {"$avg": "$rating"}, "n": {"$sum": 1}}}]).to_list(1)
    return {
        "services_total": await db.bookings.count_documents({}),
        "services_completed": await db.bookings.count_documents({"status": "concluido"}),
        "urgent_total": await db.bookings.count_documents({"urgent": True}),
        "urgent_accepted": await db.bookings.count_documents({"urgent": True, "status": {"$in": ["aguardando_pagamento", "pagamento_pendente"] + PAID_STATUSES}}),
        "avg_rating": round(stats[0]["avg"], 2) if stats else 0, "reviews_total": stats[0]["n"] if stats else 0,
        "gmv": round(sum(p["amount"] for p in pays), 2), "zelo_fees": round(sum(p["zelo_fee"] for p in pays), 2),
        "commissions": round(sum(p.get("commission", 0) for p in pays), 2), "urgency_fees": round(sum(p["urgency_fee"] for p in pays), 2),
        "providers_pending": await db.providers.count_documents({"approval_status": "pendente"}),
        "reports_open": await db.reports.count_documents({"status": "aberta"}),
        "users_total": await db.users.count_documents({}),
    }


@api.get("/admin/providers")
async def admin_providers(status: str = "pendente", u=Depends(require("admin"))):
    rows = await db.providers.find({"approval_status": status}, {"_id": 0}).sort("created_at", -1).to_list(200)
    stats, comp = await rating_stats([r["id"] for r in rows]), await completed_counts([r["id"] for r in rows])
    return [provider_out(r, stats, comp) for r in rows]


@api.post("/admin/providers/{pid}/decision")
async def admin_decision(pid: str, body: DecisionIn, u=Depends(require("admin"))):
    p = await db.providers.find_one({"id": pid}, {"_id": 0})
    if not p:
        raise HTTPException(404, "Prestador não encontrado.")
    v = p.get("verification") or {}
    v.update({"status": "aprovado" if body.approve else "recusado", "approved_at": iso() if body.approve else None, "note": body.note})
    await db.providers.update_one({"id": pid}, {"$set": {"approval_status": "aprovado" if body.approve else "recusado", "verification": v}})
    await notify(pid, "cadastro", "Cadastro aprovado!" if body.approve else "Cadastro não aprovado",
                 "Seu perfil já aparece nas buscas." if body.approve else (body.note or "Revise seus dados e a certidão."))
    return {"ok": True}


@api.get("/admin/reports")
async def admin_reports(u=Depends(require("admin"))):
    return await db.reports.find({}, {"_id": 0}).sort("created_at", -1).to_list(200)


@api.post("/admin/reports/{rid}/resolve")
async def admin_resolve(rid: str, body: ResolveIn, u=Depends(require("admin"))):
    r = await db.reports.find_one({"id": rid}, {"_id": 0})
    if not r:
        raise HTTPException(404, "Denúncia não encontrada.")
    if body.action == "bloquear":
        await db.users.update_one({"id": r["target_user_id"]}, {"$set": {"disabled": True}})
        await db.providers.update_one({"id": r["target_user_id"]}, {"$set": {"approval_status": "suspenso"}})
    await db.reports.update_one({"id": rid}, {"$set": {"status": "bloqueado" if body.action == "bloquear" else "arquivada", "resolved_at": iso()}})
    return {"ok": True}


@api.get("/admin/reviews")
async def admin_reviews(u=Depends(require("admin"))):
    return await db.reviews.find({}, {"_id": 0}).sort([("rating", 1), ("created_at", -1)]).to_list(100)


@api.post("/admin/reviews/{rid}/hide")
async def admin_hide(rid: str, body: HideIn, u=Depends(require("admin"))):
    await db.reviews.update_one({"id": rid}, {"$set": {"hidden": body.hidden}})
    return {"ok": True}


@api.get("/admin/payments")
async def admin_payments(u=Depends(require("admin"))):
    return await db.payments.find({}, {"_id": 0}).sort("created_at", -1).to_list(200)


app.include_router(api)
app.add_middleware(CORSMiddleware, allow_credentials=True, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])
logging.basicConfig(level=logging.INFO, format="%(asctime)s - %(name)s - %(levelname)s - %(message)s")


async def ensure_indexes():
    for coll, models in INDEXES.items():
        for m in models:
            try:
                await db[coll].create_indexes([m])
            except Exception as exc:
                logger.error("index %s.%s: %s", coll, m.document["name"], exc)


@app.on_event("startup")
async def startup():
    await seed_database(db, FEES)
    await apply_demo_photos(db)
    app.state.index_task = asyncio.create_task(ensure_indexes())
    await run_in_threadpool(storage.safe_init)


@app.on_event("shutdown")
async def shutdown():
    app.state.index_task.cancel()
    with suppress(asyncio.CancelledError):
        await app.state.index_task
    client.close()
