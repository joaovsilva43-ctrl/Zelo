import { useQueryClient } from "@tanstack/react-query";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { ScrollView, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Avatar } from "@/src/components/Avatar";
import { ReviewItem, Distribution } from "@/src/components/ReviewItem";
import { useToast } from "@/src/components/toast";
import { Badge, Button, Card, ChipWrap, Chip, ErrorState, Field, Header, Icon, Row, Sheet, Skeleton, Txt } from "@/src/components/ui";
import { api, errMsg } from "@/src/services/api";
import { useAuth } from "@/src/services/auth";
import { AGES, brl, CATEGORY_LABEL, PRICING_LABEL, PRICING_SUFFIX, rating, reviewsLabel, SHIFT_LABEL, WEEKDAYS } from "@/src/services/format";
import { useApi } from "@/src/services/hooks";
import { radius, spacing, useTheme } from "@/src/theme";

export default function ProviderProfile() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const toast = useToast();
  const qc = useQueryClient();
  const { user } = useAuth();
  const q = useApi<any>(`/providers/${id}`);
  const [report, setReport] = useState(false);
  const [reason, setReason] = useState("");
  const isClient = user?.role === "contratante";

  if (q.isLoading)
    return (
      <View testID="provider-skeleton" style={{ flex: 1, backgroundColor: colors.surface }}>
        <Header title="" />
        <View style={{ padding: spacing.lg, gap: spacing.md, alignItems: "center" }}>
          <Skeleton width={110} height={110} r={55} />
          <Skeleton width="50%" height={22} />
          <Skeleton width="70%" height={14} />
          <Skeleton height={120} r={radius.lg} />
          <Skeleton height={160} r={radius.lg} />
        </View>
      </View>
    );
  if (q.isError)
    return (
      <View style={{ flex: 1, backgroundColor: colors.surface }}>
        <Header title="Perfil" />
        <ErrorState message={(q.error as Error).message} onRetry={q.refetch} />
      </View>
    );
  const p = q.data;
  const today = new Date();
  const days = Array.from({ length: 14 }).map((_, i) => {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() + i);
    return { d, idx: (d.getDay() + 6) % 7 };
  });

  const fav = async () => {
    try {
      await api(`/favorites/${p.id}`, { method: "POST" });
      qc.invalidateQueries();
    } catch (e) {
      toast.show(errMsg(e), "error");
    }
  };
  const sendReport = async (block: boolean) => {
    if (reason.trim().length < 3 && !block) return toast.show("Conte rapidamente o motivo.", "error");
    try {
      const r = await api("/reports", { body: { target_user_id: p.id, reason: reason.trim() || "Bloqueio pelo usuário", block } });
      toast.show(r.message, "success");
      setReport(false);
      if (block) router.back();
    } catch (e) {
      toast.show(errMsg(e), "error");
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.surface }}>
      <Header
        title={p.name}
        right={
          <Row>
            {isClient ? <Button testID="profile-favorite-button" small variant="ghost" icon={p.is_favorite ? "heart" : "heart-outline"} title="" onPress={fav} /> : null}
            {user?.id !== p.id ? <Button testID="profile-report-button" small variant="ghost" icon="flag-outline" title="" onPress={() => setReport(true)} /> : null}
          </Row>
        }
      />
      <ScrollView contentContainerStyle={{ paddingBottom: 140 }}>
        <LinearGradient colors={[colors.brandSecondary, colors.surface]} style={{ alignItems: "center", paddingTop: spacing.xl, paddingBottom: spacing.lg, gap: spacing.sm }}>
          <Avatar testID="provider-avatar" name={p.name} path={p.photo_path} size={110} verified={p.verified} />
          <Txt variant="title">{p.name}</Txt>
          <Txt variant="caption">
            {CATEGORY_LABEL[p.category]} · {p.neighborhood}, {p.city}
            {p.distance_km != null ? ` · ${String(p.distance_km).replace(".", ",")} km` : ""}
          </Txt>
          <Row>
            {p.available_now ? <Badge label="Disponível agora" tone="success" /> : <Badge label="Agende com antecedência" tone="muted" />}
            {p.disponivel_urgencia ? <Badge icon="flash" label="Atende urgência" tone="warning" /> : null}
            {p.premium ? <Badge icon="sparkles" label="Destaque" tone="warning" /> : null}
          </Row>
        </LinearGradient>
        <View style={{ paddingHorizontal: spacing.lg, gap: spacing.lg }}>
          <Row gap={spacing.md}>
            {[
              { id: "rating", v: p.review_count ? rating(p.rating_avg) : "—", l: "Nota" },
              { id: "reviews", v: String(p.review_count), l: p.review_count === 1 ? "Avaliação" : "Avaliações" },
              { id: "completed", v: String(p.completed_services), l: "Serviços pelo Zelo" },
            ].map((s) => (
              <Card key={s.id} testID={`profile-stat-${s.id}`} style={{ flex: 1, alignItems: "center", padding: spacing.md }}>
                <Txt variant="h2">{s.v}</Txt>
                <Txt variant="caption" style={{ textAlign: "center" }}>
                  {s.l}
                </Txt>
              </Card>
            ))}
          </Row>

          <Card testID="verification-card" style={{ gap: spacing.sm, backgroundColor: colors.brandTertiary, borderColor: colors.brandSecondary }}>
            <Row>
              <Icon name={p.verified ? "shield-checkmark" : "shield-outline"} size={22} color={colors.brandPrimary} />
              <Txt variant="bodyMedium">O que o Zelo conferiu</Txt>
            </Row>
            <Txt testID="verification-text">{p.verification_text ?? "Certidão de antecedentes ainda não conferida."}</Txt>
            <Txt variant="caption">O selo informa apenas o que foi conferido. Não é garantia de segurança total.</Txt>
          </Card>

          <View style={{ gap: spacing.sm }}>
            <Txt variant="h2">Sobre</Txt>
            <Txt>{p.bio || "Sem apresentação."}</Txt>
            <Txt variant="bodyMedium">Experiência: {p.experience_years} anos</Txt>
            {p.experience_desc ? <Txt>{p.experience_desc}</Txt> : null}
            <ChipWrap>
              {p.services.map((s: string) => (
                <Badge key={s} label={s} tone="muted" />
              ))}
            </ChipWrap>
            {p.ages?.length ? <Txt variant="caption">Idades atendidas: {p.ages.map((a: string) => AGES.find((x) => x.id === a)?.label).join(", ")}</Txt> : null}
          </View>

          <View style={{ gap: spacing.sm }}>
            <Txt variant="h2">Preços</Txt>
            {p.pricing.map((x: any) => (
              <Row key={x.type} testID={`profile-price-${x.type}`} style={{ justifyContent: "space-between" }}>
                <Txt>{PRICING_LABEL[x.type]}</Txt>
                <Txt variant="bodyMedium">
                  {brl(x.value)}
                  <Txt variant="caption">{PRICING_SUFFIX[x.type]}</Txt>
                </Txt>
              </Row>
            ))}
            {p.disponivel_urgencia ? <Txt variant="caption">Taxa de urgência: {brl(p.urgency_fee)} · responde em ~{p.avg_response_min} min</Txt> : null}
          </View>

          <View style={{ gap: spacing.sm }}>
            <Txt variant="h2">Agenda por turno</Txt>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} testID="availability-calendar" contentContainerStyle={{ gap: spacing.sm }}>
              {days.map(({ d, idx }) => {
                const sh: string[] = p.shifts[String(idx)] || [];
                return (
                  <View key={d.toISOString()} style={{ width: 64, padding: spacing.sm, borderRadius: radius.md, backgroundColor: sh.length ? colors.card : colors.surfaceTertiary, borderWidth: 1, borderColor: colors.border, alignItems: "center", gap: 4 }}>
                    <Txt variant="caption">{WEEKDAYS[idx]}</Txt>
                    <Txt variant="bodyMedium">{d.getDate()}</Txt>
                    {["manha", "tarde", "noite"].map((s) => (
                      <View key={s} style={{ width: 44, height: 18, borderRadius: 9, backgroundColor: sh.includes(s) ? colors.brandSecondary : "transparent", alignItems: "center", justifyContent: "center" }}>
                        <Txt style={{ fontSize: 10, color: sh.includes(s) ? colors.onBrandSecondary : colors.muted }}>{SHIFT_LABEL[s].slice(0, 5)}</Txt>
                      </View>
                    ))}
                  </View>
                );
              })}
            </ScrollView>
          </View>

          <View style={{ gap: spacing.md }}>
            <Row style={{ justifyContent: "space-between" }}>
              <Txt variant="h2">Avaliações</Txt>
              <Txt testID="profile-review-count" variant="caption">
                {p.review_count ? `${rating(p.rating_avg)} · ${reviewsLabel(p.review_count)}` : "Sem avaliações"}
              </Txt>
            </Row>
            {p.review_count ? <Distribution dist={p.distribution} total={p.review_count} /> : null}
            {p.recent_reviews.map((r: any) => (
              <ReviewItem key={r.id} r={r} />
            ))}
            {p.review_count ? (
              <Button testID="see-all-reviews-button" variant="secondary" title={`Ver todas as ${reviewsLabel(p.review_count)}`} onPress={() => router.push({ pathname: "/reviews/[id]", params: { id: p.id } })} />
            ) : (
              <Txt variant="caption">Ainda sem avaliações. Só quem contrata e conclui pelo Zelo pode avaliar.</Txt>
            )}
          </View>
        </View>
      </ScrollView>

      {isClient ? (
        <View style={{ position: "absolute", left: 0, right: 0, bottom: 0, padding: spacing.lg, paddingBottom: insets.bottom + spacing.lg, backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.divider, flexDirection: "row", gap: spacing.sm }}>
          {p.category === "baba" ? (
            p.disponivel_urgencia ? (
              <Button testID="profile-call-now-button" variant="warning" icon="flash" title="Chamar agora" style={{ flex: 1 }} onPress={() => router.push({ pathname: "/book/[providerId]", params: { providerId: p.id, urgent: "1" } })} />
            ) : (
              <Button testID="profile-no-urgency-button" disabled title="Não atende urgência" style={{ flex: 1 }} />
            )
          ) : null}
          <Button testID="profile-hire-button" icon="calendar" title="Contratar" style={{ flex: 1 }} onPress={() => router.push({ pathname: "/book/[providerId]", params: { providerId: p.id } })} />
        </View>
      ) : null}

      <Sheet testID="report-sheet" visible={report} onClose={() => setReport(false)} title="Denunciar ou bloquear">
        <ChipWrap>
          {["Comportamento inadequado", "Pediu pagamento por fora", "Perfil falso"].map((r) => (
            <Chip key={r} label={r} selected={reason === r} onPress={() => setReason(r)} />
          ))}
        </ChipWrap>
        <Field testID="report-reason-input" placeholder="Conte o que aconteceu" value={reason} onChangeText={setReason} multiline />
        <Button testID="report-send-button" variant="danger" icon="flag" title="Enviar denúncia" onPress={() => sendReport(false)} />
        <Button testID="block-user-button" variant="outline" icon="ban" title="Bloquear usuário" onPress={() => sendReport(true)} />
      </Sheet>
    </View>
  );
}
