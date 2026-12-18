import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

import { api, loadToken, setToken, setUnauthorizedHandler } from "./api";

export type User = {
  id: string;
  email: string;
  role: "contratante" | "prestador" | "admin";
  name: string;
  city: string;
  neighborhood: string;
  phone: string;
  photo_path: string | null;
  favorites: string[];
  wallet_balance: number;
  sos_contact: { name: string; phone: string } | null;
};

export type Me = { user: User; provider?: any };

type Ctx = {
  ready: boolean;
  user: User | null;
  provider: any | null;
  login: (email: string, password: string) => Promise<Me>;
  register: (data: { email: string; password: string; role: string; name: string; city?: string; neighborhood?: string }) => Promise<Me>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
  setMe: (me: Me) => void;
};

const AuthContext = createContext<Ctx | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [me, setMeState] = useState<Me | null>(null);

  const logout = useCallback(async () => {
    await setToken(null);
    setMeState(null);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      setToken(null);
      setMeState(null);
    });
    (async () => {
      try {
        if (await loadToken()) setMeState(await api<Me>("/auth/me"));
      } catch {
        // sessão inválida ou offline: mantém deslogado
      } finally {
        setReady(true);
      }
    })();
  }, []);

  const value = useMemo<Ctx>(
    () => ({
      ready,
      user: me?.user ?? null,
      provider: me?.provider ?? null,
      setMe: setMeState,
      logout,
      refresh: async () => setMeState(await api<Me>("/auth/me")),
      login: async (email, password) => {
        const r = await api<Me & { token: string }>("/auth/login", { body: { email, password } });
        await setToken(r.token);
        setMeState(r);
        return r;
      },
      register: async (data) => {
        const r = await api<Me & { token: string }>("/auth/register", { body: data });
        await setToken(r.token);
        setMeState(r);
        return r;
      },
    }),
    [ready, me, logout],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const c = useContext(AuthContext);
  if (!c) throw new Error("useAuth fora do AuthProvider");
  return c;
}
