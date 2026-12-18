import React from "react";
import { Text, View } from "react-native";

import { fonts, useTheme } from "@/src/theme";
import { Icon } from "./ui";

// Logo ZELO: escudo com coração (confiança + cuidado) e marca nominativa.
export function Logo({ size = 40, inverse, showText = true }: { size?: number; inverse?: boolean; showText?: boolean }) {
  const { colors } = useTheme();
  const fg = inverse ? colors.onBrandPrimary : colors.brandPrimary;
  return (
    <View testID="zelo-logo" style={{ flexDirection: "row", alignItems: "center", gap: size * 0.25 }}>
      <View style={{ width: size, height: size, borderRadius: size * 0.32, backgroundColor: inverse ? colors.onBrandPrimary : colors.brandPrimary, alignItems: "center", justifyContent: "center" }}>
        <Icon name="heart" size={size * 0.55} color={inverse ? colors.brandPrimary : colors.onBrandPrimary} />
      </View>
      {showText ? <Text style={{ fontFamily: fonts.bold, fontSize: size * 0.8, color: fg, letterSpacing: 2 }}>ZELO</Text> : null}
    </View>
  );
}
