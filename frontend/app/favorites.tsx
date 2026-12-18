import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { FlatList, RefreshControl, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ProviderCard } from "@/src/components/ProviderCard";
import { EmptyState, ErrorState, Header, ListSkeleton } from "@/src/components/ui";
import { api } from "@/src/services/api";
import { useApi } from "@/src/services/hooks";
import { spacing, useTheme } from "@/src/theme";

export default function Favorites() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const qc = useQueryClient();
  const path = "/providers?favorites_only=true&sort=rating";
  // Favoritos incluem babás urgentes e não urgentes: duas consultas, pois a aba Babás separa os modos.
  const normal = useApi<any>(path);
  const urgent = useApi<any>(path + "&mode=urgente&category=baba");
  const items = [...(normal.data?.items ?? []), ...(urgent.data?.items ?? [])].filter((p, i, a) => a.findIndex((x) => x.id === p.id) === i);
  const toggle = async (id: string) => {
    await api(`/favorites/${id}`, { method: "POST" });
    qc.invalidateQueries();
  };
  return (
    <View style={{ flex: 1, backgroundColor: colors.surface }}>
      <Header title="Favoritos" />
      {normal.isLoading ? (
        <ListSkeleton />
      ) : normal.isError ? (
        <ErrorState message={(normal.error as Error).message} onRetry={normal.refetch} />
      ) : (
        <FlatList
          testID="favorites-list"
          data={items}
          keyExtractor={(p) => p.id}
          contentContainerStyle={{ padding: spacing.lg, gap: spacing.md, paddingBottom: insets.bottom + spacing.xl }}
          refreshControl={<RefreshControl refreshing={normal.isRefetching} onRefresh={() => { normal.refetch(); urgent.refetch(); }} />}
          ListEmptyComponent={<EmptyState icon="heart-outline" title="Nenhum favorito" text="Toque no coração de um profissional para salvar aqui." />}
          renderItem={({ item, index }) => <ProviderCard p={item} index={index} showFav onFavorite={() => toggle(item.id)} onPress={() => router.push({ pathname: "/provider/[id]", params: { id: item.id } })} />}
        />
      )}
    </View>
  );
}
