"""Dados de demonstração do Zelo. Idempotente: só roda se a versão do seed mudar."""
import random
import uuid
from datetime import datetime, timedelta, timezone

import bcrypt

SEED_VERSION = "zelo-v3"
DEMO_PASSWORD = "Zelo@2026"

ALL = ["manha", "tarde", "noite"]

# (nome, categoria, serviços, bairro, anos, urgência, nº avaliações, nota-alvo, preços, turnos, disponível agora, comportamento simulado)
PROVIDERS = [
    ("Ana Beatriz Lima", "baba", ["Babá", "Acompanhamento escolar"], "Pinheiros", 6, True, 12, 4.7,
     {"turno": 160, "hora": 35, "empreitada": 900}, {d: ALL for d in range(6)}, True, "manual"),
    ("Juliana Ferreira", "baba", ["Babá", "Recém-nascidos"], "Vila Mariana", 9, False, 32, 4.8,
     {"turno": 180, "hora": 40}, {d: ["manha", "tarde"] for d in range(5)}, True, None),
    ("Mariana Costa", "baba", ["Babá", "Brincadeiras educativas"], "Moema", 4, False, 7, 4.5,
     {"turno": 140, "hora": 30, "empreitada": 750}, {0: ALL, 2: ALL, 4: ALL, 5: ["manha"]}, False, None),
    ("Camila Rocha", "baba", ["Babá", "Pernoite"], "Perdizes", 5, True, 18, 4.9,
     {"turno": 170, "hora": 38}, {d: ["tarde", "noite"] for d in range(7)}, True, "aceita"),
    ("Patrícia Alves", "baba", ["Babá"], "Santana", 3, True, 4, 4.0,
     {"turno": 120, "hora": 28}, {d: ["noite"] for d in range(7)}, True, "recusa"),
    ("Luana Martins", "baba", ["Babá", "Crianças com TEA"], "Tatuapé", 7, False, 15, 4.6,
     {"turno": 190, "empreitada": 1100}, {d: ["manha"] for d in range(5)}, False, None),
    ("Sônia Ribeiro", "cuidador", ["Cuidadora de idosos", "Medicação"], "Butantã", 12, False, 20, 4.9,
     {"turno": 220, "hora": 45, "empreitada": 1600}, {d: ALL for d in range(7)}, True, None),
    ("Roberto Nunes", "cuidador", ["Cuidador de idosos", "Mobilidade"], "Lapa", 8, False, 9, 4.4,
     {"hora": 42, "turno": 200}, {d: ["manha", "tarde"] for d in range(6)}, False, None),
    ("Helena Duarte", "cuidador", ["Cuidadora", "Pós-operatório"], "Ipiranga", 10, False, 3, 4.3,
     {"empreitada": 1400, "hora": 50}, {1: ALL, 3: ALL, 5: ALL}, True, None),
    ("Cláudia Santos", "diarista", ["Faxina completa", "Passar roupa"], "Vila Madalena", 11, False, 25, 4.7,
     {"empreitada": 220, "hora": 35}, {d: ["manha", "tarde"] for d in range(6)}, True, None),
    ("Rita Oliveira", "diarista", ["Faxina", "Organização"], "Saúde", 6, False, 5, 4.2,
     {"empreitada": 180}, {0: ["manha"], 2: ["manha"], 4: ["manha"]}, False, None),
    ("Fernanda Gomes", "diarista", ["Faxina pesada", "Pós-obra"], "Mooca", 4, False, 1, 5.0,
     {"empreitada": 280, "hora": 40}, {d: ["manha", "tarde"] for d in range(5)}, True, None),
    ("Marcos Pereira", "outros", ["Jardinagem", "Pequenos reparos"], "Pompeia", 15, False, 2, 4.5,
     {"empreitada": 250, "hora": 60}, {5: ALL, 6: ["manha"]}, True, None),
]

COMMENTS = {
    5: ["Excelente! Muito atenciosa e pontual.", "As crianças adoraram, super recomendo.", "Cuidado impecável, voltaremos a contratar.",
        "Profissional incrível, comunicação ótima o tempo todo.", "Chegou no horário e deixou tudo em ordem."],
    4: ["Muito bom, só atrasou alguns minutos.", "Ótima profissional, gostamos bastante.", "Atenciosa, recomendo."],
    3: ["Serviço ok, mas a comunicação pode melhorar.", "Razoável, esperava um pouco mais."],
    2: ["Atrasou bastante e não avisou.", "Não seguiu algumas orientações."],
    1: ["Não compareceu no horário combinado.", "Experiência ruim."],
}
AUTHORS = ["Carla M.", "Pedro S.", "Fernanda L.", "Ricardo A.", "Beatriz T.", "Gustavo R.", "Aline P.", "Marcelo K.",
           "Tatiane F.", "Eduardo B.", "Vanessa C.", "Rodrigo D."]


def _hash(p):
    return bcrypt.hashpw(p.encode(), bcrypt.gensalt()).decode()


def _ratings(rng, count, target):
    """Gera notas com média próxima da nota-alvo."""
    out = []
    for _ in range(count):
        r = rng.random()
        base = round(target)
        if r < 0.65:
            v = 5 if target >= 4.5 else base
        elif r < 0.85:
            v = 4
        elif r < 0.95:
            v = 3
        else:
            v = rng.choice([1, 2])
        out.append(max(1, min(5, v)))
    return out


async def seed_database(db, fees):
    meta = await db.meta.find_one({"key": "seed"})
    # Só popula um banco vazio; nunca apaga dados existentes.
    if meta or await db.users.count_documents({}) > 0:
        return
    rng = random.Random(42)
    now = datetime.now(timezone.utc)
    pw = _hash(DEMO_PASSWORD)

    def user(email, role, name, **extra):
        return {"id": str(uuid.uuid4()), "email": email, "password_hash": pw, "role": role, "name": name,
                "city": "São Paulo", "neighborhood": extra.pop("neighborhood", "Pinheiros"), "phone": "",
                "photo_path": None, "favorites": [], "wallet_balance": extra.pop("wallet", 0.0),
                "sos_contact": extra.pop("sos", None), "lat": -23.5614, "lng": -46.6820,
                "created_at": now.isoformat(), **extra}

    client = user("contratante@zelo.com", "contratante", "Carolina Mendes", wallet=500.0,
                  sos={"name": "Paulo Mendes", "phone": "(11) 98888-7777"})
    admin = user("admin@zelo.com", "admin", "Administrador Zelo")
    users = [client, admin]
    providers = []
    reviewers = []
    for i, a in enumerate(AUTHORS):
        reviewers.append(user(f"cliente{i + 1}@demo.zelo.com", "contratante", a))
    users += reviewers

    for idx, (name, cat, services, bairro, years, urg, n_rev, target, prices, shifts, avail, behavior) in enumerate(PROVIDERS):
        email = "prestador@zelo.com" if idx == 0 else f"prestador{idx + 1}@demo.zelo.com"
        u = user(email, "prestador", name, neighborhood=bairro)
        users.append(u)
        submitted = (now - timedelta(days=60 + idx * 7))
        providers.append({
            "id": u["id"], "user_id": u["id"], "name": name, "category": cat, "services": services,
            "city": "São Paulo", "neighborhood": bairro,
            "lat": -23.5614 + rng.uniform(-0.09, 0.09), "lng": -46.6820 + rng.uniform(-0.09, 0.09),
            "bio": f"Olá! Sou {name.split()[0]}, trabalho com {services[0].lower()} há {years} anos. Gosto de rotina organizada e comunicação clara com a família.",
            "experience_years": years,
            "experience_desc": f"{years} anos de experiência com {', '.join(s.lower() for s in services)}.",
            "ages": ["0-1", "1-3", "4-6", "7-12"][: 2 + idx % 3] if cat == "baba" else [],
            "shifts": {str(k): v for k, v in shifts.items()},
            "pricing": [{"type": t, "value": float(v)} for t, v in prices.items()],
            "disponivel_urgencia": urg,
            "urgency_fee": fees["default_urgency_fee"] if urg else 0.0,
            "avg_response_min": 3 + idx % 5 if urg else None,
            "available_now": avail,
            "sim_behavior": behavior,
            "premium": idx in (1, 6),
            "approval_status": "aprovado",
            "verification": {"status": "aprovado", "protocol": f"AC-DEMO{idx:03d}",
                             "certificate_submitted_at": submitted.isoformat(),
                             "approved_at": (submitted + timedelta(days=2)).isoformat(),
                             "lgpd_consent_at": submitted.isoformat()},
            "photo_path": None, "created_at": submitted.isoformat(),
        })
        # avaliações + serviços concluídos correspondentes (fonte única: a lista de avaliações)
        for j, rating in enumerate(_ratings(rng, n_rev, target)):
            author = reviewers[(idx + j) % len(reviewers)]
            when = now - timedelta(days=3 + j * 9 + rng.randint(0, 5), hours=rng.randint(0, 20))
            ptype = list(prices.keys())[0]
            value = float(prices[ptype])
            bid = str(uuid.uuid4())
            await db.bookings.insert_one({
                "id": bid, "client_id": author["id"], "client_name": author["name"], "provider_id": u["id"],
                "provider_name": name, "category": cat, "pricing_type": ptype, "hours": 1, "value": value,
                "urgent": False, "urgency_fee": 0.0, "zelo_fee": round(value * fees["client_service_fee_pct"], 2),
                "total": round(value * (1 + fees["client_service_fee_pct"]), 2),
                "date": when.date().isoformat(), "shift": "manha", "address": "Endereço de demonstração",
                "status": "concluido", "paid": True, "recurring_days": [], "created_at": when.isoformat(),
                "completed_at": when.isoformat(),
            })
            crit = {k: max(1, min(5, rating + rng.choice([-1, 0, 0, 1]))) for k in ["pontualidade", "cuidado", "comunicacao"]}
            await db.reviews.insert_one({
                "id": str(uuid.uuid4()), "provider_id": u["id"], "booking_id": bid, "author_id": author["id"],
                "author_name": author["name"], "rating": rating, "criteria": crit,
                "comment": rng.choice(COMMENTS[rating]),
                "reply": ({"text": "Obrigada pela confiança! Foi um prazer.", "created_at": (when + timedelta(days=1)).isoformat()}
                          if rng.random() < 0.3 else None),
                "hidden": False, "created_at": when.isoformat(), "updated_at": when.isoformat(),
            })

    # Prestador aguardando aprovação (fila do admin)
    pend = user("prestador.novo@demo.zelo.com", "prestador", "Rosa Almeida", neighborhood="Jabaquara")
    users.append(pend)
    sub = now - timedelta(days=1)
    providers.append({
        "id": pend["id"], "user_id": pend["id"], "name": "Rosa Almeida", "category": "cuidador",
        "services": ["Cuidadora de idosos"], "city": "São Paulo", "neighborhood": "Jabaquara",
        "lat": -23.64, "lng": -46.64, "bio": "Cuidadora com curso técnico de enfermagem.", "experience_years": 2,
        "experience_desc": "2 anos em casa de repouso.", "ages": [], "shifts": {str(d): ["manha"] for d in range(5)},
        "pricing": [{"type": "hora", "value": 35.0}], "disponivel_urgencia": False, "urgency_fee": 0.0,
        "avg_response_min": None, "available_now": True, "sim_behavior": None, "premium": False,
        "approval_status": "pendente",
        "verification": {"status": "em_analise", "protocol": "AC-NOVO001", "certificate_submitted_at": sub.isoformat(),
                         "approved_at": None, "lgpd_consent_at": sub.isoformat()},
        "photo_path": None, "created_at": sub.isoformat(),
    })

    # Serviço concluído e pago SEM avaliação (libera o botão "Avaliar" para o contratante demo)
    mariana = providers[2]
    done = now - timedelta(hours=5)
    await db.bookings.insert_one({
        "id": str(uuid.uuid4()), "client_id": client["id"], "client_name": client["name"], "provider_id": mariana["id"],
        "provider_name": mariana["name"], "category": "baba", "pricing_type": "turno", "hours": 1, "value": 140.0,
        "urgent": False, "urgency_fee": 0.0, "zelo_fee": 11.2, "total": 151.2, "date": done.date().isoformat(),
        "shift": "tarde", "address": "Rua dos Pinheiros, 100", "status": "concluido", "paid": True,
        "recurring_days": [], "created_at": (done - timedelta(days=1)).isoformat(), "completed_at": done.isoformat(),
    })
    # Denúncia de exemplo para moderação
    await db.reports.insert_one({"id": str(uuid.uuid4()), "reporter_id": client["id"], "reporter_name": client["name"],
                                 "target_user_id": providers[4]["id"], "target_name": providers[4]["name"],
                                 "reason": "Pediu para combinar pagamento por fora do app.", "status": "aberta",
                                 "created_at": now.isoformat()})
    await db.users.insert_many(users)
    await db.providers.insert_many(providers)
    await db.meta.update_one({"key": "seed"}, {"$set": {"version": SEED_VERSION}}, upsert=True)


# Fotos de exemplo (randomuser.me) para os prestadores de DEMONSTRAÇÃO — uma diferente para cada.
# Contas criadas pelo usuário NÃO recebem foto: começam com avatar neutro (iniciais).
DEMO_PHOTOS = {
    "Ana Beatriz Lima": "women/44", "Juliana Ferreira": "women/65", "Mariana Costa": "women/68",
    "Camila Rocha": "women/17", "Patrícia Alves": "women/90", "Luana Martins": "women/26",
    "Sônia Ribeiro": "women/79", "Roberto Nunes": "men/52", "Helena Duarte": "women/57",
    "Cláudia Santos": "women/33", "Rita Oliveira": "women/85", "Fernanda Gomes": "women/12",
    "Marcos Pereira": "men/32", "Rosa Almeida": "women/71",
}


async def apply_demo_photos(db):
    """Roda uma vez: marca prestadores demo (auto-resposta no chat) e aplica fotos de exemplo."""
    if await db.meta.find_one({"key": "demo_photos_v1"}):
        return
    for name, path in DEMO_PHOTOS.items():
        url = f"https://randomuser.me/api/portraits/{path}.jpg"
        u = await db.users.find_one({"name": name, "role": "prestador",
                                     "email": {"$regex": r"(@demo\.zelo\.com|^prestador@zelo\.com)$"}}, {"_id": 0, "id": 1, "photo_path": 1})
        if not u:
            continue
        await db.providers.update_one({"id": u["id"]}, {"$set": {"demo": True}})
        if not u.get("photo_path") or not str(u["photo_path"]).startswith("http"):
            await db.users.update_one({"id": u["id"]}, {"$set": {"photo_path": url}})
            await db.providers.update_one({"id": u["id"]}, {"$set": {"photo_path": url}})
    await db.meta.update_one({"key": "demo_photos_v1"}, {"$set": {"done": True}}, upsert=True)
