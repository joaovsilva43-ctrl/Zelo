import { useRouter } from "expo-router";
import { useState } from "react";
import { FlatList, RefreshControl, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Avatar } from "@/src/components/Avatar";
import { Badge, Button, Card, EmptyState, ErrorState, Header, ListSkeleton, Row, Segmented, Txt } from "@/src/components/ui";
import { useAuth } from "@/src/services/auth";
import { brl, CATEGORY_LABEL, dateBR, SHIFT_LABEL, STATUS } from "@/src/services/format";
import { useApi } from "@/src/services/hooks";
import { usesNativeTabs } from "@/src/navigation";
import { spacing, useTheme } from "@/src/theme";

const HISTORY = ["concluido", "cancelado", "recusado", "expirado"];

export default function Orders() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const { user } = useAuth();
  const [tab, setTab] = useState("ativos");
  const q = useApi<any[]>("/bookings", { refetchInterval: 10000 });
  const isClient = user?.role === "contratante";
  const items = (q.data ?? []).filter((b) => (tab === "ativos" ? !HISTORY.includes(b.status) : HISTORY.includes(b.status)));
  const bottomChrome = usesNativeTabs ? insets.bottom : 0;

  return (
    <View style={{ flex: 1, backgroundColor: colors.surface }}>
      <Header title="Pedidos" back={false} right={<Button testID="orders-payments-button" small variant="ghost" icon="card-outline" title="Pagamentos" onPress={() => router.push("/payments")} />} />
      <View style={{ padding: spacing.lg, paddingBottom: spacing.sm }}>
        <Segmented testID="orders-segment" value={tab} onChange={setTab} options={[{ id: "ativos", label: "Ativos" }, { id: "historico", label: "Histórico" }]} />
      </View>
      {q.isLoading ? (
        <ListSkeleton />
      ) : q.isError ? (
        <ErrorState message={(q.error as Error).message} onRetry={q.refetch} />
      ) : (
        <FlatList
          testID="orders-list"
          data={items}
          keyExtractor={(b) => b.id}
          contentContainerStyle={{ padding: spacing.lg, gap: spacing.md, paddingBottom: bottomChrome + spacing.xl }}
          refreshControl={<RefreshControl refreshing={q.isRefetching} onRefresh={() => { q.refetch(); }} />}
          ListEmptyComponent={<EmptyState icon="receipt-outline" title={tab === "ativos" ? "Nenhum pedido ativo" : "Sem histórico ainda"} text={isClient ? "Encontre um profissional no Início." : "Seus pedidos aparecem aqui."} />}
          renderItem={({ item: b }) => {
            const st = STATUS[b.status] ?? { label: b.status, tone: "muted" };
            return (
              <Card testID={`order-card-${b.id}`} onPress={() => router.push({ pathname: "/booking/[id]", params: { id: b.id } })}>
                <Row gap={spacing.md}>
                  <Avatar name={isClient ? b.provider_name : b.client_name} path={isClient ? b.provider_photo : b.client_photo} size={48} />
                  <View style={{ flex: 1, gap: 2 }}>
                    <Txt variant="bodyMedium" numberOfLines={1}>
                      {isClient ? b.provider_name : b.client_name}
                    </Txt>
                    <Txt variant="caption">
                      {CATEGORY_LABEL[b.category]} · {dateBR(b.date)} · {SHIFT_LABEL[b.shift]}
                      {b.urgent ? " · Urgente" : ""}
                    </Txt>
                  </View>
                  <Txt variant="bodyMedium">{brl(b.total)}</Txt>
                </Row>
                <Row style={{ justifyContent: "space-between", marginTop: spacing.md }}>
                  <Badge testID={`order-status-${b.id}`} label={st.label} tone={st.tone} />
                  {isClient && b.can_review ? (
                    <Button testID={`order-review-button-${b.id}`} small icon="star" title="Avaliar" onPress={() => router.push({ pathname: "/review/[bookingId]", params: { bookingId: b.id } })} />
                  ) : isClient && b.status === "aguardando_pagamento" ? (
                    <Button testID={`order-pay-button-${b.id}`} small title="Pagar" onPress={() => router.push({ pathname: "/checkout/[bookingId]", params: { bookingId: b.id } })} />
                  ) : b.review ? (
                    <Badge label={`Avaliado · ${b.review.rating}★`} tone="success" />
                  ) : null}
                </Row>
              </Card>
            );
          }}
        />
      )}
    </View>
  );
}
