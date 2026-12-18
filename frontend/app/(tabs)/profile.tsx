import { useRouter } from "expo-router";
import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Avatar } from "@/src/components/Avatar";
import { Badge, Card, Header, Icon, IconName, Row, Txt } from "@/src/components/ui";
import { useAuth } from "@/src/services/auth";
import { brl } from "@/src/services/format";
import { usesNativeTabs } from "@/src/navigation";
import { spacing, useTheme } from "@/src/theme";

export default function Profile() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const { user, provider, logout } = useAuth();
  const bottomChrome = usesNativeTabs ? insets.bottom : 0;
  if (!user) return null;
  const items: { id: string; icon: IconName; label: string; go: () => void; show?: boolean }[] = [
    { id: "edit-profile", icon: "person-outline", label: "Editar perfil e foto", go: () => router.push("/edit-profile") },
    { id: "my-services", icon: "pricetags-outline", label: "Meus serviços e preços", go: () => router.push("/my-services"), show: user.role === "prestador" },
    { id: "my-reviews", icon: "star-outline", label: "Minhas avaliações", go: () => router.push({ pathname: "/reviews/[id]", params: { id: user.id } }), show: user.role === "prestador" },
    { id: "favorites", icon: "heart-outline", label: "Favoritos", go: () => router.push("/favorites"), show: user.role === "contratante" },
    { id: "payments", icon: "card-outline", label: "Pagamentos e comprovantes", go: () => router.push("/payments"), show: user.role !== "admin" },
    { id: "notifications", icon: "notifications-outline", label: "Avisos", go: () => router.push("/notifications") },
    { id: "plans", icon: "sparkles-outline", label: "Planos Zelo", go: () => router.push("/plans") },
    { id: "terms", icon: "document-text-outline", label: "Termos de uso e privacidade", go: () => router.push("/terms") },
  ];
  return (
    <View style={{ flex: 1, backgroundColor: colors.surface }}>
      <Header title="Perfil" back={false} />
      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.md, paddingBottom: bottomChrome + spacing.xl }}>
        <Card testID="profile-summary">
          <Row gap={spacing.lg}>
            <Avatar name={user.name} path={user.photo_path} size={72} verified={provider?.verified} />
            <View style={{ flex: 1, gap: 4 }}>
              <Txt variant="h2">{user.name}</Txt>
              <Txt variant="caption">{user.email}</Txt>
              <Badge label={{ contratante: "Contratante", prestador: "Prestador", admin: "Administrador" }[user.role]} />
            </View>
          </Row>
          {user.role === "contratante" ? (
            <Row style={{ marginTop: spacing.md, justifyContent: "space-between" }}>
              <Txt variant="caption">Carteira Zelo (simulada)</Txt>
              <Txt testID="wallet-balance" variant="bodyMedium" color="brandPrimary">
                {brl(user.wallet_balance)}
              </Txt>
            </Row>
          ) : null}
        </Card>
        {items
          .filter((i) => i.show !== false)
          .map((i) => (
            <Card key={i.id} testID={`profile-menu-${i.id}`} onPress={i.go} style={{ paddingVertical: spacing.md }}>
              <Row gap={spacing.md}>
                <Icon name={i.icon} size={22} color={colors.brandPrimary} />
                <Txt variant="bodyMedium" style={{ flex: 1 }}>
                  {i.label}
                </Txt>
                <Icon name="chevron-forward" size={20} color={colors.muted} />
              </Row>
            </Card>
          ))}
        <Card testID="profile-logout-button" onPress={async () => { await logout(); router.replace("/welcome"); }} style={{ paddingVertical: spacing.md }}>
          <Row gap={spacing.md}>
            <Icon name="log-out-outline" size={22} color={colors.error} />
            <Txt variant="bodyMedium" color="error">
              Sair
            </Txt>
          </Row>
        </Card>
      </ScrollView>
    </View>
  );
}
