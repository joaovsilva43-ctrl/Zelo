export const brl = (n: number | null | undefined) =>
  "R$ " +
  (n ?? 0)
    .toFixed(2)
    .replace(".", ",")
    .replace(/\B(?=(\d{3})+(?!\d))/g, ".");

export const rating = (n: number) => n.toFixed(1).replace(".", ",");

export const reviewsLabel = (n: number) => `${n} ${n === 1 ? "avaliação" : "avaliações"}`;

export const dateBR = (iso?: string | null) => {
  if (!iso) return "";
  const d = new Date(iso.length === 10 ? iso + "T12:00:00" : iso);
  return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" });
};

export const timeBR = (iso: string) =>
  new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });

export const dateTimeBR = (iso: string) => `${dateBR(iso)} às ${timeBR(iso)}`;

export const CATEGORY_LABEL: Record<string, string> = { baba: "Babá", cuidador: "Cuidador(a)", diarista: "Diarista", outros: "Outros" };
export const CATEGORY_PLURAL: Record<string, string> = { baba: "Babás", cuidador: "Cuidadores", diarista: "Diaristas", outros: "Outros" };
export const PRICING_LABEL: Record<string, string> = { empreitada: "Empreitada", hora: "Por hora", turno: "Por turno" };
export const PRICING_SUFFIX: Record<string, string> = { empreitada: "/serviço", hora: "/hora", turno: "/turno" };
export const SHIFT_LABEL: Record<string, string> = { manha: "Manhã", tarde: "Tarde", noite: "Noite" };
export const WEEKDAYS = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];
export const AGES = [
  { id: "0-1", label: "0 a 1 ano" },
  { id: "1-3", label: "1 a 3 anos" },
  { id: "4-6", label: "4 a 6 anos" },
  { id: "7-12", label: "7 a 12 anos" },
];
// Limites coerentes por tipo (espelham backend/revenue.py)
export const PRICE_LIMITS: Record<string, [number, number]> = { empreitada: [30, 5000], hora: [15, 300], turno: [50, 1500] };

export const STATUS: Record<string, { label: string; tone: "brand" | "warning" | "error" | "success" | "muted" }> = {
  aguardando_aceite: { label: "Aguardando resposta", tone: "warning" },
  aguardando_pagamento: { label: "Aguardando pagamento", tone: "warning" },
  pagamento_pendente: { label: "Pagamento pendente", tone: "warning" },
  confirmado: { label: "Confirmado", tone: "brand" },
  a_caminho: { label: "A caminho", tone: "brand" },
  chegou: { label: "Chegou", tone: "success" },
  em_andamento: { label: "Em andamento", tone: "brand" },
  concluido: { label: "Concluído", tone: "success" },
  cancelado: { label: "Cancelado", tone: "muted" },
  recusado: { label: "Recusado", tone: "error" },
  expirado: { label: "Expirado", tone: "muted" },
};

export const METHOD_LABEL: Record<string, string> = {
  pix: "Pix",
  credito: "Cartão de crédito",
  debito: "Cartão de débito",
  boleto: "Boleto",
  carteira: "Carteira Zelo",
};

export const initials = (name?: string) =>
  (name || "?")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("") || "?";

export const passwordStrength = (p: string): { score: 0 | 1 | 2 | 3; label: string } => {
  if (p.length < 8) return { score: 0, label: "Muito curta" };
  let s = 0;
  if (/[a-z]/.test(p) && /[A-Z]/.test(p)) s++;
  if (/\d/.test(p)) s++;
  if (/[^A-Za-z0-9]/.test(p) || p.length >= 12) s++;
  const score = Math.max(1, s) as 1 | 2 | 3;
  return { score, label: ["", "Fraca", "Média", "Forte"][score] };
};

export const isEmail = (e: string) => /^[^@\s]+@[^@\s]+\.[a-zA-Z]{2,}$/.test(e.trim());
