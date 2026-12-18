import { useRouter } from "expo-router";
import { View } from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import Animated, { FadeInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Logo } from "@/src/components/Logo";
import { Button, Icon, Row, Txt } from "@/src/components/ui";
import { spacing, useTheme } from "@/src/theme";

const HERO = "https://images.unsplash.com/photo-1724582586529-62622e50c0b3?crop=entropy&cs=srgb&fm=jpg&q=80&w=1200";

export default function Welcome() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  return (
    <View testID="welcome-screen" style={{ flex: 1, backgroundColor: colors.surfaceInverse }}>
      <Image source={{ uri: HERO }} style={{ position: "absolute", width: "100%", height: "100%" }} contentFit="cover" />
      <LinearGradient colors={["transparent", "rgba(26,28,25,0.75)", "rgba(26,28,25,0.95)"]} style={{ position: "absolute", width: "100%", height: "100%" }} />
      <View style={{ flex: 1, justifyContent: "space-between", paddingTop: insets.top + spacing.xl, paddingBottom: insets.bottom + spacing.xl, paddingHorizontal: spacing.xl }}>
        <Logo size={40} inverse />
        <Animated.View entering={FadeInDown.duration(600)} style={{ gap: spacing.lg }}>
          <Txt variant="display" style={{ color: "#FDFBF7" }}>
            Cuidado de confiança para sua casa.
          </Txt>
          <Txt style={{ color: "#E9E5DE" }}>Verificação, nota e histórico no mesmo lugar.</Txt>
          <View style={{ gap: spacing.sm }}>
            {[
              ["shield-checkmark-outline", "Antecedentes conferidos e informados"],
              ["star-outline", "Avaliações reais de quem contratou"],
              ["lock-closed-outline", "Pagamento e chat dentro do app"],
            ].map(([i, t]) => (
              <Row key={t}>
                <Icon name={i as any} size={18} color="#D8E5DB" />
                <Txt style={{ color: "#E9E5DE" }}>{t}</Txt>
              </Row>
            ))}
          </View>
          <View style={{ gap: spacing.sm, marginTop: spacing.md }}>
            <Button testID="welcome-register-button" title="Criar conta" onPress={() => router.push("/register")} />
            <Button testID="welcome-login-button" title="Já tenho conta" variant="secondary" onPress={() => router.push("/login")} />
          </View>
        </Animated.View>
      </View>
    </View>
  );
}
