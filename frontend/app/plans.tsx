import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useToast } from "@/src/components/toast";
import { Badge, Button, Card, ErrorState, Header, Icon, ListSkeleton, Row, Txt } from "@/src/components/ui";
import { useAuth } from "@/src/services/auth";
import { brl } from "@/src/services/format";
import { useApi } from "@/src/services/hooks";
import { spacing, useTheme } from "@/src/theme";

// Modelo de receita (estrutura pronta). Assinaturas reais: integrar gateway de recorrência no futuro.
export default function Plans() {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const toast = useToast();
  const { user } = useAuth();
  const q = useApi<any>("/plans");
  return (
    <View style={{ flex: 1, backgroundColor: colors.surface }}>
      <Header title="Planos Zelo" />
      {q.isLoading ? <ListSkeleton rows={3} /> : q.isError ? <ErrorState message={(q.error as Error).message} onRetry={q.refetch} /> : (
        <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.lg, paddingBottom: insets.bottom + spacing.xl }}>
          {q.data.plans.map((p: any) => (
            <Card key={p.id} testID={`plan-${p.id}`} style={{ gap: spacing.sm, borderColor: p.audience === user?.role ? colors.brandPrimary : colors.border, borderWidth: p.audience === user?.role ? 2 : 1 }}>
              <Row style={{ justifyContent: "space-between" }}>
                <Txt variant="h2">{p.name}</Txt>
                <Badge label={p.audience === "prestador" ? "Para prestadores" : "Para famílias"} />
              </Row>
              <Txt variant="title" color="brandPrimary">{brl(p.price)}<Txt variant="caption">/{p.period}</Txt></Txt>
              {p.benefits.map((b: string) => (
                <Row key={b}><Icon name="checkmark-circle" size={18} color={colors.success} /><Txt>{b}</Txt></Row>
              ))}
              {p.audience === user?.role ? <Button testID={`plan-subscribe-${p.id}`} title="Quero assinar" onPress={() => toast.show("Em breve! Assinaturas ainda não estão ativas nesta versão.")} /> : null}
            </Card>
          ))}
          <Card style={{ gap: spacing.sm }}>
            <Txt variant="h2">Como o Zelo se mantém</Txt>
            <Txt>• Taxa Zelo para famílias: {Math.round(q.data.fees.client_service_fee_pct * 100)}% por serviço</Txt>
            <Txt>• Comissão do prestador: {Math.round(q.data.fees.provider_commission_pct * 100)}% por serviço</Txt>
            <Txt>• Taxa de verificação: {brl(q.data.fees.verification_fee)}</Txt>
            <Txt>• Taxa de urgência: a partir de {brl(q.data.fees.default_urgency_fee)}</Txt>
          </Card>
          <Txt variant="h2">Parcerias</Txt>
          {q.data.partnerships.map((p: any) => (
            <Card key={p.type} style={{ gap: 4 }}>
              <Txt variant="bodyMedium">{p.type}</Txt>
              <Txt variant="caption">{p.desc}</Txt>
            </Card>
          ))}
        </ScrollView>
      )}
    </View>
  );
}
