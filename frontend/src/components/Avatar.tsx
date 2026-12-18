import React from "react";
import { Text, View } from "react-native";
import { Image } from "expo-image";

import { fileUrl } from "@/src/services/api";
import { initials } from "@/src/services/format";
import { fonts, useTheme } from "@/src/theme";
import { Icon } from "./ui";

// Avatar neutro: SEMPRE iniciais/ícone até o usuário escolher a própria foto. Nunca foto pronta de pessoa.
export function Avatar({ name, path, uri, size = 56, verified, testID }: { name?: string; path?: string | null; uri?: string | null; size?: number; verified?: boolean; testID?: string }) {
  const { colors } = useTheme();
  const src = uri || fileUrl(path);
  return (
    <View testID={testID} style={{ width: size, height: size }}>
      {src ? (
        <Image source={{ uri: src }} style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: colors.surfaceTertiary }} contentFit="cover" transition={150} />
      ) : (
        <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: colors.brandSecondary, alignItems: "center", justifyContent: "center" }}>
          {name ? (
            <Text style={{ fontFamily: fonts.semibold, fontSize: size * 0.36, color: colors.onBrandSecondary }}>{initials(name)}</Text>
          ) : (
            <Icon name="person-outline" size={size * 0.45} color={colors.onBrandSecondary} />
          )}
        </View>
      )}
      {verified ? (
        <View style={{ position: "absolute", right: -2, bottom: -2, backgroundColor: colors.surface, borderRadius: 12, padding: 1 }}>
          <Icon name="shield-checkmark" size={Math.max(16, size * 0.3)} color={colors.brandPrimary} />
        </View>
      ) : null}
    </View>
  );
}
