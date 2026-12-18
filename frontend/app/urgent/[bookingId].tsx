import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { ScrollView, View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withRepeat, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Avatar } from "@/src/components/Avatar";
import { ProviderCard } from "@/src/components/ProviderCard";
import { useToast } from "@/src/components/toast";
import { Button, ErrorState, Header, Icon, ListSkeleton, Txt } from "@/src/components/ui";
import { api, errMsg } from "@/src/services/api";
import { useApi } from "@/src/services/hooks";
import { spacing, useTheme } from "@/src/theme";

// Chamado urgente: contagem regressiva enquanto a babá decide; se recusar/expirar, sugere outras.
export default function UrgentWait() {
  const { bookingId } = useLocalSearchParams<{ bookingId: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const toast = useToast();
  const q = useApi<any>(`/bookings/${bookingId}`, { refetchInterval: 2000 });
  const b = q.data;
  const failed = b && ["recusado", "expirado", "cancelado"].includes(b.status);
  const sugg = useApi<any[]>(failed ? `/urgent/suggestions?exclude=${b.provider_id}` : null);
  const [left, setLeft] = useState(60);
  const pulse = useSharedValue(1);
  useEffect(() => {
    pulse.value = withRepeat(withTiming(1.15, { duration: 800 }), -1, true);
  }, [pulse]);
  const ring = useAnimatedStyle(() => ({ transform: [{ scale: pulse.value }] }));
  useEffect(() => {
    if (!b?.expires_at) return;
    const tick = () => setLeft(Math.max(0, Math.round((new Date(b.expires_at).getTime() - Date.now()) / 1000)));
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [b?.expires_at]);
  useEffect(() => {
    if (b?.status === "aguardando_pagamento") {
      toast.show(`${b.provider_name} aceitou! Faça o pagamento.`, "success");
      router.replace({ pathname: "/checkout/[bookingId]", params: { bookingId: b.id } });
    }
  }, [b?.status, b?.id, b?.provider_name, router, toast]);

  const cancel = async () => {
    try {
      await api(`/bookings/${bookingId}/cancel`, { method: "POST" });
      router.back();
    } catch (e) {
      toast.show(errMsg(e), "error");
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.surface }}>
      <Header title="Chamado urgente" />
      {q.isLoading ? <ListSkeleton rows={2} /> : q.isError ? <ErrorState message={(q.error as Error).message} onRetry={q.refetch} /> : (
        <ScrollView contentContainerStyle={{ padding: spacing.xl, gap: spacing.lg, paddingBottom: insets.bottom + spacing.xl }}>
          {b.status === "aguardando_aceite" ? (
            <View testID="urgent-waiting" style={{ alignItems: "center", gap: spacing.lg, paddingTop: spacing.xl }}>
              <Animated.View style={[{ width: 160, height: 160, borderRadius: 80, backgroundColor: colors.warningSoft, alignItems: "center", justifyContent: "center" }, ring]}>
                <Avatar name={b.provider_name} path={b.provider_photo} size={110} />
              </Animated.View>
              <Txt variant="title" style={{ textAlign: "center" }}>Aguardando {b.provider_name.split(" ")[0]}…</Txt>
              <Txt testID="urgent-countdown" variant="display" color="warning">{left}s</Txt>
              <Txt color="muted" style={{ textAlign: "center" }}>Você será avisado assim que ela responder.</Txt>
              <Button testID="urgent-cancel-button" variant="outline" title="Cancelar chamado" onPress={cancel} />
            </View>
          ) : failed ? (
            <View testID="urgent-failed" style={{ gap: spacing.lg }}>
              <View style={{ alignItems: "center", gap: spacing.sm }}>
                <Icon name={b.status === "recusado" ? "close-circle" : "time"} size={56} color={colors.error} />
                <Txt variant="title" style={{ textAlign: "center" }}>{b.status === "recusado" ? `${b.provider_name.split(" ")[0]} não pode agora` : "Tempo esgotado"}</Txt>
                <Txt color="muted" style={{ textAlign: "center" }}>Veja outras babás urgentes disponíveis:</Txt>
              </View>
              {sugg.isLoading ? <ListSkeleton rows={2} /> : (sugg.data ?? []).length === 0 ? <Txt>Nenhuma outra babá urgente disponível agora.</Txt> : (sugg.data ?? []).map((p, i) => (
                <View key={p.id} style={{ gap: spacing.sm }}>
                  <ProviderCard p={p} index={i} onPress={() => router.push({ pathname: "/provider/[id]", params: { id: p.id } })} />
                  <Button testID={`suggestion-call-${p.id}`} small variant="warning" icon="flash" title={`Chamar ${p.name.split(" ")[0]} agora`} onPress={() => router.replace({ pathname: "/book/[providerId]", params: { providerId: p.id, urgent: "1" } })} />
                </View>
              ))}
            </View>
          ) : (
            <Button title="Ver pedido" onPress={() => router.replace({ pathname: "/booking/[id]", params: { id: b.id } })} />
          )}
        </ScrollView>
      )}
    </View>
  );
}
