import { Redirect } from "expo-router";
import { View } from "react-native";

import { Logo } from "@/src/components/Logo";
import { useAuth } from "@/src/services/auth";
import { useTheme } from "@/src/theme";

export default function Index() {
  const { ready, user } = useAuth();
  const { colors } = useTheme();
  if (!ready)
    return (
      <View testID="splash-screen" style={{ flex: 1, backgroundColor: colors.brandPrimary, alignItems: "center", justifyContent: "center" }}>
        <Logo size={56} inverse />
      </View>
    );
  return <Redirect href={user ? "/(tabs)" : "/welcome"} />;
}
