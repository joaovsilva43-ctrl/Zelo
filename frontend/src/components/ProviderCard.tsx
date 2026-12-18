import React from "react";
import { Pressable, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";

import { brl, CATEGORY_LABEL, PRICING_SUFFIX, rating, reviewsLabel } from "@/src/services/format";
import { spacing, useTheme } from "@/src/theme";
import { Avatar } from "./Avatar";
import { Badge, Card, Icon, Row, Txt } from "./ui";

export function ProviderCard({ p, index = 0, onPress, onFavorite, showFav }: { p: any; index?: number; onPress: () => void; onFavorite?: () => void; showFav?: boolean }) {
  const { colors } = useTheme();
  const main = p.pricing.find((x: any) => x.type === (p.category === "baba" ? "turno" : "empreitada")) ?? p.pricing[0];
  return (
    <Animated.View entering={FadeInDown.delay(Math.min(index, 8) * 50).springify()}>
      <Card testID={`provider-card-${p.id}`} onPress={onPress}>
        <Row gap={spacing.md} style={{ alignItems: "flex-start" }}>
          <Avatar name={p.name} path={p.photo_path} size={60} verified={p.verified} />
          <View style={{ flex: 1, gap: 4 }}>
            <Row style={{ justifyContent: "space-between" }}>
              <Txt variant="h2" numberOfLines={1} style={{ flex: 1 }}>
                {p.name}
              </Txt>
              {showFav ? (
                <Pressable testID={`favorite-btn-${p.id}`} hitSlop={10} onPress={onFavorite} accessibilityLabel="Favoritar">
                  <Icon name={p.is_favorite ? "heart" : "heart-outline"} size={22} color={p.is_favorite ? colors.error : colors.muted} />
                </Pressable>
              ) : null}
            </Row>
            <Txt variant="caption">
              {CATEGORY_LABEL[p.category]} · {p.experience_years} anos de experiência · {p.neighborhood}
            </Txt>
            <Row gap={4}>
              <Icon name="star" size={14} color={colors.warning} />
              <Txt variant="label" testID={`provider-rating-${p.id}`}>
                {p.review_count ? `${rating(p.rating_avg)} · ${reviewsLabel(p.review_count)}` : "Sem avaliações ainda"}
              </Txt>
            </Row>
            <Row style={{ flexWrap: "wrap", marginTop: 4 }}>
              {p.verified ? <Badge icon="shield-checkmark" label="Antecedentes conferidos" /> : null}
              {p.premium ? <Badge icon="sparkles" label="Destaque" tone="warning" /> : null}
              {p.available_now ? <Badge label="Disponível agora" tone="success" /> : <Badge label="Agendar" tone="muted" />}
              {p.disponivel_urgencia ? <Badge icon="flash" label="Urgência" tone="warning" /> : null}
            </Row>
          </View>
        </Row>
        <Row style={{ justifyContent: "space-between", marginTop: spacing.md }}>
          <Txt variant="caption">{p.distance_km != null ? `${String(p.distance_km).replace(".", ",")} km de você` : ""}</Txt>
          {main ? (
            <Txt variant="bodyMedium" color="brandPrimary">
              {brl(main.value)}
              <Txt variant="caption">{PRICING_SUFFIX[main.type]}</Txt>
            </Txt>
          ) : null}
        </Row>
      </Card>
    </Animated.View>
  );
}
