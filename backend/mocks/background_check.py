"""Verificação de antecedentes SIMULADA.

PONTO DE INTEGRAÇÃO FUTURA: trocar `submit()` por uma chamada ao provedor real
(ex.: emissão/validação de certidão em órgão oficial ou parceiro de background check).
Hoje apenas registramos que a certidão foi APRESENTADA; a aprovação é manual pelo admin.
"""
import uuid
from datetime import datetime, timezone

RETENTION_DAYS = 365  # informado na tela LGPD


def submit(provider_id: str, file_name: str | None) -> dict:
    return {
        "protocol": "AC-" + uuid.uuid4().hex[:8].upper(),
        "status": "em_analise",
        "file_name": file_name or "certidao.pdf",
        "submitted_at": datetime.now(timezone.utc).isoformat(),
        "provider_id": provider_id,
    }
