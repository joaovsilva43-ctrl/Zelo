import { useQueryClient } from "@tanstack/react-query";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { RefreshControl, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Avatar } from "@/src/components/Avatar";
import { SosSheet } from "@/src/components/SosSheet";
import { useToast } from "@/src/components/toast";
import { Badge, Button, Card, Divider, ErrorState, Header, Icon, ListSkeleton, Row, Txt } from "@/src/components/ui";
import { api, errMsg } from "@/src/services/api";
import { useAuth } from "@/src/services/auth";
import { brl, CATEGORY_LABEL, dateBR, PRICING_LABEL, SHIFT_LABEL, STATUS, WEEKDAYS } from "@/src/services/format";
import { useApi } from "@/src/services/hooks";
import { spacing, useTheme } from "@/src/theme";

const FLOW = ["aguardando_pagamento", "confirmado", "a_caminho", "chegou", "em_andamento", "concluido"];

export default function BookingDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const toast = useToast();
  const qc = useQueryClient();
  const { user } = useAuth();
  const q = useApi<any>(`/bookings/${id}`, { refetchInterval: 5000 });
  const [busy, setBusy] = useState<string | null>(null);
  const [sos, setSos] = useState(false);

  if (q.isLoading) return <View style={{ flex: 1, backgroundColor: colors.surface }}><Header title="Pedido" /><ListSkeleton rows={3} /></View>;
  if (q.isError) return <View style={{ flex: 1, backgroundColor: colors.surface }}><Header title="Pedido" /><ErrorState message={(q.error as Error).message} onRetry={q.refetch} /></View>;
  const b = q.data;
  const isClient = user?.id === b.client_id;
  const st = STATUS[b.status] ?? { label: b.status, tone: "muted" };
  const active = ["confirmado", "a_caminho", "chegou", "em_andamento"].includes(b.status);
  const step = FLOW.indexOf(b.status);
  const canEdit = b.review && Date.now() - new Date(b.review.created_at).getTime() < 48 * 3600 * 1000;

  const act = async (path: string, ok: string, after?: (r: any) => void) => {
    setBusy(path);
    try {
      const r = await api(`/bookings/${b.id}/${path}`, { method: "POST" });
      toast.show(ok, "success");
      qc.invalidateQueries();
      after?.(r);
    } catch (e) {
      toast.show(errMsg(e), "error");
    } finally {
      setBusy(null);
    }
  };
  const respond = async (accept: boolean) => {
    try {
      await api(`/bookings/${b.id}/respond`, { body: { accept } });
      qc.invalidateQueries();
    } catch (e) {
      toast.show(errMsg(e), "error");
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.surface }}>
      <Header title="Pedido" subtitle={`#${b.id.slice(0, 8).toUpperCase()}`} />
      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.lg, paddingBottom: insets.bottom + spacing.xl }} refreshControl={<RefreshControl refreshing={q.isRefetching} onRefresh={() => { q.refetch(); }} />}>
        <Card style={{ gap: spacing.md }}>
          <Row gap={spacing.md}>
            <Avatar name={isClient ? b.provider_name : b.client_name} path={isClient ? b.provider_photo : b.client_photo} size={56} />
            <View style={{ flex: 1, gap: 4 }}>
              <Txt variant="h2">{isClient ? b.provider_name : b.client_name}</Txt>
              <Badge testID="booking-status" label={st.label} tone={st.tone} />
            </View>
            {isClient ? <Button testID="booking-view-provider" small variant="ghost" title="Perfil" onPress={() => router.push({ pathname: "/provider/[id]", params: { id: b.provider_id } })} /> : null}
          </Row>
          {step >= 0 ? (
            <Row gap={4} testID="booking-timeline">
              {FLOW.map((s, i) => (
                <View key={s} style={{ flex: 1, height: 6, borderRadius: 3, backgroundColor: i <= step ? colors.brandPrimary : colors.surfaceTertiary }} />
              ))}
            </Row>
          ) : null}
          <Divider />
          <Txt>{CATEGORY_LABEL[b.category]} · {PRICING_LABEL[b.pricing_type]}{b.pricing_type === "hora" ? ` × ${b.hours}h` : ""}{b.urgent ? " · Urgente" : ""}</Txt>
          <Txt>{dateBR(b.date)} · {SHIFT_LABEL[b.shift]}</Txt>
          <Txt>{b.address}</Txt>
          {b.notes ? <Txt variant="caption">Recados: {b.notes}</Txt> : null}
          {b.recurring_days?.length ? <Txt variant="caption">Recorrente: {b.recurring_days.map((d: number) => WEEKDAYS[d]).join(", ")}</Txt> : null}
          <Row style={{ justifyContent: "space-between" }}><Txt variant="bodyMedium">Total</Txt><Txt variant="bodyMedium">{brl(b.total)}</Txt></Row>
        </Card>

        {b.labor_warning ? (
          <Card testID="labor-warning-banner" style={{ backgroundColor: colors.warningSoft, borderColor: colors.warning }}>
            <Row style={{ alignItems: "flex-start" }}>
              <Icon name="alert-circle" size={20} color={colors.warning} />
              <Txt variant="caption" style={{ flex: 1 }}>Possível vínculo trabalhista: este prestador atende mais de 2 dias por semana nesta casa. O Zelo intermedia, não emprega.</Txt>
            </Row>
          </Card>
        ) : null}

        <View style={{ gap: spacing.sm }}>
          {isClient && b.status === "aguardando_aceite" ? <Button testID="booking-urgent-wait" variant="warning" title="Acompanhar chamado" onPress={() => router.push({ pathname: "/urgent/[bookingId]", params: { bookingId: b.id } })} /> : null}
          {!isClient && b.status === "aguardando_aceite" ? (
            <Row>
              <Button testID="booking-decline" variant="outline" title="Recusar" style={{ flex: 1 }} onPress={() => respond(false)} />
              <Button testID="booking-accept" title="Aceitar" style={{ flex: 1 }} onPress={() => respond(true)} />
            </Row>
          ) : null}
          {isClient && b.status === "aguardando_pagamento" ? <Button testID="booking-pay-button" icon="card" title="Pagar agora" onPress={() => router.push({ pathname: "/checkout/[bookingId]", params: { bookingId: b.id } })} /> : null}
          {b.payment_id && (b.status === "pagamento_pendente" || b.paid) ? <Button testID="booking-receipt-button" variant="secondary" icon="receipt-outline" title={b.paid ? "Ver comprovante" : "Ver pagamento pendente"} onPress={() => router.push({ pathname: "/receipt/[paymentId]", params: { paymentId: b.payment_id } })} /> : null}
          {isClient && active && b.status !== "em_andamento" ? <Button testID="booking-tracking-button" icon="navigate" title="Acompanhar chegada no mapa" onPress={() => router.push({ pathname: "/tracking/[bookingId]", params: { bookingId: b.id } })} /> : null}
          {b.chat_enabled ? <Button testID="booking-chat-button" variant="secondary" icon="chatbubbles-outline" title="Chat" onPress={() => router.push({ pathname: "/chat/[bookingId]", params: { bookingId: b.id } })} /> : null}
          {active ? (
            <Button
              testID="booking-complete-button"
              variant="outline"
              icon="checkmark-done"
              title="Concluir serviço"
              loading={busy === "complete"}
              onPress={() => act("complete", "Serviço concluído!", () => isClient && router.replace({ pathname: "/review/[bookingId]", params: { bookingId: b.id } }))}
            />
          ) : null}
          {active ? <Button testID="booking-sos-button" variant="danger" icon="warning" title="SOS" onPress={() => setSos(true)} /> : null}
          {isClient && b.can_review ? <Button testID="booking-review-button" icon="star" title="Avaliar serviço" onPress={() => router.push({ pathname: "/review/[bookingId]", params: { bookingId: b.id } })} /> : null}
          {isClient && canEdit ? <Button testID="booking-edit-review-button" variant="secondary" icon="create-outline" title="Editar avaliação (até 48h)" onPress={() => router.push({ pathname: "/review/[bookingId]", params: { bookingId: b.id } })} /> : null}
          {isClient && ["concluido", "confirmado", "em_andamento"].includes(b.status) ? (
            <Button testID="booking-repeat-button" variant="secondary" icon="repeat" title="Repetir na próxima semana" loading={busy === "repeat"} onPress={() => act("repeat", "Pedido recorrente criado!", (r) => router.push({ pathname: "/checkout/[bookingId]", params: { bookingId: r.id } }))} />
          ) : null}
          {["aguardando_aceite", "aguardando_pagamento"].includes(b.status) ? <Button testID="booking-cancel-button" variant="ghost" title="Cancelar pedido" loading={busy === "cancel"} onPress={() => act("cancel", "Pedido cancelado.")} /> : null}
        </View>
      </ScrollView>
      <SosSheet visible={sos} onClose={() => setSos(false)} bookingId={b.id} />
    </View>
  );
}
