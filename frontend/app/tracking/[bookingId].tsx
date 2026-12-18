import { useQueryClient } from "@tanstack/react-query";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { Share, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { SosSheet } from "@/src/components/SosSheet";
import { TrackingMap } from "@/src/components/TrackingMap";
import { useToast } from "@/src/components/toast";
import { Badge, Button, ErrorState, Header, ListSkeleton, ProgressBar, Row, Txt } from "@/src/components/ui";
import { api, errMsg } from "@/src/services/api";
import { useApi } from "@/src/services/hooks";
import { spacing, useTheme } from "@/src/theme";

// Acompanhamento de chegada (deslocamento SIMULADO pelo backend).
export default function Tracking() {
  const { bookingId } = useLocalSearchParams<{ bookingId: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const toast = useToast();
  const qc = useQueryClient();
  const q = useApi<any>(`/bookings/${bookingId}/tracking`, { refetchInterval: 3000 });
  const [sos, setSos] = useState(false);
  const [busy, setBusy] = useState(false);
  const t = q.data;

  const confirm = async () => {
    setBusy(true);
    try {
      await api(`/bookings/${bookingId}/arrive`, { method: "POST" });
      toast.show("Chegada confirmada. Bom serviço!", "success");
      qc.invalidateQueries();
      router.replace({ pathname: "/booking/[id]", params: { id: bookingId } });
    } catch (e) {
      toast.show(errMsg(e), "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.surface }}>
      <Header title="Chegada do prestador" />
      {q.isLoading ? (
        <ListSkeleton rows={2} />
      ) : q.isError ? (
        <ErrorState message={(q.error as Error).message} onRetry={q.refetch} />
      ) : (
        <View style={{ flex: 1, padding: spacing.lg, gap: spacing.lg, paddingBottom: insets.bottom + spacing.lg }}>
          <TrackingMap data={t} />
          <View testID="tracking-panel" style={{ gap: spacing.md }}>
            <Row style={{ justifyContent: "space-between" }}>
              <Txt variant="h2">{t.provider.name}</Txt>
              <Badge testID="tracking-status" label={t.status === "a_caminho" ? "A caminho" : t.status === "chegou" ? "Chegou" : "Em andamento"} tone={t.status === "a_caminho" ? "warning" : "success"} />
            </Row>
            <ProgressBar value={t.progress} />
            <Row style={{ justifyContent: "space-between" }}>
              <Txt testID="tracking-distance">{t.distance_km.toFixed(1).replace(".", ",")} km de distância</Txt>
              <Txt testID="tracking-eta" variant="bodyMedium">{t.eta_min ? `~${t.eta_min} min` : "Chegou"}</Txt>
            </Row>
            <Row>
              <Button testID="share-route-button" small variant="secondary" icon="share-social-outline" title="Compartilhar trajeto" style={{ flex: 1 }} onPress={() => Share.share({ message: t.share_text })} />
              <Button testID="tracking-chat-button" small variant="secondary" icon="chatbubbles-outline" title="Chat" style={{ flex: 1 }} onPress={() => router.push({ pathname: "/chat/[bookingId]", params: { bookingId } })} />
            </Row>
            <Row>
              <Button testID="tracking-sos-button" variant="danger" icon="warning" title="SOS" style={{ flex: 1 }} onPress={() => setSos(true)} />
              <Button testID="confirm-arrival-button" icon="checkmark-circle" title="Confirmar chegada" style={{ flex: 2 }} disabled={t.status === "em_andamento"} loading={busy} onPress={confirm} />
            </Row>
          </View>
        </View>
      )}
      <SosSheet visible={sos} onClose={() => setSos(false)} bookingId={bookingId} />
    </View>
  );
}
