// Cliente da API Zelo. Token JWT guardado com armazenamento seguro (expo-secure-store via @/src/utils/storage).
import { storage } from "@/src/utils/storage";

export const API_URL = `${process.env.EXPO_PUBLIC_BACKEND_URL}/api`;
const TOKEN_KEY = "auth_token";
let token: string | null = null;
let onUnauthorized: (() => void) | null = null;

export class ApiError extends Error {
  status: number;
  offline: boolean;
  constructor(message: string, status: number, offline = false) {
    super(message);
    this.status = status;
    this.offline = offline;
  }
}

export async function loadToken() {
  token = await storage.secureGet<string | null>(TOKEN_KEY, null);
  return token;
}

export async function setToken(t: string | null) {
  token = t;
  if (t) await storage.secureSet(TOKEN_KEY, t);
  else await storage.secureRemove(TOKEN_KEY);
}

export const getToken = () => token;
export const setUnauthorizedHandler = (fn: () => void) => {
  onUnauthorized = fn;
};

export async function api<T = any>(path: string, opts: { method?: string; body?: unknown } = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(API_URL + path, {
      method: opts.method ?? (opts.body !== undefined ? "POST" : "GET"),
      headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
    });
  } catch {
    throw new ApiError("Sem conexão. Verifique sua internet e tente novamente.", 0, true);
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && token) onUnauthorized?.();
    const detail =
      typeof data?.detail === "string"
        ? data.detail
        : Array.isArray(data?.detail)
          ? "Confira os dados informados."
          : "Algo deu errado. Tente novamente.";
    throw new ApiError(detail, res.status);
  }
  return data as T;
}

// Fotos passam pelo backend (armazenamento em nuvem). Token na URL funciona no web e no celular.
export const fileUrl = (path?: string | null) =>
  path?.startsWith("http") ? path : path && token ? `${API_URL}/files/${path}?token=${encodeURIComponent(token)}` : null;

export const errMsg = (e: unknown) => (e instanceof Error ? e.message : "Algo deu errado.");
