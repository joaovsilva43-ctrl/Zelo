import { useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, RefreshControl, ScrollView, View } from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import Animated, { FadeInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AdminPanel } from "@/src/components/AdminPanel";
import { Avatar } from "@/src/components/Avatar";
import { Logo } from "@/src/components/Logo";
import { ProviderHome } from "@/src/components/ProviderHome";
import { useToast } from "@/src/components/toast";
import { Card, Field, Icon, Row, Txt } from "@/src/components/ui";
import { useAuth } from "@/src/services/auth";
import { useApi } from "@/src/services/hooks";
import { usesNativeTabs } from "@/src/navigation";
import { radius, spacing, useTheme } from "@/src/theme";

const HERO = "https://images.unsplash.com/photo-1765896387387-0538bc9f997e?crop=entropy&cs=srgb&fm=jpg&q=80&w=1200";
const CAT_ICON: Record<string, any> = { baba: "happy-outline", cuidador: "accessibility-outline", diarista: "sparkles-outline", outros: "construct-outline" };

export default function Home() {
  const { user } = useAuth();
  if (user?.role === "prestador") return <ProviderHome />;
  if (user?.role === "admin") return <AdminPanel />;
  return <ClientHome />;
}

function ClientHome() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const { user } = useAuth();
  const { unread } = useToast();
  const [q, setQ] = useState("");
  const cats = useApi<any[]>("/categories");
  const bottomChrome = usesNativeTabs ? insets.bottom : 0;

  return (
    <View style={{ flex: 1, backgroundColor: colors.surface }}>
      <View style={{ paddingTop: insets.top + spacing.sm, paddingHorizontal: spacing.lg, paddingBottom: spacing.sm, flexDirection: "row", alignItems: "center", justifyContent: "space-between", backgroundColor: colors.surface }}>
        <Logo size={30} />
        <Row gap={spacing.md}>
          <Pressable testID="home-notifications-button" onPress={() => router.push("/notifications")} style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}>
            <Icon name="notifications-outline" size={24} color={colors.onSurface} />
            {unread ? <View testID="unread-dot" style={{ position: "absolute", top: 8, right: 8, width: 10, height: 10, borderRadius: 5, backgroundColor: colors.error }} /> : null}
          </Pressable>
          <Pressable testID="home-avatar" onPress={() => router.push("/(tabs)/profile")}>
            <Avatar name={user?.name} path={user?.photo_path} size={40} />
          </Pressable>
        </Row>
      </View>
      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.lg, paddingBottom: bottomChrome + spacing.xl }} refreshControl={<RefreshControl refreshing={cats.isRefetching} onRefresh={() => { cats.refetch(); }} />}>
        <Animated.View entering={FadeInDown.duration(400)} style={{ borderRadius: radius.lg, overflow: "hidden", height: 180 }}>
          <Image source={{ uri: HERO }} style={{ position: "absolute", width: "100%", height: "100%" }} contentFit="cover" />
          <LinearGradient colors={["transparent", "rgba(26,28,25,0.8)"]} style={{ position: "absolute", width: "100%", height: "100%" }} />
          <View style={{ flex: 1, justifyContent: "flex-end", padding: spacing.lg }}>
            <Txt variant="title" style={{ color: "#FDFBF7" }}>
              Olá, {user?.name.split(" ")[0]}!
            </Txt>
            <Txt style={{ color: "#E9E5DE" }}>Quem vai cuidar da sua casa hoje?</Txt>
          </View>
        </Animated.View>

        <Field
          testID="home-search-input"
          placeholder="Buscar por nome"
          value={q}
          onChangeText={setQ}
          returnKeyType="search"
          onSubmitEditing={() => router.push({ pathname: "/category/[slug]", params: { slug: "todos", q } })}
          right={
            <Pressable testID="home-search-button" onPress={() => router.push({ pathname: "/category/[slug]", params: { slug: "todos", q } })} style={{ padding: spacing.md }}>
              <Icon name="search" size={22} color={colors.brandPrimary} />
            </Pressable>
          }
        />

        <Card testID="urgent-baba-card" onPress={() => router.push({ pathname: "/category/[slug]", params: { slug: "baba", mode: "urgente" } })} style={{ backgroundColor: colors.warningSoft, borderColor: colors.warning }}>
          <Row gap={spacing.md}>
            <View style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: colors.warning, alignItems: "center", justifyContent: "center" }}>
              <Icon name="flash" size={26} color={colors.onWarning} />
            </View>
            <View style={{ flex: 1 }}>
              <Txt variant="h2">Babá urgente</Txt>
              <Txt variant="caption">Precisa agora? Chame uma babá disponível em minutos.</Txt>
            </View>
            <Icon name="chevron-forward" size={22} color={colors.warning} />
          </Row>
        </Card>

        <Txt variant="h2">Serviços</Txt>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.md }}>
          {(cats.data ?? [{ slug: "baba" }, { slug: "cuidador" }, { slug: "diarista" }, { slug: "outros" }]).map((c: any, i: number) => (
            <Animated.View key={c.slug} entering={FadeInDown.delay(i * 60)} style={{ width: "47.5%" }}>
              <Card testID={`category-card-${c.slug}`} onPress={() => router.push({ pathname: "/category/[slug]", params: { slug: c.slug } })} style={{ height: i === 0 ? 150 : 120, justifyContent: "space-between", backgroundColor: i === 0 ? colors.brandTertiary : colors.card }}>
                <Icon name={CAT_ICON[c.slug]} size={30} color={colors.brandPrimary} />
                <View>
                  <Txt variant="h2">{c.name ?? "…"}</Txt>
                  <Txt variant="caption">{c.count != null ? `${c.count} profissionais` : " "}</Txt>
                </View>
              </Card>
            </Animated.View>
          ))}
        </View>

        <Card testID="favorites-shortcut" onPress={() => router.push("/favorites")}>
          <Row gap={spacing.md}>
            <Icon name="heart-outline" size={24} color={colors.error} />
            <Txt variant="bodyMedium" style={{ flex: 1 }}>
              Meus favoritos
            </Txt>
            <Icon name="chevron-forward" size={20} color={colors.muted} />
          </Row>
        </Card>
        <Card>
          <Row gap={spacing.md} style={{ alignItems: "flex-start" }}>
            <Icon name="shield-checkmark-outline" size={24} color={colors.brandPrimary} />
            <View style={{ flex: 1, gap: 4 }}>
              <Txt variant="bodyMedium">Como verificamos</Txt>
              <Txt variant="caption">Conferimos a certidão de antecedentes apresentada e mostramos a data. Isso ajuda, mas não garante segurança total: combine tudo pelo app e use o SOS se precisar.</Txt>
            </View>
          </Row>
        </Card>
      </ScrollView>
    </View>
  );
}
