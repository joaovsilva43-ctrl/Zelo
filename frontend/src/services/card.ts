// Utilitários de cartão (apenas formatação/validação no app; nada é armazenado).
export const onlyDigits = (s: string) => s.replace(/\D/g, "");

export function detectBrand(number: string): string {
  const n = onlyDigits(number);
  if (/^(636368|438935|504175|451416|636297|5067|4576|4011|506699)/.test(n)) return "Elo";
  if (/^(606282|3841)/.test(n)) return "Hipercard";
  if (/^4/.test(n)) return "Visa";
  if (/^(5[1-5]|2[2-7])/.test(n)) return "Mastercard";
  if (/^3[47]/.test(n)) return "Amex";
  return "";
}

export const maskCard = (s: string) =>
  onlyDigits(s)
    .slice(0, 19)
    .replace(/(\d{4})(?=\d)/g, "$1 ");

export const maskExpiry = (s: string) => {
  const d = onlyDigits(s).slice(0, 4);
  return d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d;
};

export function validateCard(c: { number: string; name: string; expiry: string; cvv: string }) {
  const e: Record<string, string> = {};
  const n = onlyDigits(c.number);
  if (n.length < 13 || n.length > 19) e.number = "Número incompleto.";
  if (c.name.trim().length < 3) e.name = "Digite o nome como está no cartão.";
  const m = c.expiry.match(/^(\d{2})\/(\d{2})$/);
  if (!m) e.expiry = "Use MM/AA.";
  else {
    const mm = +m[1];
    const yy = 2000 + +m[2];
    const now = new Date();
    if (mm < 1 || mm > 12) e.expiry = "Mês inválido.";
    else if (yy < now.getFullYear() || (yy === now.getFullYear() && mm < now.getMonth() + 1)) e.expiry = "Cartão vencido.";
  }
  if (!/^\d{3,4}$/.test(c.cvv)) e.cvv = "3 ou 4 dígitos.";
  return e;
}
