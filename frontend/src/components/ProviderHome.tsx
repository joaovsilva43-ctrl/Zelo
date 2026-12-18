import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { RefreshControl, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Avatar } from "./Avatar";
import { Logo } from "./Logo";
import { useToast } from "./toast";
import { Badge, Button, Card, Icon, Row, Txt } from "./ui";
import { api, errMsg } from "@/src/services/api";
import { useAuth } from "@/src/services/auth";
import { brl, dateBR, rating, reviewsLabel, SHIFT_LABEL } from "@/src/services/format";
import { useApi } from "@/src/services/hooks";
import { usesNativeTabs } from "@/src/navigation";
import { spacing, useTheme } from "@/src/theme";

function Countdown({ until, testID }: { until: string; testID?: string }) {
  const [left, setLeft] = useState(0);
  useEffect(() => {
    const tick = () => setLeft(Math.max(0, Math.round((new Date(until).getTime() - Date.now()) / 1000)));
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [until]);
  return (
    <Txt testID={testID} variant="h2" color="warning">
      {left}s
    </Txt>
  );
}

export function ProviderHome() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const toast = useToast();
  const qc = useQueryClient();
  const { user, provider, refresh } = useAuth();
  const bookings = useApi<any[]>("/bookings", { refetchInterval: 4000 });
  const [busy, setBusy] = useState<string | null>(null);
  const bottomChrome = usesNativeTabs ? insets.bottom : 0;
  const urgent = (bookings.data ?? []).filter((b) => b.status === "aguardando_aceite");
  const upcoming = (bookings.data ?? []).filter((b) => ["confirmado", "a_caminho", "chegou", "em_andamento", "aguardando_pagamento"].includes(b.status));

  const respond = async (id: string, accept: boolean) => {
    setBusy(id);
    try {
      await api(`/bookings/${id}/respond`, { body: { accept } });
      toast.show(accept ? "Pedido aceito! A família foi avisada." : "Pedido recusado.", accept ? "success" : "info");
      qc.invalidateQueries({ queryKey: ["/bookings"] });
    } catch (e) {
      toast.show(errMsg(e), "error");
    } finally {
      setBusy(null);
    }
  };

  const status = provider?.approval_status;
  const statusCard = {
    incompleto: { tone: "warning", icon: "alert-circle-outline", title: "Complete seu cadastro", text: "Faltam serviços, preços e certidão para aparecer nas buscas." },
    pendente: { tone: "warning", icon: "time-outline", title: "Cadastro em análise", text: "Estamos conferindo sua certidão. Você será avisado." },
    recusado: { tone: "error", icon: "close-circle-outline", title: "Cadastro não aprovado", text: provider?.verification?.note || "Revise seus dados e envie novamente." },
    aprovado: { tone: "success", icon: "shield-checkmark", title: "Perfil ativo e verificado", text: provider?.verification_text },
    suspenso: { tone: "error", icon: "ban-outline", title: "Perfil suspenso", text: "Fale com o suporte Zelo." },
  }[status as string] as any;

  return (
    <View style={{ flex: 1, backgroundColor: colors.surface }}>
      <View style={{ paddingTop: insets.top + spacing.sm, paddingHorizontal: spacing.lg, paddingBottom: spacing.sm, flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
        <Logo size={30} />
        <Avatar name={user?.name} path={user?.photo_path} size={40} />
      </View>
      <ScrollView
        contentContainerStyle={{ padding: spacing.lg, gap: spacing.lg, paddingBottom: bottomChrome + spacing.xl }}
        refreshControl={<RefreshControl refreshing={bookings.isRefetching} onRefresh={() => { bookings.refetch(); refresh(); }} />}
      >
        <Txt variant="title">Olá, {user?.name.split(" ")[0]}!</Txt>
        {statusCard ? (
          <Card testID="provider-status-card" style={{ gap: spacing.sm }}>
            <Row>
              <Icon name={statusCard.icon} size={22} color={colors[statusCard.tone as "success"]} />
              <Txt variant="h2">{statusCard.title}</Txt>
            </Row>
            {statusCard.text ? <Txt variant="caption">{statusCard.text}</Txt> : null}
            {status === "incompleto" || status === "recusado" ? <Button testID="complete-registration-button" small title="Completar agora" onPress={() => router.push({ pathname: "/register", params: { resume: "1" } })} /> : null}
          </Card>
        ) : null}

        {urgent.map((b) => (
          <Card key={b.id} testID={`urgent-request-${b.id}`} style={{ borderColor: colors.warning, borderWidth: 2, gap: spacing.md, backgroundColor: colors.warningSoft }}>
            <Row style={{ justifyContent: "space-between" }}>
              <Row>
                <Icon name="flash" size={20} color={colors.warning} />
                <Txt variant="h2">Pedido urgente</Txt>
              </Row>
              <Countdown until={b.expires_at} testID={`urgent-countdown-${b.id}`} />
            </Row>
            <Txt>
              {b.client_name} · {SHIFT_LABEL[b.shift]} · {b.address}
            </Txt>
            <Txt variant="bodyMedium">Você recebe {brl(b.value + b.urgency_fee)}</Txt>
            <Row>
              <Button testID={`urgent-decline-${b.id}`} variant="outline" title="Recusar" style={{ flex: 1 }} loading={busy === b.id} onPress={() => respond(b.id, false)} />
              <Button testID={`urgent-accept-${b.id}`} title="Aceitar" style={{ flex: 1 }} loading={busy === b.id} onPress={() => respond(b.id, true)} />
            </Row>
          </Card>
        ))}

        {provider ? (
          <Row gap={spacing.md}>
            {[
              { label: "Nota", value: provider.review_count ? rating(provider.rating_avg) : "—", id: "rating" },
              { label: reviewsLabel(provider.review_count).replace(/^\d+ /, ""), value: String(provider.review_count), id: "reviews" },
              { label: "Concluídos", value: String(provider.completed_services), id: "completed" },
            ].map((s) => (
              <Card key={s.id} testID={`provider-stat-${s.id}`} style={{ flex: 1, alignItems: "center", gap: 2 }}>
                <Txt variant="title">{s.value}</Txt>
                <Txt variant="caption">{s.label}</Txt>
              </Card>
            ))}
          </Row>
        ) : null}

        <Row>
          <Button testID="provider-my-services-button" variant="secondary" icon="pricetags-outline" title="Preços" style={{ flex: 1 }} onPress={() => router.push("/my-services")} />
          <Button testID="provider-my-reviews-button" variant="secondary" icon="star-outline" title="Avaliações" style={{ flex: 1 }} onPress={() => router.push({ pathname: "/reviews/[id]", params: { id: user!.id } })} />
        </Row>

        <Txt variant="h2">Próximos serviços</Txt>
        {upcoming.length === 0 ? (
          <Txt variant="caption">Nenhum serviço agendado ainda.</Txt>
        ) : (
          upcoming.map((b) => (
            <Card key={b.id} testID={`provider-upcoming-${b.id}`} onPress={() => router.push({ pathname: "/booking/[id]", params: { id: b.id } })}>
              <Row style={{ justifyContent: "space-between" }}>
                <View>
                  <Txt variant="bodyMedium">{b.client_name}</Txt>
                  <Txt variant="caption">
                    {dateBR(b.date)} · {SHIFT_LABEL[b.shift]}
                  </Txt>
                </View>
                <Badge label={b.paid ? "Pago" : "Aguardando pagamento"} tone={b.paid ? "success" : "warning"} />
              </Row>
            </Card>
          ))
        )}
      </ScrollView>
    </View>
  );
}
