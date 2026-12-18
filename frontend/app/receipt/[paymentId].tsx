import { useQueryClient } from "@tanstack/react-query";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { ScrollView, View } from "react-native";
import * as Clipboard from "expo-clipboard";
import Animated, { ZoomIn } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useToast } from "@/src/components/toast";
import { Button, Card, Divider, ErrorState, Header, Icon, ListSkeleton, Row, SimBanner, Txt } from "@/src/components/ui";
import { brl, dateTimeBR, METHOD_LABEL, PRICING_LABEL } from "@/src/services/format";
import { useApi } from "@/src/services/hooks";
import { spacing, useTheme } from "@/src/theme";

// QR Code ilustrativo (simulado) gerado a partir do código Pix.
function FakeQR({ code }: { code: string }) {
  const { colors } = useTheme();
  const cells = useMemo(() => {
    const n = 25;
    let h = 7;
    return Array.from({ length: n * n }).map((_, i) => {
      h = (h * 31 + code.charCodeAt(i % code.length)) % 1000003;
      const x = i % n;
      const y = Math.floor(i / n);
      const finder = (x < 7 && y < 7) || (x > n - 8 && y < 7) || (x < 7 && y > n - 8);
      if (finder) {
        const fx = x > n - 8 ? x - (n - 7) : x;
        const fy = y > n - 8 ? y - (n - 7) : y;
        return fx === 0 || fx === 6 || fy === 0 || fy === 6 || (fx > 1 && fx < 5 && fy > 1 && fy < 5);
      }
      return h % 2 === 0;
    });
  }, [code]);
  return (
    <View testID="pix-qr" style={{ width: 200, height: 200, flexDirection: "row", flexWrap: "wrap", backgroundColor: "#FFFFFF", padding: 0 }}>
      {cells.map((on, i) => (
        <View key={i} style={{ width: 8, height: 8, backgroundColor: on ? "#1A1C19" : "#FFFFFF" }} />
      ))}
      <View style={{ position: "absolute", left: 84, top: 84, width: 32, height: 32, borderRadius: 8, backgroundColor: colors.brandPrimary, alignItems: "center", justifyContent: "center" }}>
        <Icon name="heart" size={18} color={colors.onBrandPrimary} />
      </View>
    </View>
  );
}

export default function Receipt() {
  const { paymentId } = useLocalSearchParams<{ paymentId: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const toast = useToast();
  const qc = useQueryClient();
  const q = useApi<any>(`/payments/${paymentId}`, { refetchInterval: 3000 });
  const p = q.data;
  const [left, setLeft] = useState(0);
  useEffect(() => {
    if (!p?.expires_at || p.status !== "pendente") return;
    const tick = () => setLeft(Math.max(0, Math.round((new Date(p.expires_at).getTime() - Date.now()) / 1000)));
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [p?.expires_at, p?.status]);
  useEffect(() => {
    if (p?.status === "aprovado") qc.invalidateQueries({ queryKey: ["/bookings"] });
  }, [p?.status, qc]);

  const copy = async (text: string) => {
    await Clipboard.setStringAsync(text);
    toast.show("Código copiado!", "success");
  };

  if (q.isLoading) return <View style={{ flex: 1, backgroundColor: colors.surface }}><Header title="Comprovante" /><ListSkeleton rows={2} /></View>;
  if (q.isError) return <View style={{ flex: 1, backgroundColor: colors.surface }}><Header title="Comprovante" /><ErrorState message={(q.error as Error).message} onRetry={q.refetch} /></View>;
  const approved = p.status === "aprovado";
  const mm = String(Math.floor(left / 60)).padStart(2, "0");
  const ss = String(left % 60).padStart(2, "0");

  return (
    <View style={{ flex: 1, backgroundColor: colors.surface }}>
      <Header title={approved ? "Pagamento aprovado" : p.status === "pendente" ? "Aguardando pagamento" : "Pagamento recusado"} />
      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.lg, paddingBottom: insets.bottom + spacing.xl }}>
        {approved ? (
          <Animated.View entering={ZoomIn.springify()} testID="payment-approved" style={{ alignItems: "center", gap: spacing.sm }}>
            <View style={{ width: 88, height: 88, borderRadius: 44, backgroundColor: colors.success, alignItems: "center", justifyContent: "center" }}>
              <Icon name="checkmark" size={52} color={colors.onSuccess} />
            </View>
            <Txt variant="title">Serviço confirmado!</Txt>
            <Txt color="muted" style={{ textAlign: "center" }}>{p.provider_name} foi avisado(a). O chat e o mapa de chegada estão liberados.</Txt>
          </Animated.View>
        ) : p.status === "pendente" ? (
          <Card testID="payment-pending" style={{ alignItems: "center", gap: spacing.md }}>
            {p.method === "pix" ? (
              <>
                <Txt variant="h2">Pague com Pix</Txt>
                <FakeQR code={p.pix_code} />
                <Txt testID="pix-expiration" variant="label" color="warning">Expira em {mm}:{ss}</Txt>
                <Txt variant="caption" numberOfLines={2} style={{ textAlign: "center" }}>{p.pix_code}</Txt>
                <Button testID="pix-copy-button" icon="copy-outline" title="Copiar código Pix" onPress={() => copy(p.pix_code)} />
              </>
            ) : (
              <>
                <Txt variant="h2">Boleto gerado</Txt>
                <View testID="boleto-barcode" style={{ flexDirection: "row", height: 64, alignItems: "stretch" }}>
                  {p.boleto_code.split("").map((c: string, i: number) => (
                    <View key={i} style={{ width: (+c % 3) + 1, marginRight: 1.5, backgroundColor: colors.onSurface }} />
                  ))}
                </View>
                <Txt variant="caption" style={{ textAlign: "center" }}>{p.boleto_code}</Txt>
                <Button testID="boleto-copy-button" icon="copy-outline" title="Copiar código de barras" onPress={() => copy(p.boleto_code)} />
              </>
            )}
            <Row><Icon name="sync" size={16} color={colors.muted} /><Txt variant="caption">Acompanhando o status… confirmação automática em instantes (simulação).</Txt></Row>
          </Card>
        ) : (
          <Card testID="payment-declined-receipt" style={{ gap: spacing.sm }}>
            <Txt color="error">{p.reason}</Txt>
            <Button title="Tentar outra forma" onPress={() => router.replace({ pathname: "/checkout/[bookingId]", params: { bookingId: p.booking_id } })} />
          </Card>
        )}
        <Card testID="receipt-card" style={{ gap: spacing.sm }}>
          <Txt variant="h2">Comprovante</Txt>
          {[
            ["Transação", p.transaction_id],
            ["Data", dateTimeBR(p.created_at)],
            ["Prestador", p.provider_name],
            ["Cobrança", PRICING_LABEL[p.pricing_type]],
            ["Forma", METHOD_LABEL[p.method] + (p.card_last4 ? ` · ${p.card_brand} final ${p.card_last4}` : "") + (p.installments > 1 ? ` · ${p.installments}x` : "")],
            ["Serviço", brl(p.value)],
            ["Taxa de urgência", brl(p.urgency_fee)],
            ["Taxa Zelo", brl(p.zelo_fee)],
          ].map(([k, v]) => (
            <Row key={k} style={{ justifyContent: "space-between" }}>
              <Txt variant="caption">{k}</Txt>
              <Txt testID={`receipt-${k}`} variant="label" style={{ flexShrink: 1, textAlign: "right" }}>{v}</Txt>
            </Row>
          ))}
          <Divider />
          <Row style={{ justifyContent: "space-between" }}><Txt variant="h2">Total</Txt><Txt variant="h2">{brl(p.amount)}</Txt></Row>
        </Card>
        <SimBanner />
        {approved ? (
          <View style={{ gap: spacing.sm }}>
            <Button testID="receipt-tracking-button" icon="navigate" title="Acompanhar chegada" onPress={() => router.replace({ pathname: "/tracking/[bookingId]", params: { bookingId: p.booking_id } })} />
            <Button testID="receipt-chat-button" variant="secondary" icon="chatbubbles-outline" title="Abrir chat" onPress={() => router.replace({ pathname: "/chat/[bookingId]", params: { bookingId: p.booking_id } })} />
          </View>
        ) : null}
        <Button testID="receipt-booking-button" variant="ghost" title="Ver pedido" onPress={() => router.replace({ pathname: "/booking/[id]", params: { id: p.booking_id } })} />
      </ScrollView>
    </View>
  );
}
