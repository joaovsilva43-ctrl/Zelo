import { useQueryClient } from "@tanstack/react-query";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useMemo, useState } from "react";
import { FlatList, Linking, Platform, Pressable, RefreshControl, View } from "react-native";
import * as Location from "expo-location";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ProviderCard } from "@/src/components/ProviderCard";
import { useToast } from "@/src/components/toast";
import { Badge, Button, Chip, ChipRow, ChipWrap, EmptyState, ErrorState, Field, Header, Icon, ListSkeleton, Row, Segmented, Sheet, Txt } from "@/src/components/ui";
import { api, errMsg } from "@/src/services/api";
import { brl, CATEGORY_PLURAL, PRICING_LABEL, SHIFT_LABEL } from "@/src/services/format";
import { useApi } from "@/src/services/hooks";
import { spacing, useTheme } from "@/src/theme";

type Filters = { min_rating: number; min_reviews: number; max_price: number | null; charge_type: string | null; shift: string | null; available_now: boolean };
const EMPTY: Filters = { min_rating: 0, min_reviews: 0, max_price: null, charge_type: null, shift: null, available_now: false };
const SORTS = [
  { id: "rating", label: "Melhor nota" },
  { id: "reviews", label: "Mais avaliações" },
  { id: "price_asc", label: "Menor preço" },
  { id: "price_desc", label: "Maior preço" },
  { id: "distance", label: "Mais perto" },
];

export default function Category() {
  const router = useRouter();
  const toast = useToast();
  const qc = useQueryClient();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const params = useLocalSearchParams<{ slug: string; mode?: string; q?: string }>();
  const slug = params.slug;
  const isBaba = slug === "baba";
  // Babás: padrão = SOMENTE não urgentes. Urgentes aparecem apenas no modo "Urgente".
  const [mode, setMode] = useState(params.mode === "urgente" && isBaba ? "urgente" : "normal");
  const [q, setQ] = useState(params.q ?? "");
  const [sort, setSort] = useState("rating");
  const [filters, setFilters] = useState<Filters>(EMPTY);
  const [draft, setDraft] = useState<Filters>(EMPTY);
  const [showFilters, setShowFilters] = useState(false);
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [locSheet, setLocSheet] = useState<"explain" | "blocked" | null>(null);

  const path = useMemo(() => {
    const p = new URLSearchParams();
    if (slug !== "todos") p.set("category", slug);
    p.set("mode", mode);
    p.set("sort", sort);
    if (q.trim()) p.set("q", q.trim());
    if (filters.min_rating) p.set("min_rating", String(filters.min_rating));
    if (filters.min_reviews) p.set("min_reviews", String(filters.min_reviews));
    if (filters.max_price) p.set("max_price", String(filters.max_price));
    if (filters.charge_type) p.set("charge_type", filters.charge_type);
    if (filters.shift) p.set("shift", filters.shift);
    if (filters.available_now) p.set("available_now", "true");
    if (coords) {
      p.set("lat", String(coords.lat));
      p.set("lng", String(coords.lng));
    }
    return `/providers?${p.toString()}`;
  }, [slug, mode, sort, q, filters, coords]);
  const list = useApi<{ items: any[]; total: number }>(path);
  const activeCount = Object.entries(filters).filter(([k, v]) => v && v !== EMPTY[k as keyof Filters]).length;

  const askLocation = async () => {
    setLocSheet(null);
    try {
      let perm = await Location.getForegroundPermissionsAsync();
      if (!perm.granted && perm.canAskAgain) perm = await Location.requestForegroundPermissionsAsync();
      if (!perm.granted) {
        if (!perm.canAskAgain && Platform.OS !== "web") setLocSheet("blocked");
        else toast.show("Sem localização: usamos o bairro do seu cadastro.");
        setSort("distance");
        return;
      }
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
      setSort("distance");
    } catch {
      toast.show("Não foi possível obter sua localização. Usando o bairro do cadastro.");
      setSort("distance");
    }
  };

  const toggleFav = async (id: string) => {
    try {
      await api(`/favorites/${id}`, { method: "POST" });
      qc.invalidateQueries({ queryKey: [path] });
    } catch (e) {
      toast.show(errMsg(e), "error");
    }
  };

  const title = slug === "todos" ? "Buscar profissionais" : CATEGORY_PLURAL[slug] ?? "Profissionais";
  return (
    <View style={{ flex: 1, backgroundColor: colors.surface }}>
      <Header title={title} subtitle={list.data ? `${list.data.total} encontrados` : undefined} />
      <View style={{ backgroundColor: colors.surface, paddingTop: spacing.md, gap: spacing.sm }}>
        {isBaba ? (
          <View style={{ paddingHorizontal: spacing.lg }}>
            <Segmented
              testID="baba-mode"
              value={mode}
              onChange={setMode}
              options={[
                { id: "normal", label: "Agendar", icon: "calendar-outline" },
                { id: "urgente", label: "Urgente", icon: "flash-outline" },
              ]}
            />
          </View>
        ) : null}
        <View style={{ paddingHorizontal: spacing.lg }}>
          <Field
            testID="search-name-input"
            placeholder="Buscar por nome"
            value={q}
            onChangeText={setQ}
            right={
              <Pressable testID="open-filters-button" onPress={() => { setDraft(filters); setShowFilters(true); }} style={{ padding: spacing.md, flexDirection: "row", gap: 4, alignItems: "center" }}>
                <Icon name="options-outline" size={22} color={colors.brandPrimary} />
                {activeCount ? <Badge label={String(activeCount)} /> : null}
              </Pressable>
            }
          />
        </View>
        <ChipRow testID="sort-chips">
          {SORTS.map((s) => (
            <Chip key={s.id} testID={`sort-${s.id}`} label={s.label} icon={s.id === "distance" ? "navigate-outline" : undefined} selected={sort === s.id} onPress={() => (s.id === "distance" && !coords ? setLocSheet("explain") : setSort(s.id))} />
          ))}
        </ChipRow>
        {isBaba && mode === "urgente" ? (
          <Row style={{ paddingHorizontal: spacing.lg, paddingBottom: spacing.sm }}>
            <Icon name="flash" size={16} color={colors.warning} />
            <Txt variant="caption" style={{ flex: 1 }}>
              Somente babás que atendem urgência. A babá tem 60s para aceitar.
            </Txt>
          </Row>
        ) : null}
      </View>
      {list.isLoading ? (
        <ListSkeleton />
      ) : list.isError ? (
        <ErrorState message={(list.error as Error).message} onRetry={list.refetch} />
      ) : (
        <FlatList
          testID="providers-list"
          data={list.data?.items}
          keyExtractor={(p) => p.id}
          contentContainerStyle={{ padding: spacing.lg, gap: spacing.md, paddingBottom: insets.bottom + spacing.xl }}
          refreshControl={<RefreshControl refreshing={list.isRefetching} onRefresh={() => { list.refetch(); }} />}
          ListEmptyComponent={
            <EmptyState icon="search-outline" title="Ninguém encontrado" text="Tente tirar alguns filtros." action={activeCount ? <Button testID="clear-filters-button" small variant="secondary" title="Limpar filtros" onPress={() => setFilters(EMPTY)} /> : undefined} />
          }
          renderItem={({ item, index }) => (
            <View style={{ gap: spacing.sm }}>
              <ProviderCard p={item} index={index} showFav onFavorite={() => toggleFav(item.id)} onPress={() => router.push({ pathname: "/provider/[id]", params: { id: item.id } })} />
              {mode === "urgente" ? (
                <Row style={{ paddingHorizontal: spacing.sm }}>
                  <Txt variant="caption" style={{ flex: 1 }}>
                    Responde em ~{item.avg_response_min} min · Taxa de urgência {brl(item.urgency_fee)}
                  </Txt>
                  <Button testID={`call-now-${item.id}`} small variant="warning" icon="flash" title="Chamar agora" onPress={() => router.push({ pathname: "/book/[providerId]", params: { providerId: item.id, urgent: "1" } })} />
                </Row>
              ) : null}
            </View>
          )}
        />
      )}

      <Sheet testID="filters-sheet" visible={showFilters} onClose={() => setShowFilters(false)} title="Filtros">
        <View style={{ gap: spacing.md }}>
          <Txt variant="label">Nota mínima</Txt>
          <ChipWrap>
            {[0, 3, 4, 4.5].map((v) => (
              <Chip key={v} testID={`filter-rating-${v}`} label={v ? `${String(v).replace(".", ",")}+` : "Qualquer"} selected={draft.min_rating === v} onPress={() => setDraft({ ...draft, min_rating: v })} />
            ))}
          </ChipWrap>
          <Txt variant="label">Número mínimo de avaliações</Txt>
          <ChipWrap>
            {[0, 5, 10, 20, 30].map((v) => (
              <Chip key={v} testID={`filter-reviews-${v}`} label={v ? `${v}+` : "Qualquer"} selected={draft.min_reviews === v} onPress={() => setDraft({ ...draft, min_reviews: v })} />
            ))}
          </ChipWrap>
          <Txt variant="label">Preço até</Txt>
          <ChipWrap>
            {[null, 50, 150, 250, 1000].map((v) => (
              <Chip key={String(v)} testID={`filter-price-${v}`} label={v ? brl(v) : "Qualquer"} selected={draft.max_price === v} onPress={() => setDraft({ ...draft, max_price: v })} />
            ))}
          </ChipWrap>
          <Txt variant="label">Tipo de cobrança</Txt>
          <ChipWrap>
            {[null, "empreitada", "hora", "turno"].map((v) => (
              <Chip key={String(v)} testID={`filter-charge-${v}`} label={v ? PRICING_LABEL[v] : "Todos"} selected={draft.charge_type === v} onPress={() => setDraft({ ...draft, charge_type: v })} />
            ))}
          </ChipWrap>
          <Txt variant="label">Disponibilidade</Txt>
          <ChipWrap>
            {[null, "manha", "tarde", "noite"].map((v) => (
              <Chip key={String(v)} testID={`filter-shift-${v}`} label={v ? SHIFT_LABEL[v] : "Qualquer turno"} selected={draft.shift === v} onPress={() => setDraft({ ...draft, shift: v })} />
            ))}
            <Chip testID="filter-available-now" label="Disponível agora" selected={draft.available_now} onPress={() => setDraft({ ...draft, available_now: !draft.available_now })} />
          </ChipWrap>
        </View>
        <Row>
          <Button testID="filters-clear" variant="outline" title="Limpar" style={{ flex: 1 }} onPress={() => setDraft(EMPTY)} />
          <Button testID="filters-apply" title="Aplicar" style={{ flex: 1 }} onPress={() => { setFilters(draft); setShowFilters(false); }} />
        </Row>
      </Sheet>

      <Sheet testID="location-sheet" visible={!!locSheet} onClose={() => setLocSheet(null)} title={locSheet === "blocked" ? "Localização desativada" : "Ver quem está perto"}>
        <Txt>{locSheet === "blocked" ? "Libere a localização nas configurações para ordenar por distância." : "Usamos sua localização só para calcular a distância até cada profissional."}</Txt>
        {locSheet === "blocked" ? (
          <Button testID="location-open-settings" icon="settings-outline" title="Abrir configurações" onPress={() => { setLocSheet(null); Linking.openSettings(); }} />
        ) : (
          <Button testID="location-allow-button" icon="navigate" title="Usar minha localização" onPress={askLocation} />
        )}
        <Button variant="ghost" title="Usar meu bairro" onPress={() => { setLocSheet(null); setSort("distance"); }} />
      </Sheet>
    </View>
  );
}
