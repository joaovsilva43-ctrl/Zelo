import React from "react";
import { Pressable, View } from "react-native";

import { PRICE_LIMITS, PRICING_LABEL, SHIFT_LABEL, WEEKDAYS } from "@/src/services/format";
import { fonts, radius, spacing, useTheme } from "@/src/theme";
import { Card, Icon, MoneyInput, Row, Txt } from "./ui";

export type PriceItem = { type: string; value: number | null };
const ORDER = ["empreitada", "hora", "turno"];
const HINT: Record<string, string> = { empreitada: "Opção principal: valor fechado pelo serviço", hora: "Opção secundária", turno: "Obrigatório para babás" };

export function pricingErrors(items: PriceItem[], category: string): string | null {
  if (!items.length) return "Escolha pelo menos um tipo de cobrança.";
  if (category === "baba" && !items.some((i) => i.type === "turno")) return "Para babás, a cobrança por turno é obrigatória.";
  for (const i of items) {
    if (i.value == null) return `Informe o valor de "${PRICING_LABEL[i.type]}".`;
    const [lo, hi] = PRICE_LIMITS[i.type];
    if (i.value < lo || i.value > hi) return `"${PRICING_LABEL[i.type]}" deve ficar entre R$ ${lo},00 e R$ ${hi.toLocaleString("pt-BR")},00.`;
  }
  return null;
}

export function PricingEditor({ items, onChange, category }: { items: PriceItem[]; onChange: (v: PriceItem[]) => void; category: string }) {
  const { colors } = useTheme();
  return (
    <View style={{ gap: spacing.md }}>
      {ORDER.map((t) => {
        const item = items.find((i) => i.type === t);
        const locked = t === "turno" && category === "baba";
        const on = !!item || locked;
        return (
          <Card key={t} testID={`pricing-${t}`}>
            <Pressable
              testID={`pricing-toggle-${t}`}
              disabled={locked}
              onPress={() => onChange(on ? items.filter((i) => i.type !== t) : [...items, { type: t, value: null }])}
              style={{ flexDirection: "row", alignItems: "center", gap: spacing.md }}
            >
              <View style={{ width: 26, height: 26, borderRadius: 8, borderWidth: 2, borderColor: on ? colors.brandPrimary : colors.borderStrong, backgroundColor: on ? colors.brandPrimary : "transparent", alignItems: "center", justifyContent: "center" }}>
                {on ? <Icon name={locked ? "lock-closed" : "checkmark"} size={15} color={colors.onBrandPrimary} /> : null}
              </View>
              <View style={{ flex: 1 }}>
                <Txt variant="bodyMedium">{PRICING_LABEL[t]}</Txt>
                <Txt variant="caption">{HINT[t]}</Txt>
              </View>
            </Pressable>
            {on ? (
              <View style={{ marginTop: spacing.md }}>
                <MoneyInput
                  testID={`pricing-value-${t}`}
                  type={t}
                  value={item?.value ?? null}
                  onChange={(v) => onChange(item ? items.map((i) => (i.type === t ? { ...i, value: v } : i)) : [...items, { type: t, value: v }])}
                />
              </View>
            ) : null}
          </Card>
        );
      })}
    </View>
  );
}

// Disponibilidade semanal por turno (Seg..Dom × Manhã/Tarde/Noite)
export function ShiftsEditor({ value, onChange, readOnly }: { value: Record<string, string[]>; onChange?: (v: Record<string, string[]>) => void; readOnly?: boolean }) {
  const { colors } = useTheme();
  return (
    <View testID="shifts-grid" style={{ gap: 6 }}>
      <Row gap={6}>
        <View style={{ width: 52 }} />
        {WEEKDAYS.map((d) => (
          <Txt key={d} variant="caption" style={{ flex: 1, textAlign: "center" }}>
            {d}
          </Txt>
        ))}
      </Row>
      {Object.keys(SHIFT_LABEL).map((s) => (
        <Row key={s} gap={6}>
          <Txt variant="caption" style={{ width: 52 }}>
            {SHIFT_LABEL[s]}
          </Txt>
          {WEEKDAYS.map((_, d) => {
            const on = (value[String(d)] || []).includes(s);
            return (
              <Pressable
                key={d}
                testID={`shift-${d}-${s}`}
                disabled={readOnly}
                onPress={() => {
                  const cur = value[String(d)] || [];
                  onChange?.({ ...value, [String(d)]: on ? cur.filter((x) => x !== s) : [...cur, s] });
                }}
                style={{ flex: 1, height: 36, borderRadius: radius.sm, backgroundColor: on ? colors.brandPrimary : colors.surfaceTertiary, alignItems: "center", justifyContent: "center" }}
              >
                {on ? <Icon name="checkmark" size={16} color={colors.onBrandPrimary} /> : null}
              </Pressable>
            );
          })}
        </Row>
      ))}
      {readOnly ? null : (
        <Txt variant="caption" style={{ fontFamily: fonts.regular }}>
          Toque nos quadrinhos para marcar quando você pode trabalhar.
        </Txt>
      )}
    </View>
  );
}
