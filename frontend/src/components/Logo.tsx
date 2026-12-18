import React from "react";
import { Text, View } from "react-native";

import { fonts, useTheme } from "@/src/theme";
import { Icon } from "./ui";

export function Logo({ size = 40, inverse, showText = true }: { size?: number; inverse?: boolean; showText?: boolean }) {
  const { colors } = useTheme();
  const fg = inverse ? colors.onBrandPrimary : colors.brandPrimary;
  return (
    <View testID="zelo-logo" style={{ flexDirection: "row", alignItems: "center", gap: size * 0.25 }}>
      <View style={{ width: size, height: size, borderRadius: size * 0.32, backgroundColor: colors.brandTertiary, alignItems: "center", justifyContent: "center" }}>
        <View style={{ width: size * 0.6, height: size * 0.6, alignItems: "center", justifyContent: "center" }}>
          <Icon name="shield" size={size * 0.6} color={colors.brandPrimary} />
          <View style={{ position: "absolute" }}>
            <Icon name="home" size={size * 0.27} color={colors.onBrandPrimary} />
          </View>
        </View>
      </View>
      {showText ? <Text style={{ fontFamily: fonts.bold, fontSize: size * 0.8, color: fg, letterSpacing: 2 }}>ZELO</Text> : null}
    </View>
  );
}