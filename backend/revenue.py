"""Modelo de receita do Zelo (estrutura pronta, valores de demonstração)."""

FEES = {
    "client_service_fee_pct": 0.08,   # taxa do Zelo cobrada da família no checkout
    "provider_commission_pct": 0.12,  # comissão retida do prestador por serviço
    "verification_fee": 29.90,        # taxa de verificação de antecedentes (prestador)
    "default_urgency_fee": 25.00,     # taxa de urgência padrão (babá urgente)
}

PLANS = [
    {"id": "prestador_destaque", "audience": "prestador", "name": "Zelo Destaque",
     "price": 39.90, "period": "mês",
     "benefits": ["Perfil em destaque nas buscas", "Selo Destaque", "Relatório de visitas"]},
    {"id": "familia_plus", "audience": "contratante", "name": "Família Plus",
     "price": 29.90, "period": "mês",
     "benefits": ["Prioridade em chamados urgentes", "Contratação recorrente sem taxa", "Suporte prioritário"]},
]

PARTNERSHIPS = [
    {"type": "Condomínios", "desc": "Prestadores verificados para moradores, com desconto."},
    {"type": "Empresas", "desc": "Benefício de cuidado para colaboradores (babá e cuidador)."},
    {"type": "Seguradoras", "desc": "Seguro de serviço e responsabilidade civil."},
    {"type": "Cursos", "desc": "Capacitação de prestadores com certificado no perfil."},
]

PRICE_LIMITS = {  # limites coerentes por tipo de cobrança (R$)
    "empreitada": (30.0, 5000.0),
    "hora": (15.0, 300.0),
    "turno": (50.0, 1500.0),
}
