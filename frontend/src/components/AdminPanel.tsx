import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { RefreshControl, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Avatar } from "./Avatar";
import { Stars } from "./Stars";
import { useToast } from "./toast";
import { Badge, Button, Card, ChipRow, Chip, EmptyState, ErrorState, Header, ListSkeleton, Row, Txt } from "./ui";
import { api, errMsg } from "@/src/services/api";
import { brl, CATEGORY_LABEL, dateBR, dateTimeBR, METHOD_LABEL, PRICING_LABEL } from "@/src/services/format";
import { useApi } from "@/src/services/hooks";
import { usesNativeTabs } from "@/src/navigation";
import { spacing, useTheme } from "@/src/theme";

const TABS = [
  { id: "metricas", label: "Métricas", icon: "stats-chart-outline" },
  { id: "cadastros", label: "Cadastros", icon: "people-outline" },
  { id: "denuncias", label: "Denúncias", icon: "flag-outline" },
  { id: "avaliacoes", label: "Avaliações", icon: "star-outline" },
  { id: "pagamentos", label: "Pagamentos", icon: "card-outline" },
] as const;

// Painel do Administrador: aprovação de cadastros/certidões, moderação, pagamentos, comissões e métricas.
export function AdminPanel() {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const [tab, setTab] = useState<string>("metricas");
  const bottomChrome = usesNativeTabs ? insets.bottom : 0;
  return (
    <View testID="admin-panel" style={{ flex: 1, backgroundColor: colors.surface }}>
      <Header title="Painel do administrador" back={false} />
      <ChipRow testID="admin-tabs">
        {TABS.map((t) => (
          <Chip key={t.id} testID={`admin-tab-${t.id}`} icon={t.icon as any} label={t.label} selected={tab === t.id} onPress={() => setTab(t.id)} />
        ))}
      </ChipRow>
      <View style={{ flex: 1, paddingBottom: bottomChrome }}>
        {tab === "metricas" && <Metrics />}
        {tab === "cadastros" && <Approvals />}
        {tab === "denuncias" && <Reports />}
        {tab === "avaliacoes" && <ReviewsModeration />}
        {tab === "pagamentos" && <Payments />}
      </View>
    </View>
  );
}

function useList(path: string) {
  const q = useApi<any[]>(path);
  return q;
}

function Wrap({ q, children, empty }: { q: any; children: (d: any) => React.ReactNode; empty: string }) {
  if (q.isLoading) return <ListSkeleton />;
  if (q.isError) return <ErrorState message={q.error.message} onRetry={q.refetch} />;
  return (
    <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xl }} refreshControl={<RefreshControl refreshing={q.isRefetching} onRefresh={() => { q.refetch(); }} />}>
      {Array.isArray(q.data) && q.data.length === 0 ? <EmptyState title={empty} /> : children(q.data)}
    </ScrollView>
  );
}

function Metrics() {
  const q = useApi<any>("/admin/metrics");
  return (
    <Wrap q={q} empty="">
      {(m) => (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.md }}>
          {[
            ["Serviços", m.services_total],
            ["Concluídos", m.services_completed],
            ["Urgências", m.urgent_total],
            ["Urgências aceitas", m.urgent_accepted],
            ["Nota média", String(m.avg_rating).replace(".", ",")],
            ["Avaliações", m.reviews_total],
            ["Volume pago", brl(m.gmv)],
            ["Taxas Zelo", brl(m.zelo_fees)],
            ["Comissões", brl(m.commissions)],
            ["Taxas urgência", brl(m.urgency_fees)],
            ["Cadastros pendentes", m.providers_pending],
            ["Denúncias abertas", m.reports_open],
          ].map(([l, v]) => (
            <Card key={l as string} testID={`metric-${l}`} style={{ width: "47.5%", gap: 4 }}>
              <Txt variant="caption">{l}</Txt>
              <Txt variant="h2">{v}</Txt>
            </Card>
          ))}
        </View>
      )}
    </Wrap>
  );
}

function Approvals() {
  const [status, setStatus] = useState("pendente");
  const q = useList(`/admin/providers?status=${status}`);
  const qc = useQueryClient();
  const toast = useToast();
  const decide = async (id: string, approve: boolean) => {
    try {
      await api(`/admin/providers/${id}/decision`, { body: { approve, note: approve ? "" : "Certidão ilegível. Envie novamente." } });
      toast.show(approve ? "Cadastro aprovado." : "Cadastro recusado.", "success");
      qc.invalidateQueries();
    } catch (e) {
      toast.show(errMsg(e), "error");
    }
  };
  return (
    <View style={{ flex: 1 }}>
      <ChipRow>
        {["pendente", "aprovado", "recusado", "suspenso"].map((s) => (
          <Chip key={s} testID={`admin-status-${s}`} label={s[0].toUpperCase() + s.slice(1)} selected={status === s} onPress={() => setStatus(s)} />
        ))}
      </ChipRow>
      <Wrap q={q} empty="Nada por aqui.">
        {(list) =>
          list.map((p: any) => (
            <Card key={p.id} testID={`admin-provider-${p.id}`} style={{ gap: spacing.sm }}>
              <Row gap={spacing.md}>
                <Avatar name={p.name} path={p.photo_path} size={48} />
                <View style={{ flex: 1 }}>
                  <Txt variant="bodyMedium">{p.name}</Txt>
                  <Txt variant="caption">
                    {CATEGORY_LABEL[p.category]} · {p.neighborhood} · {p.experience_years} anos
                  </Txt>
                </View>
              </Row>
              <Txt variant="caption">
                Certidão: {p.verification?.protocol ?? "—"} · enviada em {dateBR(p.verification?.certificate_submitted_at)} · LGPD aceita em {dateBR(p.verification?.lgpd_consent_at)}
              </Txt>
              <Txt variant="caption">Cobrança: {p.pricing.map((x: any) => `${PRICING_LABEL[x.type]} ${brl(x.value)}`).join(" · ") || "—"}</Txt>
              {status === "pendente" ? (
                <Row>
                  <Button testID={`admin-reject-${p.id}`} small variant="outline" title="Recusar" style={{ flex: 1 }} onPress={() => decide(p.id, false)} />
                  <Button testID={`admin-approve-${p.id}`} small title="Aprovar" style={{ flex: 1 }} onPress={() => decide(p.id, true)} />
                </Row>
              ) : null}
            </Card>
          ))
        }
      </Wrap>
    </View>
  );
}

function Reports() {
  const q = useList("/admin/reports");
  const qc = useQueryClient();
  const toast = useToast();
  const resolve = async (id: string, action: string) => {
    try {
      await api(`/admin/reports/${id}/resolve`, { body: { action } });
      toast.show(action === "bloquear" ? "Usuário bloqueado." : "Denúncia arquivada.", "success");
      qc.invalidateQueries();
    } catch (e) {
      toast.show(errMsg(e), "error");
    }
  };
  return (
    <Wrap q={q} empty="Nenhuma denúncia.">
      {(list) =>
        list.map((r: any) => (
          <Card key={r.id} testID={`admin-report-${r.id}`} style={{ gap: spacing.sm }}>
            <Row style={{ justifyContent: "space-between" }}>
              <Txt variant="bodyMedium">{r.target_name}</Txt>
              <Badge label={r.status} tone={r.status === "aberta" ? "warning" : "muted"} />
            </Row>
            <Txt>"{r.reason}"</Txt>
            <Txt variant="caption">
              Por {r.reporter_name} em {dateTimeBR(r.created_at)}
            </Txt>
            {r.status === "aberta" ? (
              <Row>
                <Button testID={`admin-archive-${r.id}`} small variant="outline" title="Arquivar" style={{ flex: 1 }} onPress={() => resolve(r.id, "arquivar")} />
                <Button testID={`admin-block-${r.id}`} small variant="danger" title="Bloquear" style={{ flex: 1 }} onPress={() => resolve(r.id, "bloquear")} />
              </Row>
            ) : null}
          </Card>
        ))
      }
    </Wrap>
  );
}

function ReviewsModeration() {
  const q = useList("/admin/reviews");
  const qc = useQueryClient();
  const toast = useToast();
  const hide = async (id: string, hidden: boolean) => {
    try {
      await api(`/admin/reviews/${id}/hide`, { body: { hidden } });
      toast.show(hidden ? "Avaliação ocultada." : "Avaliação reexibida.", "success");
      qc.invalidateQueries();
    } catch (e) {
      toast.show(errMsg(e), "error");
    }
  };
  return (
    <Wrap q={q} empty="Nenhuma avaliação.">
      {(list) =>
        list.map((r: any) => (
          <Card key={r.id} testID={`admin-review-${r.id}`} style={{ gap: spacing.sm, opacity: r.hidden ? 0.6 : 1 }}>
            <Row style={{ justifyContent: "space-between" }}>
              <Stars value={r.rating} />
              <Txt variant="caption">{dateBR(r.created_at)}</Txt>
            </Row>
            <Txt>{r.comment || "(sem comentário)"}</Txt>
            <Txt variant="caption">Por {r.author_name}</Txt>
            <Button testID={`admin-hide-review-${r.id}`} small variant={r.hidden ? "secondary" : "outline"} title={r.hidden ? "Reexibir" : "Ocultar"} onPress={() => hide(r.id, !r.hidden)} />
          </Card>
        ))
      }
    </Wrap>
  );
}

function Payments() {
  const q = useList("/admin/payments");
  return (
    <Wrap q={q} empty="Nenhum pagamento ainda.">
      {(list) =>
        list.map((p: any) => (
          <Card key={p.id} testID={`admin-payment-${p.id}`} style={{ gap: 4 }}>
            <Row style={{ justifyContent: "space-between" }}>
              <Txt variant="bodyMedium">{brl(p.amount)}</Txt>
              <Badge label={p.status} tone={p.status === "aprovado" ? "success" : p.status === "pendente" ? "warning" : "error"} />
            </Row>
            <Txt variant="caption">
              {METHOD_LABEL[p.method]} · {p.provider_name} · {dateTimeBR(p.created_at)}
            </Txt>
            <Txt variant="caption">
              Taxa Zelo {brl(p.zelo_fee)} · Comissão {brl(p.commission)} · Urgência {brl(p.urgency_fee)} · {p.transaction_id}
            </Txt>
          </Card>
        ))
      }
    </Wrap>
  );
}
