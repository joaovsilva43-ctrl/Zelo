"""Gateway de pagamento SIMULADO (estilo Mercado Pago).

PONTO DE INTEGRAÇÃO FUTURA: substitua `process()` e `auto_confirm_due()` por chamadas
à API real (ex.: Mercado Pago /v1/payments) e trate webhooks para os status pendentes.
Nunca armazenamos número completo de cartão nem CVV — apenas bandeira e últimos 4 dígitos.
"""
import random
import re
import uuid
from datetime import datetime, timedelta, timezone

PIX_AUTO_CONFIRM_SECONDS = 10
BOLETO_AUTO_CONFIRM_SECONDS = 15


def detect_brand(number: str) -> str:
    n = re.sub(r"\D", "", number or "")
    if re.match(r"^4", n):
        return "visa"
    if re.match(r"^(5[1-5]|2[2-7])", n):
        return "mastercard"
    if re.match(r"^3[47]", n):
        return "amex"
    if re.match(r"^(636368|438935|504175|451416|636297|5067|4576|4011|506699)", n):
        return "elo"
    if re.match(r"^(606282|3841)", n):
        return "hipercard"
    return "desconhecida"


def validate_card(card: dict) -> str | None:
    number = re.sub(r"\D", "", card.get("number", ""))
    if not 13 <= len(number) <= 19:
        return "Número do cartão inválido."
    if len((card.get("name") or "").strip()) < 3:
        return "Informe o nome impresso no cartão."
    m = re.match(r"^(\d{2})/(\d{2})$", card.get("expiry", ""))
    if not m:
        return "Validade inválida (use MM/AA)."
    month, year = int(m.group(1)), 2000 + int(m.group(2))
    if not 1 <= month <= 12:
        return "Mês de validade inválido."
    now = datetime.now(timezone.utc)
    if (year, month) < (now.year, now.month):
        return "Cartão vencido."
    cvv = re.sub(r"\D", "", card.get("cvv", ""))
    if len(cvv) not in (3, 4):
        return "CVV inválido."
    return None


def _txid() -> str:
    return "ZL" + uuid.uuid4().hex[:12].upper()


def process(method: str, amount: float, card: dict | None = None, wallet_balance: float = 0) -> dict:
    """Retorna {status: aprovado|pendente|recusado, ...dados públicos do pagamento}."""
    now = datetime.now(timezone.utc)
    base = {"transaction_id": _txid(), "processed_at": now.isoformat()}
    if method in ("credito", "debito"):
        digits = re.sub(r"\D", "", (card or {}).get("number", ""))
        info = {**base, "card_last4": digits[-4:], "card_brand": detect_brand(digits)}
        if digits.endswith("0000"):
            return {**info, "status": "recusado",
                    "reason": "Pagamento recusado pelo emissor do cartão. Tente outra forma de pagamento."}
        return {**info, "status": "aprovado"}
    if method == "pix":
        code = "00020126580014BR.GOV.BCB.PIX0136" + uuid.uuid4().hex + "5204000053039865802BR5904ZELO6009SAOPAULO6304" + str(random.randint(1000, 9999))
        return {**base, "status": "pendente", "pix_code": code,
                "expires_at": (now + timedelta(minutes=10)).isoformat()}
    if method == "boleto":
        barcode = "".join(str(random.randint(0, 9)) for _ in range(47))
        return {**base, "status": "pendente", "boleto_code": barcode,
                "expires_at": (now + timedelta(days=3)).isoformat()}
    if method == "carteira":
        if wallet_balance < amount:
            return {**base, "status": "recusado", "reason": "Saldo insuficiente na Carteira Zelo."}
        return {**base, "status": "aprovado"}
    return {**base, "status": "recusado", "reason": "Forma de pagamento inválida."}


def auto_confirm_due(payment: dict) -> bool:
    """Simula o webhook de confirmação do Pix/boleto após alguns segundos."""
    if payment.get("status") != "pendente":
        return False
    created = datetime.fromisoformat(payment["created_at"])
    wait = PIX_AUTO_CONFIRM_SECONDS if payment["method"] == "pix" else BOLETO_AUTO_CONFIRM_SECONDS
    return (datetime.now(timezone.utc) - created).total_seconds() >= wait
