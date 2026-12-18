import React from "react";
import { Pressable, View } from "react-native";

import { Stars } from "./Stars";
import { Card, Row, Txt } from "./ui";
import { dateBR } from "@/src/services/format";
import { spacing, useTheme } from "@/src/theme";

const CRIT: Record<string, string> = { pontualidade: "Pontualidade", cuidado: "Cuidado", comunicacao: "Comunicação" };

export function ReviewItem({ r, action }: { r: any; action?: React.ReactNode }) {
  const { colors } = useTheme();
  return (
    <Card testID={`review-${r.id}`} style={{ gap: spacing.sm }}>
      <Row style={{ justifyContent: "space-between" }}>
        <Txt variant="bodyMedium">{r.author_name}</Txt>
        <Txt variant="caption">{dateBR(r.created_at)}</Txt>
      </Row>
      <Stars value={r.rating} testID={`review-stars-${r.id}`} />
      {r.comment ? <Txt>{r.comment}</Txt> : null}
      {r.criteria ? (
        <Txt variant="caption">
          {Object.entries(r.criteria)
            .map(([k, v]) => `${CRIT[k]} ${v}/5`)
            .join(" · ")}
        </Txt>
      ) : null}
      {r.reply ? (
        <View testID={`review-reply-${r.id}`} style={{ backgroundColor: colors.surfaceSecondary, padding: spacing.md, borderRadius: 12, gap: 2 }}>
          <Txt variant="label">Resposta do prestador</Txt>
          <Txt variant="caption">{r.reply.text}</Txt>
        </View>
      ) : null}
      {action}
    </Card>
  );
}

// Distribuição de notas (quantas avaliações de cada nota). Toque para filtrar.
export function Distribution({ dist, total, onSelect, selected }: { dist: Record<string, number>; total: number; onSelect?: (n: number | null) => void; selected?: number | null }) {
  const { colors } = useTheme();
  return (
    <View testID="rating-distribution" style={{ gap: 6 }}>
      {[5, 4, 3, 2, 1].map((n) => {
        const c = dist[String(n)] ?? 0;
        return (
          <Pressable key={n} testID={`distribution-${n}`} disabled={!onSelect} onPress={() => onSelect?.(selected === n ? null : n)} style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm, opacity: selected && selected !== n ? 0.45 : 1 }}>
            <Txt variant="caption" style={{ width: 24 }}>
              {n}★
            </Txt>
            <View style={{ flex: 1, height: 8, borderRadius: 4, backgroundColor: colors.surfaceTertiary }}>
              <View style={{ width: `${total ? (c / total) * 100 : 0}%`, height: 8, borderRadius: 4, backgroundColor: colors.warning }} />
            </View>
            <Txt variant="caption" style={{ width: 28, textAlign: "right" }} testID={`distribution-count-${n}`}>
              {c}
            </Txt>
          </Pressable>
        );
      })}
    </View>
  );
}
