import { useRouter } from "expo-router";
import { useEffect } from "react";
import { FlatList, RefreshControl, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useToast } from "@/src/components/toast";
import { Card, EmptyState, ErrorState, Header, Icon, IconName, ListSkeleton, Row, Txt } from "@/src/components/ui";
import { api } from "@/src/services/api";
import { dateTimeBR } from "@/src/services/format";
import { useApi } from "@/src/services/hooks";
import { spacing, useTheme } from "@/src/theme";

const ICON: Record<string, IconName> = { urgente: "flash", aceite: "checkmark-circle", a_caminho: "navigate", chegada: "location", concluido: "checkmark-done", mensagem: "chatbubble", avaliacao: "star", pagamento: "card", pedido: "calendar", sos: "warning", cadastro: "shield-checkmark" };

// Central de avisos dentro do app (pedido urgente, aceite, a caminho, chegada, concluído, mensagem, lembrete de avaliar).
export default function Notifications() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const { refreshUnread } = useToast();
  const q = useApi<any>("/notifications");
  useEffect(() => {
    if (q.data?.unread) api("/notifications/read-all", { method: "POST" }).then(refreshUnread).catch(() => {});
  }, [q.data?.unread, refreshUnread]);
  return (
    <View style={{ flex: 1, backgroundColor: colors.surface }}>
      <Header title="Avisos" />
      {q.isLoading ? (
        <ListSkeleton />
      ) : q.isError ? (
        <ErrorState message={(q.error as Error).message} onRetry={q.refetch} />
      ) : (
        <FlatList
          testID="notifications-list"
          data={q.data.items}
          keyExtractor={(n) => n.id}
          contentContainerStyle={{ padding: spacing.lg, gap: spacing.md, paddingBottom: insets.bottom + spacing.xl }}
          refreshControl={<RefreshControl refreshing={q.isRefetching} onRefresh={() => { q.refetch(); }} />}
          ListEmptyComponent={<EmptyState icon="notifications-outline" title="Sem avisos por enquanto" />}
          renderItem={({ item: n }) => (
            <Card testID={`notification-${n.id}`} onPress={n.data?.booking_id ? () => router.push(n.type === "concluido" ? { pathname: "/review/[bookingId]", params: { bookingId: n.data.booking_id } } : { pathname: "/booking/[id]", params: { id: n.data.booking_id } }) : undefined} style={{ backgroundColor: n.read ? colors.card : colors.brandTertiary }}>
              <Row gap={spacing.md} style={{ alignItems: "flex-start" }}>
                <Icon name={ICON[n.type] ?? "notifications"} size={22} color={n.type === "sos" ? colors.error : colors.brandPrimary} />
                <View style={{ flex: 1, gap: 2 }}>
                  <Txt variant="bodyMedium">{n.title}</Txt>
                  <Txt variant="caption">{n.body}</Txt>
                  <Txt variant="caption" style={{ fontSize: 11 }}>{dateTimeBR(n.created_at)}</Txt>
                </View>
              </Row>
            </Card>
          )}
        />
      )}
    </View>
  );
}
