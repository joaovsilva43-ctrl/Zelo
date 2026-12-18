import React from "react";
import { View } from "react-native";

import { radius, spacing, useTheme } from "@/src/theme";
import { Icon, Txt } from "./ui";

// Web preview: react-native-maps não roda no navegador; mostramos um trajeto esquemático.
export function TrackingMap({ data }: { data: any }) {
  const { colors } = useTheme();
  const pct = Math.round(data.progress * 100);
  return (
    <View testID="tracking-map" style={{ flex: 1, borderRadius: radius.lg, backgroundColor: colors.brandTertiary, padding: spacing.xl, justifyContent: "center", gap: spacing.lg }}>
      <Txt variant="caption" style={{ textAlign: "center" }}>
        Mapa completo disponível no celular (Expo Go)
      </Txt>
      <View style={{ height: 8, borderRadius: 4, backgroundColor: colors.surfaceTertiary }}>
        <View style={{ width: `${pct}%`, height: 8, borderRadius: 4, backgroundColor: colors.brandPrimary }} />
        <View style={{ position: "absolute", left: `${Math.min(pct, 94)}%`, top: -14 }}>
          <Icon name="walk" size={28} color={colors.brandPrimary} />
        </View>
        <View style={{ position: "absolute", right: -6, top: -14 }}>
          <Icon name="home" size={26} color={colors.error} />
        </View>
      </View>
      <Txt variant="label" style={{ textAlign: "center" }}>
        {data.provider.name} · {pct}% do trajeto
      </Txt>
    </View>
  );
}
