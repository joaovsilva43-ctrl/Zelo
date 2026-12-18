import { useRouter } from "expo-router";
import { FlatList, RefreshControl, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Badge, Card, EmptyState, ErrorState, Header, ListSkeleton, Row, SimBanner, Txt } from "@/src/components/ui";
import { brl, dateTimeBR, METHOD_LABEL } from "@/src/services/format";
import { useApi } from "@/src/services/hooks";
import { spacing, useTheme } from "@/src/theme";

export default function Payments() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const q = useApi<any[]>("/payments");
  return (
    <View style={{ flex: 1, backgroundColor: colors.surface }}>
      <Header title="Pagamentos" />
      {q.isLoading ? (
        <ListSkeleton />
      ) : q.isError ? (
        <ErrorState message={(q.error as Error).message} onRetry={q.refetch} />
      ) : (
        <FlatList
          testID="payments-list"
          data={q.data}
          keyExtractor={(p) => p.id}
          ListHeaderComponent={<SimBanner />}
          contentContainerStyle={{ padding: spacing.lg, gap: spacing.md, paddingBottom: insets.bottom + spacing.xl }}
          refreshControl={<RefreshControl refreshing={q.isRefetching} onRefresh={() => { q.refetch(); }} />}
          ListEmptyComponent={<EmptyState icon="card-outline" title="Nenhum pagamento" />}
          renderItem={({ item: p }) => (
            <Card testID={`payment-${p.id}`} onPress={() => router.push({ pathname: "/receipt/[paymentId]", params: { paymentId: p.id } })} style={{ gap: 4 }}>
              <Row style={{ justifyContent: "space-between" }}>
                <Txt variant="bodyMedium">{p.provider_name}</Txt>
                <Txt variant="bodyMedium">{brl(p.amount)}</Txt>
              </Row>
              <Row style={{ justifyContent: "space-between" }}>
                <Txt variant="caption">{METHOD_LABEL[p.method]} · {dateTimeBR(p.created_at)}</Txt>
                <Badge label={p.status[0].toUpperCase() + p.status.slice(1)} tone={p.status === "aprovado" ? "success" : p.status === "pendente" ? "warning" : "error"} />
              </Row>
            </Card>
          )}
        />
      )}
    </View>
  );
}
