import React from "react";
import { Pressable, View } from "react-native";
import * as Haptics from "expo-haptics";

import { useTheme } from "@/src/theme";
import { Icon } from "./ui";

export function Stars({ value, size = 14, onChange, testID }: { value: number; size?: number; onChange?: (v: number) => void; testID?: string }) {
  const { colors } = useTheme();
  return (
    <View testID={testID} style={{ flexDirection: "row", gap: onChange ? 8 : 2 }}>
      {[1, 2, 3, 4, 5].map((i) => {
        const name = value >= i ? "star" : value >= i - 0.5 ? "star-half" : "star-outline";
        const icon = <Icon name={name} size={size} color={colors.warning} />;
        return onChange ? (
          <Pressable
            key={i}
            testID={`${testID}-${i}`}
            hitSlop={6}
            accessibilityLabel={`${i} estrela${i > 1 ? "s" : ""}`}
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              onChange(i);
            }}
          >
            {icon}
          </Pressable>
        ) : (
          <View key={i}>{icon}</View>
        );
      })}
    </View>
  );
}
