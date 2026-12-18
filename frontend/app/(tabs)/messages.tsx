import { useRouter } from "expo-router";
import { FlatList, RefreshControl, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Avatar } from "@/src/components/Avatar";
import { Button, Card, EmptyState, ErrorState, Header, ListSkeleton, Row, Txt } from "@/src/components/ui";
import { useAuth } from "@/src/services/auth";
import { dateBR, timeBR } from "@/src/services/format";
import { useApi } from "@/src/services/hooks";
import { usesNativeTabs } from "@/src/navigation";
import { spacing, useTheme } from "@/src/theme";

export default function Messages() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const { user } = useAuth();
  const q = useApi<any[]>("/conversations", { refetchInterval: 8000 });
  const isClient = user?.role === "contratante";
  const bottomChrome = usesNativeTabs ? insets.bottom : 0;
  return (
    <View style={{ flex: 1, backgroundColor: colors.surface }}>
      <Header title="Mensagens" back={false} right={<Button testID="messages-notifications-button" small variant="ghost" icon="notifications-outline" title="Avisos" onPress={() => router.push("/notifications")} />} />
      {q.isLoading ? (
        <ListSkeleton />
      ) : q.isError ? (
        <ErrorState message={(q.error as Error).message} onRetry={q.refetch} />
      ) : (
        <FlatList
          testID="conversations-list"
          data={q.data}
          keyExtractor={(b) => b.id}
          contentContainerStyle={{ padding: spacing.lg, gap: spacing.md, paddingBottom: bottomChrome + spacing.xl }}
          refreshControl={<RefreshControl refreshing={q.isRefetching} onRefresh={() => { q.refetch(); }} />}
          ListEmptyComponent={<EmptyState icon="chatbubbles-outline" title="Nenhuma conversa" text="O chat é liberado depois da contratação paga pelo Zelo. Assim tudo fica registrado e seguro." />}
          renderItem={({ item: b }) => (
            <Card testID={`conversation-${b.id}`} onPress={() => router.push({ pathname: "/chat/[bookingId]", params: { bookingId: b.id } })}>
              <Row gap={spacing.md}>
                <Avatar name={isClient ? b.provider_name : b.client_name} path={isClient ? b.provider_photo : b.client_photo} size={48} />
                <View style={{ flex: 1, gap: 2 }}>
                  <Row style={{ justifyContent: "space-between" }}>
                    <Txt variant="bodyMedium" numberOfLines={1} style={{ flex: 1 }}>
                      {isClient ? b.provider_name : b.client_name}
                    </Txt>
                    <Txt variant="caption">{b.last_message ? timeBR(b.last_message.created_at) : ""}</Txt>
                  </Row>
                  <Txt variant="caption" numberOfLines={1}>
                    {b.last_message ? b.last_message.text : `Serviço em ${dateBR(b.date)} — diga olá!`}
                  </Txt>
                </View>
              </Row>
            </Card>
          )}
        />
      )}
    </View>
  );
}
