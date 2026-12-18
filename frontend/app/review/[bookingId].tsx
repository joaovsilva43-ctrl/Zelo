import { useQueryClient } from "@tanstack/react-query";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { View } from "react-native";
import { KeyboardAwareScrollView, KeyboardStickyView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Avatar } from "@/src/components/Avatar";
import { Stars } from "@/src/components/Stars";
import { useToast } from "@/src/components/toast";
import { Button, Card, ErrorState, Field, Header, ListSkeleton, Row, Txt } from "@/src/components/ui";
import { api, errMsg } from "@/src/services/api";
import { useApi } from "@/src/services/hooks";
import { spacing, useTheme } from "@/src/theme";

const CRIT = [
  { id: "pontualidade", label: "Pontualidade" },
  { id: "cuidado", label: "Cuidado" },
  { id: "comunicacao", label: "Comunicação" },
];
const LABELS = ["", "Ruim", "Fraco", "Ok", "Bom", "Excelente"];

// Avaliação: só quem contratou e concluiu pelo Zelo, uma vez por serviço; edição até 48h.
export default function ReviewScreen() {
  const { bookingId } = useLocalSearchParams<{ bookingId: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const toast = useToast();
  const qc = useQueryClient();
  const q = useApi<any>(`/bookings/${bookingId}`);
  const [stars, setStars] = useState(0);
  const [crit, setCrit] = useState<Record<string, number>>({ pontualidade: 0, cuidado: 0, comunicacao: 0 });
  const [comment, setComment] = useState("");
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(false);
  const existing = q.data?.review;

  useEffect(() => {
    if (existing) {
      setStars(existing.rating);
      setCrit(existing.criteria);
      setComment(existing.comment);
    }
  }, [existing]);

  if (q.isLoading) return <View style={{ flex: 1, backgroundColor: colors.surface }}><Header title="Avaliar" /><ListSkeleton rows={2} /></View>;
  if (q.isError) return <View style={{ flex: 1, backgroundColor: colors.surface }}><Header title="Avaliar" /><ErrorState message={(q.error as Error).message} onRetry={q.refetch} /></View>;
  const b = q.data;
  const editable = existing ? Date.now() - new Date(existing.created_at).getTime() < 48 * 3600 * 1000 : b.can_review;

  const submit = async () => {
    setErr("");
    if (!stars) return setErr("Escolha de 1 a 5 estrelas.");
    if (Object.values(crit).some((v) => !v)) return setErr("Dê uma nota para cada critério.");
    setLoading(true);
    try {
      const body = { rating: stars, criteria: crit, comment };
      if (existing) await api(`/reviews/${existing.id}`, { method: "PUT", body });
      else await api("/reviews", { body: { booking_id: b.id, ...body } });
      qc.invalidateQueries();
      toast.show(existing ? "Avaliação atualizada." : "Obrigado pela avaliação!", "success");
      router.replace("/(tabs)/orders");
    } catch (e) {
      setErr(errMsg(e));
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.surface }}>
      <Header title={existing ? "Editar avaliação" : "Avaliar serviço"} />
      <KeyboardAwareScrollView bottomOffset={110} keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: spacing.xl, gap: spacing.xl, paddingBottom: 150 }}>
        <View style={{ alignItems: "center", gap: spacing.sm }}>
          <Avatar name={b.provider_name} path={b.provider_photo} size={80} />
          <Txt variant="title">Como foi com {b.provider_name.split(" ")[0]}?</Txt>
          <Stars testID="review-stars-input" value={stars} size={40} onChange={editable ? setStars : undefined} />
          <Txt variant="label" color="warning">{LABELS[stars]}</Txt>
        </View>
        <Card style={{ gap: spacing.md }}>
          {CRIT.map((c) => (
            <Row key={c.id} style={{ justifyContent: "space-between" }}>
              <Txt variant="bodyMedium">{c.label}</Txt>
              <Stars testID={`criteria-${c.id}`} value={crit[c.id]} size={26} onChange={editable ? (v) => setCrit({ ...crit, [c.id]: v }) : undefined} />
            </Row>
          ))}
        </Card>
        <Field testID="review-comment-input" label="Comentário (opcional)" multiline maxLength={600} value={comment} onChangeText={setComment} editable={editable} placeholder="Conte como foi o serviço" />
        {!editable ? <Txt color="muted">{existing ? "O prazo de 48 horas para editar terminou." : "Este serviço não pode ser avaliado."}</Txt> : existing ? <Txt variant="caption">Você pode editar por até 48 horas após avaliar.</Txt> : null}
        {err ? <Txt testID="review-error" color="error">{err}</Txt> : null}
      </KeyboardAwareScrollView>
      {editable ? (
        <KeyboardStickyView offset={{ opened: insets.bottom }}>
          <View style={{ padding: spacing.lg, paddingBottom: insets.bottom + spacing.lg, backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.divider }}>
            <Button testID="review-submit-button" icon="star" title={existing ? "Salvar alterações" : "Enviar avaliação"} loading={loading} onPress={submit} />
          </View>
        </KeyboardStickyView>
      ) : null}
    </View>
  );
}
