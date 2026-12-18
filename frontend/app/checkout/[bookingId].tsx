import { useQueryClient } from "@tanstack/react-query";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, Modal, Pressable, View } from "react-native";
import * as Haptics from "expo-haptics";
import { KeyboardAwareScrollView, KeyboardStickyView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button, Card, Chip, ChipWrap, Divider, ErrorState, Field, Header, Icon, IconName, ListSkeleton, Row, SimBanner, Txt } from "@/src/components/ui";
import { api, errMsg } from "@/src/services/api";
import { useAuth } from "@/src/services/auth";
import { detectBrand, maskCard, maskExpiry, onlyDigits, validateCard } from "@/src/services/card";
import { brl, CATEGORY_LABEL, PRICING_LABEL } from "@/src/services/format";
import { useApi } from "@/src/services/hooks";
import { radius, spacing, useTheme } from "@/src/theme";

const METHODS: { id: string; label: string; icon: IconName; hint: string }[] = [
  { id: "pix", label: "Pix", icon: "qr-code-outline", hint: "Aprovação em segundos" },
  { id: "credito", label: "Cartão de crédito", icon: "card-outline", hint: "Até 6x" },
  { id: "debito", label: "Cartão de débito", icon: "card", hint: "À vista" },
  { id: "boleto", label: "Boleto", icon: "barcode-outline", hint: "Compensação simulada" },
  { id: "carteira", label: "Carteira Zelo", icon: "wallet-outline", hint: "Saldo simulado" },
];

// Checkout SIMULADO (estilo Mercado Pago). Nunca armazenamos dados de cartão — só bandeira e final.
export default function Checkout() {
  const { bookingId } = useLocalSearchParams<{ bookingId: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const qc = useQueryClient();
  const { user, refresh } = useAuth();
  const q = useApi<any>(`/bookings/${bookingId}`);
  const [method, setMethod] = useState("pix");
  const [card, setCard] = useState({ number: "", name: "", expiry: "", cvv: "" });
  const [installments, setInstallments] = useState(1);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [processing, setProcessing] = useState(false);
  const [declined, setDeclined] = useState<string | null>(null);

  if (q.isLoading) return <View style={{ flex: 1, backgroundColor: colors.surface }}><Header title="Pagamento" /><ListSkeleton rows={3} /></View>;
  if (q.isError) return <View style={{ flex: 1, backgroundColor: colors.surface }}><Header title="Pagamento" /><ErrorState message={(q.error as Error).message} onRetry={q.refetch} /></View>;
  const b = q.data;
  const isCard = method === "credito" || method === "debito";
  const brand = detectBrand(card.number);

  const pay = async () => {
    setDeclined(null);
    if (isCard) {
      const e = validateCard(card);
      setErrors(e);
      if (Object.keys(e).length) return;
    }
    if (method === "carteira" && (user?.wallet_balance ?? 0) < b.total) return setDeclined("Saldo insuficiente na Carteira Zelo. Escolha outra forma.");
    setProcessing(true);
    const wait = new Promise((r) => setTimeout(r, 2500)); // "Processando pagamento..." 2 a 3 s
    try {
      const [res] = await Promise.all([
        api("/payments", { body: { booking_id: b.id, method, installments: method === "credito" ? installments : 1, card: isCard ? { ...card, number: onlyDigits(card.number) } : undefined } }),
        wait,
      ]);
      qc.invalidateQueries();
      if (res.status === "recusado") {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
        setDeclined(res.reason);
      } else {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        if (method === "carteira") refresh();
        router.replace({ pathname: "/receipt/[paymentId]", params: { paymentId: res.id } });
      }
    } catch (e) {
      await wait;
      setDeclined(errMsg(e));
    } finally {
      setProcessing(false);
    }
  };

  if (b.status !== "aguardando_pagamento")
    return (
      <View style={{ flex: 1, backgroundColor: colors.surface }}>
        <Header title="Pagamento" />
        <View style={{ padding: spacing.xl, gap: spacing.lg }}>
          <Txt>Este pedido não está aguardando pagamento.</Txt>
          <Button title="Ver pedido" onPress={() => router.replace({ pathname: "/booking/[id]", params: { id: b.id } })} />
        </View>
      </View>
    );

  return (
    <View style={{ flex: 1, backgroundColor: colors.surface }}>
      <Header title="Pagamento" subtitle="Ambiente de simulação" />
      <KeyboardAwareScrollView bottomOffset={110} keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: spacing.lg, gap: spacing.lg, paddingBottom: 150 }}>
        <SimBanner />
        <Card testID="checkout-summary" style={{ gap: spacing.sm }}>
          <Txt variant="h2">{b.provider_name}</Txt>
          <Txt variant="caption">{CATEGORY_LABEL[b.category]} · {PRICING_LABEL[b.pricing_type]}{b.pricing_type === "hora" ? ` × ${b.hours}h` : ""}</Txt>
          <Divider />
          <Row style={{ justifyContent: "space-between" }}><Txt>Valor do serviço</Txt><Txt>{brl(b.value)}</Txt></Row>
          <Row style={{ justifyContent: "space-between" }}><Txt>Taxa de urgência</Txt><Txt>{brl(b.urgency_fee)}</Txt></Row>
          <Row style={{ justifyContent: "space-between" }}><Txt>Taxa Zelo</Txt><Txt>{brl(b.zelo_fee)}</Txt></Row>
          <Divider />
          <Row style={{ justifyContent: "space-between" }}><Txt variant="h2">Total</Txt><Txt testID="checkout-total" variant="h2" color="brandPrimary">{brl(b.total)}</Txt></Row>
        </Card>
        <Txt variant="h2">Forma de pagamento</Txt>
        {METHODS.map((m) => {
          const sel = method === m.id;
          return (
            <Pressable key={m.id} testID={`method-${m.id}`} onPress={() => { setMethod(m.id); setDeclined(null); setErrors({}); }} style={{ flexDirection: "row", alignItems: "center", gap: spacing.md, padding: spacing.lg, borderRadius: radius.lg, borderWidth: 2, borderColor: sel ? colors.brandPrimary : colors.border, backgroundColor: sel ? colors.brandTertiary : colors.card }}>
              <Icon name={m.icon} size={24} color={colors.brandPrimary} />
              <View style={{ flex: 1 }}>
                <Txt variant="bodyMedium">{m.label}</Txt>
                <Txt variant="caption">{m.id === "carteira" ? `Saldo: ${brl(user?.wallet_balance)}` : m.hint}</Txt>
              </View>
              <Icon name={sel ? "radio-button-on" : "radio-button-off"} size={22} color={colors.brandPrimary} />
            </Pressable>
          );
        })}
        {isCard ? (
          <Card testID="card-form" style={{ gap: spacing.md }}>
            <Field testID="card-number-input" label="Número do cartão" keyboardType="number-pad" value={card.number} onChangeText={(v) => setCard({ ...card, number: maskCard(v) })} placeholder="0000 0000 0000 0000" error={errors.number} right={brand ? <Txt testID="card-brand" variant="label" style={{ paddingRight: spacing.lg }} color="brandPrimary">{brand}</Txt> : null} />
            <Field testID="card-name-input" label="Nome impresso" autoCapitalize="characters" value={card.name} onChangeText={(v) => setCard({ ...card, name: v })} error={errors.name} />
            <Row style={{ alignItems: "flex-start" }}>
              <View style={{ flex: 1 }}><Field testID="card-expiry-input" label="Validade" keyboardType="number-pad" placeholder="MM/AA" value={card.expiry} onChangeText={(v) => setCard({ ...card, expiry: maskExpiry(v) })} error={errors.expiry} /></View>
              <View style={{ flex: 1 }}><Field testID="card-cvv-input" label="CVV" keyboardType="number-pad" secureTextEntry maxLength={4} value={card.cvv} onChangeText={(v) => setCard({ ...card, cvv: onlyDigits(v) })} error={errors.cvv} /></View>
            </Row>
            {method === "credito" ? (
              <>
                <Txt variant="label">Parcelas</Txt>
                <ChipWrap>
                  {[1, 2, 3, 4, 5, 6].map((n) => (
                    <Chip key={n} testID={`installments-${n}`} label={`${n}x ${brl(b.total / n)}`} selected={installments === n} onPress={() => setInstallments(n)} />
                  ))}
                </ChipWrap>
              </>
            ) : null}
            <Txt variant="caption">Teste: cartão terminado em 0000 é recusado. Qualquer outro é aprovado.</Txt>
          </Card>
        ) : method === "pix" ? (
          <Txt variant="caption">Ao tocar em Pagar, geramos o QR Code e o código copia e cola. A confirmação é automática.</Txt>
        ) : method === "boleto" ? (
          <Txt variant="caption">O boleto fica pendente e é confirmado automaticamente (simulação).</Txt>
        ) : null}
        {declined ? (
          <Card testID="payment-declined" style={{ backgroundColor: colors.errorSoft, borderColor: colors.error, gap: spacing.sm }}>
            <Row><Icon name="close-circle" size={22} color={colors.error} /><Txt variant="bodyMedium" color="error">Pagamento recusado</Txt></Row>
            <Txt>{declined}</Txt>
            <Txt variant="caption">Escolha outra forma de pagamento acima e tente de novo.</Txt>
          </Card>
        ) : null}
      </KeyboardAwareScrollView>
      <KeyboardStickyView offset={{ opened: insets.bottom }}>
        <View style={{ padding: spacing.lg, paddingBottom: insets.bottom + spacing.lg, backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.divider }}>
          <Button testID="pay-button" icon="lock-closed" title={`Pagar ${brl(b.total)}`} onPress={pay} />
        </View>
      </KeyboardStickyView>
      <Modal visible={processing} transparent animationType="fade">
        <View testID="payment-processing" style={{ flex: 1, backgroundColor: colors.scrim, alignItems: "center", justifyContent: "center" }}>
          <View style={{ backgroundColor: colors.surface, padding: spacing.xxl, borderRadius: radius.lg, alignItems: "center", gap: spacing.lg }}>
            <ActivityIndicator size="large" color={colors.brandPrimary} />
            <Txt variant="h2">Processando pagamento...</Txt>
          </View>
        </View>
      </Modal>
    </View>
  );
}
