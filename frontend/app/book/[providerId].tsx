import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { View } from "react-native";
import { KeyboardAwareScrollView, KeyboardStickyView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Avatar } from "@/src/components/Avatar";
import { useToast } from "@/src/components/toast";
import { Button, Card, Chip, ChipRow, ChipWrap, Divider, ErrorState, Field, Header, Icon, ListSkeleton, Row, Segmented, Sheet, Txt } from "@/src/components/ui";
import { api, errMsg } from "@/src/services/api";
import { useAuth } from "@/src/services/auth";
import { brl, PRICING_LABEL, PRICING_SUFFIX, SHIFT_LABEL, WEEKDAYS } from "@/src/services/format";
import { useApi } from "@/src/services/hooks";
import { spacing, useTheme } from "@/src/theme";

const ZELO_FEE = 0.08; // espelha backend/revenue.py
const ORDER = ["empreitada", "hora", "turno"];
const isoDate = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const currentShift = () => {
  const h = new Date().getHours();
  return h < 12 ? "manha" : h < 18 ? "tarde" : "noite";
};

export default function Book() {
  const { providerId, urgent } = useLocalSearchParams<{ providerId: string; urgent?: string }>();
  const isUrgent = urgent === "1";
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const toast = useToast();
  const { user } = useAuth();
  const q = useApi<any>(`/providers/${providerId}`);
  const p = q.data;
  const days = useMemo(() => Array.from({ length: 14 }).map((_, i) => { const d = new Date(); d.setDate(d.getDate() + i); return d; }), []);
  const [type, setType] = useState<string>("");
  const [hours, setHours] = useState(4);
  const [date, setDate] = useState(isoDate(days[0]));
  const [shift, setShift] = useState(currentShift());
  const [cep, setCep] = useState("");
const [cepOk, setCepOk] = useState(false);
const [cepLoading, setCepLoading] = useState(false);
const [street, setStreet] = useState("");
const [number, setNumber] = useState("");
const [district, setDistrict] = useState("");
const [city, setCity] = useState("");
  const [notes, setNotes] = useState("");
  const [recurring, setRecurring] = useState("nao");
  const [recDays, setRecDays] = useState<number[]>([]);
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(false);
  const [warning, setWarning] = useState<any>(null);
  const onCep = async (txt: string) => {
  const digits = txt.replace(/\D/g, "").slice(0, 8);
  setCep(digits.length > 5 ? `${digits.slice(0, 5)}-${digits.slice(5)}` : digits);
  setCepOk(false);
  if (digits.length < 8) return;
  setCepLoading(true);
  try {
    const r = await fetch(`https://viacep.com.br/ws/${digits}/json/`);
    const d = await r.json();
    if (d.erro) { setErr("CEP não encontrado."); return; }
    setStreet(d.logradouro || "");
    setDistrict(d.bairro || "");
    setCity(d.localidade || "");
    setCepOk(true);
    setErr("");
  } catch {
    setErr("Não foi possível buscar o CEP. Tente de novo.");
  } finally {
    setCepLoading(false);
  }
};

  useEffect(() => {
    if (p && !type) {
      const types = ORDER.filter((t) => p.pricing.some((x: any) => x.type === t));
      setType(isUrgent && types.includes("turno") ? "turno" : types[0]);
    }
  }, [p, type, isUrgent]);

  if (q.isLoading) return <View style={{ flex: 1, backgroundColor: colors.surface }}><Header title="Contratar" /><ListSkeleton rows={3} /></View>;
  if (q.isError) return <View style={{ flex: 1, backgroundColor: colors.surface }}><Header title="Contratar" /><ErrorState message={(q.error as Error).message} onRetry={q.refetch} /></View>;

  const item = p.pricing.find((x: any) => x.type === type);
  const value = item ? item.value * (type === "hora" ? hours : 1) : 0;
  const urgencyFee = isUrgent ? p.urgency_fee : 0;
  const zeloFee = Math.round(value * ZELO_FEE * 100) / 100;
  const total = value + urgencyFee + zeloFee;
  const weekday = (new Date(date + "T12:00:00").getDay() + 6) % 7;
  const available: string[] = p.shifts[String(weekday)] || [];

  const submit = async () => {
    setErr("");
   if (!cepOk) return setErr("Informe um CEP válido do local do serviço.");
if (street.trim().length < 3) return setErr("Informe a rua.");
if (!number.trim()) return setErr("Informe o número.");
const address = `${street.trim()}, ${number.trim()} - ${district.trim() || "Centro"}, ${city.trim()} - CEP ${cep}`;
    if (!isUrgent && !available.includes(shift)) return setErr("Escolha um turno disponível nesse dia.");
    if (recurring === "sim" && !recDays.length) return setErr("Escolha os dias da semana da recorrência.");
    setLoading(true);
    try {
      const b = await api("/bookings", {
        body: { provider_id: p.id, pricing_type: type, hours, date: isUrgent ? isoDate(new Date()) : date, shift: isUrgent ? currentShift() : shift, address, notes, urgent: isUrgent, recurring_days: recurring === "sim" ? recDays : [] },
      });
      if (b.labor_warning) setWarning(b);
      else go(b);
    } catch (e) {
      setErr(errMsg(e));
    } finally {
      setLoading(false);
    }
  };
  const go = (b: any) => {
    setWarning(null);
    if (b.urgent) router.replace({ pathname: "/urgent/[bookingId]", params: { bookingId: b.id } });
    else {
      toast.show("Pedido criado! Agora é só pagar.", "success");
      router.replace({ pathname: "/checkout/[bookingId]", params: { bookingId: b.id } });
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.surface }}>
      <Header title={isUrgent ? "Chamar agora" : "Contratar"} subtitle={p.name} />
      <KeyboardAwareScrollView bottomOffset={110} keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: spacing.lg, gap: spacing.lg, paddingBottom: 150 }}>
        <Row gap={spacing.md}>
          <Avatar name={p.name} path={p.photo_path} size={48} verified={p.verified} />
          <View style={{ flex: 1 }}>
            <Txt variant="bodyMedium">{p.name}</Txt>
            {isUrgent ? <Txt variant="caption">Responde em ~{p.avg_response_min} min · ela tem 60s para aceitar</Txt> : <Txt variant="caption">{p.neighborhood}</Txt>}
          </View>
        </Row>
        <Txt variant="label">Tipo de cobrança</Txt>
        <ChipWrap>
          {ORDER.filter((t) => p.pricing.some((x: any) => x.type === t)).map((t) => {
            const v = p.pricing.find((x: any) => x.type === t).value;
            return <Chip key={t} testID={`book-type-${t}`} label={`${PRICING_LABEL[t]} · ${brl(v)}${PRICING_SUFFIX[t]}`} selected={type === t} onPress={() => setType(t)} />;
          })}
        </ChipWrap>
        {type === "hora" ? (
          <Row>
            <Txt variant="label" style={{ flex: 1 }}>Quantas horas?</Txt>
            <Button testID="hours-minus" small variant="secondary" title="−" onPress={() => setHours(Math.max(1, hours - 1))} />
            <Txt testID="hours-value" variant="h2" style={{ width: 40, textAlign: "center" }}>{hours}</Txt>
            <Button testID="hours-plus" small variant="secondary" title="+" onPress={() => setHours(Math.min(12, hours + 1))} />
          </Row>
        ) : null}
        {!isUrgent ? (
          <>
            <Txt variant="label">Dia</Txt>
            <View style={{ marginHorizontal: -spacing.lg }}>
              <ChipRow>
                {days.map((d) => (
                  <Chip key={isoDate(d)} testID={`book-date-${isoDate(d)}`} label={`${WEEKDAYS[(d.getDay() + 6) % 7]} ${d.getDate()}`} selected={date === isoDate(d)} onPress={() => setDate(isoDate(d))} />
                ))}
              </ChipRow>
            </View>
            <Txt variant="label">Turno</Txt>
            <ChipWrap>
              {["manha", "tarde", "noite"].map((s) => (
                <Chip key={s} testID={`book-shift-${s}`} label={SHIFT_LABEL[s] + (available.includes(s) ? "" : " (indisponível)")} disabled={!available.includes(s)} selected={shift === s && available.includes(s)} onPress={() => setShift(s)} />
              ))}
            </ChipWrap>
          </>
        ) : (
          <Card style={{ backgroundColor: colors.warningSoft, borderColor: colors.warning }}>
            <Row><Icon name="flash" size={18} color={colors.warning} /><Txt style={{ flex: 1 }}>Para hoje, turno da {SHIFT_LABEL[currentShift()].toLowerCase()}. Taxa de urgência {brl(p.urgency_fee)}.</Txt></Row>
          </Card>
        )}
        <Field testID="book-cep-input" label="CEP do serviço" value={cep} onChangeText={onCep} placeholder="00000-000" />
{cepLoading ? <Txt variant="caption">Buscando endereço...</Txt> : null}
<Field testID="book-street-input" label="Rua" value={street} onChangeText={setStreet} placeholder="Rua" />
<Field testID="book-number-input" label="Número" value={number} onChangeText={setNumber} placeholder="Ex.: 120 (ou S/N)" />
<Field testID="book-district-input" label="Bairro" value={district} onChangeText={setDistrict} placeholder="Bairro" />
<Field testID="book-city-input" label="Cidade" value={city} onChangeText={setCity} placeholder="Cidade" />
        <Field testID="book-notes-input" label="Recados (opcional)" value={notes} onChangeText={setNotes} multiline placeholder="Ex.: 2 crianças, 3 e 6 anos" />
        {!isUrgent ? (
          <View style={{ gap: spacing.sm }}>
            <Txt variant="label">Repetir toda semana?</Txt>
            <Segmented testID="book-recurring" value={recurring} onChange={setRecurring} options={[{ id: "nao", label: "Não" }, { id: "sim", label: "Sim, recorrente" }]} />
            {recurring === "sim" ? (
              <ChipWrap>
                {WEEKDAYS.map((w, i) => (
                  <Chip key={w} testID={`book-recday-${i}`} label={w} selected={recDays.includes(i)} onPress={() => setRecDays(recDays.includes(i) ? recDays.filter((x) => x !== i) : [...recDays, i])} />
                ))}
              </ChipWrap>
            ) : null}
            {recDays.length > 2 && recurring === "sim" ? (
              <Txt testID="labor-inline-warning" variant="caption" color="warning">Atenção: mais de 2 dias por semana na mesma casa pode gerar vínculo trabalhista.</Txt>
            ) : null}
          </View>
        ) : null}
        <Card testID="book-summary" style={{ gap: spacing.sm }}>
          <Row style={{ justifyContent: "space-between" }}><Txt>{PRICING_LABEL[type]}{type === "hora" ? ` × ${hours}h` : ""}</Txt><Txt>{brl(value)}</Txt></Row>
          {isUrgent ? <Row style={{ justifyContent: "space-between" }}><Txt>Taxa de urgência</Txt><Txt>{brl(urgencyFee)}</Txt></Row> : null}
          <Row style={{ justifyContent: "space-between" }}><Txt>Taxa Zelo (8%)</Txt><Txt>{brl(zeloFee)}</Txt></Row>
          <Divider />
          <Row style={{ justifyContent: "space-between" }}><Txt variant="h2">Total</Txt><Txt testID="book-total" variant="h2">{brl(total)}</Txt></Row>
        </Card>
        {err ? <Txt testID="book-error" color="error">{err}</Txt> : null}
      </KeyboardAwareScrollView>
      <KeyboardStickyView offset={{ opened: insets.bottom }}>
        <View style={{ padding: spacing.lg, paddingBottom: insets.bottom + spacing.lg, backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.divider }}>
          <Button testID="book-submit-button" variant={isUrgent ? "warning" : "primary"} icon={isUrgent ? "flash" : "arrow-forward"} title={isUrgent ? "Enviar chamado urgente" : "Continuar para pagamento"} loading={loading} onPress={submit} />
        </View>
      </KeyboardStickyView>
      <Sheet testID="labor-warning-sheet" visible={!!warning} onClose={() => go(warning)} title="Atenção ao vínculo trabalhista">
        <Txt>O mesmo prestador atendendo mais de 2 dias por semana na mesma casa pode caracterizar vínculo empregatício (Lei Complementar 150/2015). O Zelo intermedia, não emprega.</Txt>
        <Button testID="labor-warning-continue" title="Entendi, continuar" onPress={() => go(warning)} />
      </Sheet>
    </View>
  );
}
