import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { View } from "react-native";
import Animated, { FadeInUp, FadeOutUp } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import NetInfo from "@react-native-community/netinfo";

import { Icon, Txt } from "./ui";
import { radius, spacing, useTheme } from "@/src/theme";
import { api } from "@/src/services/api";
import { useAuth } from "@/src/services/auth";

type Tone = "success" | "error" | "info";
type ToastCtx = { show: (msg: string, tone?: Tone) => void; unread: number; refreshUnread: () => void };
const Ctx = createContext<ToastCtx>({ show: () => {}, unread: 0, refreshUnread: () => {} });
export const useToast = () => useContext(Ctx);

// Toasts + avisos dentro do app (polling da central de notificações) + aviso de offline.
export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toast, setToast] = useState<{ msg: string; tone: Tone; key: number } | null>(null);
  const [offline, setOffline] = useState(false);
  const [unread, setUnread] = useState(0);
  const seen = useRef<Set<string> | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const { user } = useAuth();

  const show = useCallback((msg: string, tone: Tone = "info") => {
    setToast({ msg, tone, key: Date.now() });
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setToast(null), 3500);
  }, []);

  const refreshUnread = useCallback(async () => {
    if (!user) return;
    try {
      const r = await api<{ items: any[]; unread: number }>("/notifications");
      setUnread(r.unread);
      const ids = new Set(r.items.map((i) => i.id));
      if (seen.current) {
        const fresh = r.items.find((i) => !i.read && !seen.current!.has(i.id));
        if (fresh) show(`${fresh.title} — ${fresh.body}`, "info");
      }
      seen.current = ids;
    } catch {
      // silencioso
    }
  }, [user, show]);

  useEffect(() => {
    seen.current = null;
    if (!user) return;
    refreshUnread();
    const t = setInterval(refreshUnread, 8000);
    return () => clearInterval(t);
  }, [user, refreshUnread]);

  useEffect(() => NetInfo.addEventListener((s) => setOffline(s.isConnected === false)), []);

  const bg = toast?.tone === "error" ? colors.error : toast?.tone === "success" ? colors.success : colors.surfaceInverse;
  const fg = toast?.tone === "error" ? colors.onError : toast?.tone === "success" ? colors.onSuccess : colors.onSurfaceInverse;
  return (
    <Ctx.Provider value={{ show, unread, refreshUnread }}>
      {children}
      {offline ? (
        <View testID="offline-banner" pointerEvents="none" style={{ position: "absolute", top: insets.top + 4, left: spacing.lg, right: spacing.lg, backgroundColor: colors.warning, borderRadius: radius.pill, padding: spacing.sm, flexDirection: "row", gap: 6, justifyContent: "center", alignItems: "center" }}>
          <Icon name="cloud-offline-outline" size={16} color={colors.onWarning} />
          <Txt variant="caption" style={{ color: colors.onWarning }}>
            Você está offline. Seus rascunhos ficam salvos.
          </Txt>
        </View>
      ) : null}
      {toast ? (
        <Animated.View key={toast.key} entering={FadeInUp} exiting={FadeOutUp} testID="toast" pointerEvents="none" style={{ position: "absolute", top: insets.top + (offline ? 48 : 8), left: spacing.lg, right: spacing.lg, backgroundColor: bg, borderRadius: radius.md, padding: spacing.lg, shadowColor: "#000", shadowOpacity: 0.15, shadowRadius: 12, elevation: 6 }}>
          <Txt variant="bodyMedium" style={{ color: fg }}>
            {toast.msg}
          </Txt>
        </Animated.View>
      ) : null}
    </Ctx.Provider>
  );
}
