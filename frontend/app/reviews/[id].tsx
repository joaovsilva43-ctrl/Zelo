import { useInfiniteQuery } from "@tanstack/react-query";
import { useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, FlatList, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Distribution, ReviewItem } from "@/src/components/ReviewItem";
import { useToast } from "@/src/components/toast";
import { Button, Chip, ChipRow, EmptyState, ErrorState, Field, Header, ListSkeleton, Row, Segmented, Sheet, Txt } from "@/src/components/ui";
import { api, errMsg } from "@/src/services/api";
import { useAuth } from "@/src/services/auth";
import { rating, reviewsLabel } from "@/src/services/format";
import { spacing, useTheme } from "@/src/theme";

// Lista completa de avaliações com paginação, filtro por nota e ordenação.
export default function Reviews() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const toast = useToast();
  const { user } = useAuth();
  const [stars, setStars] = useState<number | null>(null);
  const [sort, setSort] = useState("recent");
  const [replyTo, setReplyTo] = useState<any>(null);
  const [reply, setReply] = useState("");
  const isOwner = user?.id === id;

  const q = useInfiniteQuery({
    queryKey: ["reviews", id, stars, sort],
    initialPageParam: 1,
    queryFn: ({ pageParam }) => api<any>(`/providers/${id}/reviews?page=${pageParam}&limit=10&sort=${sort}${stars ? `&rating=${stars}` : ""}`),
    getNextPageParam: (last) => (last.has_more ? last.page + 1 : undefined),
  });
  const first = q.data?.pages[0];
  const items = q.data?.pages.flatMap((p) => p.items) ?? [];

  const sendReply = async () => {
    try {
      await api(`/reviews/${replyTo.id}/reply`, { body: { text: reply } });
      toast.show("Resposta publicada.", "success");
      setReplyTo(null);
      setReply("");
      q.refetch();
    } catch (e) {
      toast.show(errMsg(e), "error");
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.surface }}>
      <Header title="Avaliações" subtitle={first ? `${rating(first.average)} · ${reviewsLabel(first.all_total)}` : undefined} />
      <View style={{ backgroundColor: colors.surface }}>
        <ChipRow testID="review-star-filter">
          <Chip testID="review-filter-all" label={`Todas (${first?.all_total ?? "…"})`} selected={!stars} onPress={() => setStars(null)} />
          {[5, 4, 3, 2, 1].map((n) => (
            <Chip key={n} testID={`review-filter-${n}`} icon="star" label={`${n} (${first?.distribution[String(n)] ?? 0})`} selected={stars === n} onPress={() => setStars(n)} />
          ))}
        </ChipRow>
        <View style={{ paddingHorizontal: spacing.lg, paddingBottom: spacing.sm }}>
          <Segmented testID="review-sort" value={sort} onChange={setSort} options={[{ id: "recent", label: "Recentes" }, { id: "best", label: "Melhor nota" }, { id: "worst", label: "Pior nota" }]} />
        </View>
      </View>
      {q.isLoading ? (
        <ListSkeleton />
      ) : q.isError ? (
        <ErrorState message={(q.error as Error).message} onRetry={q.refetch} />
      ) : (
        <FlatList
          testID="reviews-list"
          data={items}
          keyExtractor={(r) => r.id}
          contentContainerStyle={{ padding: spacing.lg, gap: spacing.md, paddingBottom: insets.bottom + spacing.xl }}
          onEndReached={() => q.hasNextPage && !q.isFetchingNextPage && q.fetchNextPage()}
          onEndReachedThreshold={0.4}
          ListHeaderComponent={
            first?.all_total ? (
              <View style={{ gap: spacing.sm, marginBottom: spacing.sm }}>
                <Distribution dist={first.distribution} total={first.all_total} selected={stars} onSelect={setStars} />
                <Txt variant="caption" testID="reviews-showing-count">
                  Mostrando {items.length} de {first.total}
                  {stars ? ` com ${stars} estrela${stars > 1 ? "s" : ""}` : ""}
                </Txt>
              </View>
            ) : undefined
          }
          ListEmptyComponent={<EmptyState icon="star-outline" title="Nenhuma avaliação aqui" text={stars ? "Tente outra nota." : "Ainda não há avaliações."} />}
          ListFooterComponent={
            q.isFetchingNextPage ? (
              <ActivityIndicator color={colors.brandPrimary} />
            ) : q.hasNextPage ? (
              <Button testID="load-more-reviews" variant="ghost" title="Carregar mais" onPress={() => q.fetchNextPage()} />
            ) : items.length ? (
              <Txt variant="caption" style={{ textAlign: "center" }}>
                Fim das avaliações
              </Txt>
            ) : undefined
          }
          renderItem={({ item }) => (
            <ReviewItem
              r={item}
              action={isOwner && !item.reply ? <Button testID={`reply-button-${item.id}`} small variant="secondary" icon="chatbubble-outline" title="Responder" onPress={() => setReplyTo(item)} /> : undefined}
            />
          )}
        />
      )}
      <Sheet testID="reply-sheet" visible={!!replyTo} onClose={() => setReplyTo(null)} title="Responder avaliação">
        <Field testID="reply-input" multiline value={reply} onChangeText={setReply} placeholder="Agradeça ou explique com educação" />
        <Row>
          <Button variant="outline" title="Cancelar" style={{ flex: 1 }} onPress={() => setReplyTo(null)} />
          <Button testID="reply-send-button" title="Publicar" style={{ flex: 1 }} disabled={!reply.trim()} onPress={sendReply} />
        </Row>
      </Sheet>
    </View>
  );
}
