import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, View } from "react-native";
import { KeyboardAwareScrollView, KeyboardStickyView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Animated, { FadeInRight } from "react-native-reanimated";

import { pricingErrors, PriceItem, PricingEditor, ShiftsEditor } from "@/src/components/Editors";
import { PhotoPicker } from "@/src/components/PhotoPicker";
import { CepField } from "@/src/components/CepField";
import { CepAddress } from "@/src/services/cep";
import { useToast } from "@/src/components/toast";
import { Button, Card, Chip, ChipWrap, Field, Header, Icon, MoneyInput, PasswordField, ProgressBar, Row, Txt } from "@/src/components/ui";
import { api, errMsg } from "@/src/services/api";
import { useAuth } from "@/src/services/auth";
import { AGES, CATEGORY_PLURAL, isEmail, passwordStrength } from "@/src/services/format";
import { storage } from "@/src/utils/storage";
import { radius, spacing, useTheme } from "@/src/theme";

const DRAFT_KEY = "register_draft";
const SERVICES: Record<string, string[]> = {
  baba: ["Babá", "Recém-nascidos", "Acompanhamento escolar", "Pernoite", "Crianças com TEA"],
  cuidador: ["Cuidador de idosos", "Medicação", "Mobilidade", "Pós-operatório", "Companhia"],
  diarista: ["Faxina completa", "Passar roupa", "Organização", "Faxina pesada", "Pós-obra"],
  outros: ["Jardinagem", "Pequenos reparos", "Passeador de pets", "Cozinha"],
};
const STEPS = {
  contratante: ["perfil", "conta", "foto"],
  prestador: ["perfil", "conta", "foto", "servicos", "agenda", "lgpd"],
};
const TITLES: Record<string, string> = { perfil: "Como você vai usar o Zelo?", conta: "Seus dados", foto: "Sua foto", servicos: "Seus serviços", agenda: "Horários e preços", lgpd: "Antecedentes e privacidade" };

type Draft = {
  role: "contratante" | "prestador" | "";
  name: string;
  email: string;
  cep: string;
  street: string;
  number: string;
  state: string;
  city: string;
  neighborhood: string;
  category: string;
  services: string[];
  experience_years: string;
  experience_desc: string;
  bio: string;
  ages: string[];
  shifts: Record<string, string[]>;
  pricing: PriceItem[];
  disponivel_urgencia: boolean;
  urgency_fee: number | null;
};
const EMPTY: Draft = { role: "", name: "", email: "", cep: "", street: "", number: "", state: "", city: "", neighborhood: "", category: "baba", services: [], experience_years: "", experience_desc: "", bio: "", ages: [], shifts: {}, pricing: [{ type: "turno", value: null }], disponivel_urgencia: false, urgency_fee: 25 };

export default function Register() {
  const router = useRouter();
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const { user, register, setMe } = useAuth();
  const { resume } = useLocalSearchParams<{ resume?: string }>();
  const [d, setD] = useState<Draft>(EMPTY);
  const [step, setStep] = useState(0);
  const [password, setPassword] = useState("");
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(false);
  const [consent, setConsent] = useState(false);
  const [certificate, setCertificate] = useState<string | null>(null);

  const onCepFound = (a: CepAddress) =>
    setD((p) => ({
      ...p,
      street: a.street || p.street,
      neighborhood: a.neighborhood || p.neighborhood,
      city: a.city || p.city,
      state: a.state || p.state,
    }));

  // Rascunho salvo localmente (nunca a senha) — útil com internet fraca.
  useEffect(() => {
    (async () => {
      const raw = await storage.getItem<string | null>(DRAFT_KEY, null);
      let draft = EMPTY;
      if (raw) {
        try {
          draft = { ...EMPTY, ...JSON.parse(raw) };
        } catch {}
      }
      if (resume && user) {
        draft = { ...draft, role: user.role as any, name: user.name, email: user.email };
        setStep(2);
      }
      setD(draft);
    })();
  }, [resume, user]);
  useEffect(() => {
    storage.setItem(DRAFT_KEY, JSON.stringify(d));
  }, [d]);

  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((x) => ({ ...x, [k]: v }));
  const toggle = (k: "services" | "ages", v: string) => set(k, d[k].includes(v) ? d[k].filter((x) => x !== v) : [...d[k], v]);
  const steps = d.role ? STEPS[d.role] : ["perfil"];
  const key = steps[step];
  const strength = passwordStrength(password);

  const finish = async () => {
    await storage.removeItem(DRAFT_KEY);
    toast.show(d.role === "prestador" ? "Cadastro enviado para análise!" : "Conta criada! Bem-vindo(a) ao Zelo.", "success");
    router.replace("/(tabs)");
  };

  const next = async () => {
    setErr("");
    try {
      if (key === "perfil" && !d.role) return setErr("Escolha uma opção.");
      if (key === "conta") {
        if (user) return setStep(step + 1);
        if (d.name.trim().length < 2) return setErr("Digite seu nome.");
        if (!isEmail(d.email)) return setErr("Digite um e-mail válido (ex.: nome@gmail.com).");
        if (password.length < 8) return setErr("A senha precisa ter pelo menos 8 caracteres.");
        if (d.cep.replace(/\D/g, "").length !== 8) return setErr("Informe o CEP completo (8 números).");
        if (d.street.trim().length < 3) return setErr("Informe a rua.");
        if (!d.number.trim()) return setErr("Informe o número (ou S/N).");
        if (!d.city.trim()) return setErr("Informe sua cidade.");
        setLoading(true);
        await register({ email: d.email.trim(), password, role: d.role, name: d.name.trim(), city: d.city.trim(), neighborhood: d.neighborhood.trim() || "Centro" });
      }
      if (key === "foto" && d.role === "contratante") return finish();
      if (key === "servicos") {
        if (!d.services.length) return setErr("Escolha pelo menos um serviço.");
        const y = parseInt(d.experience_years || "0", 10);
        if (isNaN(y) || y < 0 || y > 60) return setErr("Tempo de experiência inválido.");
        if (d.category === "baba" && !d.ages.length) return setErr("Escolha as idades que você atende.");
        if (d.category === "baba" && !d.pricing.some((p) => p.type === "turno")) set("pricing", [...d.pricing, { type: "turno", value: null }]);
      }
      if (key === "agenda") {
        if (!Object.values(d.shifts).some((v) => v.length)) return setErr("Marque pelo menos um turno disponível.");
        const pe = pricingErrors(d.pricing, d.category);
        if (pe) return setErr(pe);
        setLoading(true);
        setMe(
          await api("/providers/me", {
            method: "PUT",
            body: {
              category: d.category, services: d.services, city: d.city, neighborhood: d.neighborhood.trim() || "Centro", bio: d.bio,
              experience_years: parseInt(d.experience_years || "0", 10), experience_desc: d.experience_desc, ages: d.ages,
              shifts: d.shifts, pricing: d.pricing, disponivel_urgencia: d.disponivel_urgencia, urgency_fee: d.urgency_fee ?? 0,
            },
          }),
        );
      }
      if (key === "lgpd") {
        if (!consent) return setErr("Para enviar a certidão, aceite o termo de privacidade.");
        if (!certificate) return setErr("Anexe a certidão de antecedentes.");
        setLoading(true);
        setMe(await api("/providers/me/certificate", { body: { lgpd_consent: true, file_name: certificate } }));
        return finish();
      }
      setStep(step + 1);
    } catch (e) {
      setErr(errMsg(e));
    } finally {
      setLoading(false);
    }
  };

  const back = () => (step === 0 || (user && step <= 2 && !resume) ? router.back() : setStep(step - 1));

  return (
    <View style={{ flex: 1, backgroundColor: colors.surface }}>
      <Header title={TITLES[key]} subtitle={`Passo ${step + 1} de ${steps.length}`} back={false} right={<Button testID="register-close" small variant="ghost" title={step === 0 ? "Fechar" : "Voltar"} onPress={back} />} />
      <View style={{ paddingHorizontal: spacing.xl, paddingTop: spacing.md }}>
        <ProgressBar testID="register-progress" value={(step + 1) / steps.length} />
      </View>
      <KeyboardAwareScrollView bottomOffset={100} keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: spacing.xl, gap: spacing.lg, paddingBottom: 140 }}>
        <Animated.View key={key} entering={FadeInRight.duration(250)} style={{ gap: spacing.lg }}>
          {key === "perfil" && (
            <>
              {[
                { id: "contratante", icon: "home-outline", title: "Quero contratar", text: "Sou família e procuro babá, cuidador ou diarista." },
                { id: "prestador", icon: "briefcase-outline", title: "Quero trabalhar", text: "Ofereço meus serviços para famílias." },
              ].map((o) => (
                <Card key={o.id} testID={`role-${o.id}`} onPress={() => set("role", o.id as any)} style={{ borderWidth: 2, borderColor: d.role === o.id ? colors.brandPrimary : colors.border }}>
                  <Row gap={spacing.lg}>
                    <View style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: colors.brandTertiary, alignItems: "center", justifyContent: "center" }}>
                      <Icon name={o.icon as any} size={26} color={colors.onBrandTertiary} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Txt variant="h2">{o.title}</Txt>
                      <Txt variant="caption">{o.text}</Txt>
                    </View>
                    <Icon name={d.role === o.id ? "radio-button-on" : "radio-button-off"} size={24} color={colors.brandPrimary} />
                  </Row>
                </Card>
              ))}
              <Txt variant="caption">O Zelo intermedia o contato. Não somos empregadores dos prestadores.</Txt>
            </>
          )}
          {key === "conta" && (
            <>
              <Field testID="register-name-input" label="Nome completo" value={d.name} onChangeText={(v) => set("name", v)} editable={!user} />
              <Field testID="register-email-input" label="E-mail (Gmail)" autoCapitalize="none" keyboardType="email-address" placeholder="nome@gmail.com" value={d.email} onChangeText={(v) => set("email", v)} editable={!user} error={d.email && !isEmail(d.email) ? "E-mail inválido" : null} />
              {!user ? (
                <View style={{ gap: spacing.sm }}>
                  <PasswordField testID="register-password-input" label="Senha" placeholder="Mínimo 8 caracteres" value={password} onChangeText={setPassword} />
                  <Row testID="password-strength">
                    {[1, 2, 3].map((i) => (
                      <View key={i} style={{ flex: 1, height: 6, borderRadius: 3, backgroundColor: strength.score >= i ? [colors.error, colors.warning, colors.success][strength.score - 1] : colors.surfaceTertiary }} />
                    ))}
                    <Txt variant="caption" style={{ width: 84, textAlign: "right" }}>
                      {password ? strength.label : ""}
                    </Txt>
                  </Row>
                </View>
              ) : null}
              <CepField value={d.cep} onChange={(v) => set("cep", v)} onFound={onCepFound} />
              <Field testID="register-street-input" label="Rua" value={d.street} onChangeText={(v) => set("street", v)} placeholder="Rua" />
              <Field testID="register-number-input" label="Número" value={d.number} onChangeText={(v) => set("number", v)} placeholder="Ex.: 120 (ou S/N)" />
              <Field testID="register-neighborhood-input" label="Bairro" value={d.neighborhood} onChangeText={(v) => set("neighborhood", v)} placeholder="Bairro" />
              <Field testID="register-city-input" label="Cidade" value={d.city} onChangeText={(v) => set("city", v)} placeholder="Cidade" />
            </>
          )}
          {key === "foto" && (
            <>
              <Txt>{d.role === "prestador" ? "Uma foto sua, de rosto, passa confiança para as famílias." : "Opcional. Você pode pular e adicionar depois."}</Txt>
              <PhotoPicker name={user?.name || d.name} path={user?.photo_path ?? null} onChange={setMe} recommended={d.role === "prestador"} />
            </>
          )}
          {key === "servicos" && (
            <>
              <Txt variant="label">Categoria principal</Txt>
              <ChipWrap>
                {Object.keys(SERVICES).map((c) => (
                  <Chip key={c} testID={`category-${c}`} label={CATEGORY_PLURAL[c]} selected={d.category === c} onPress={() => setD((x) => ({ ...x, category: c, services: [], pricing: c === "baba" ? [{ type: "turno", value: null }] : [{ type: "empreitada", value: null }] }))} />
                ))}
              </ChipWrap>
              <Txt variant="label">Serviços que você oferece</Txt>
              <ChipWrap>
                {SERVICES[d.category].map((s) => (
                  <Chip key={s} testID={`service-${s}`} label={s} selected={d.services.includes(s)} onPress={() => toggle("services", s)} />
                ))}
              </ChipWrap>
              {d.category === "baba" ? (
                <>
                  <Txt variant="label">Idades que você atende</Txt>
                  <ChipWrap>
                    {AGES.map((a) => (
                      <Chip key={a.id} testID={`age-${a.id}`} label={a.label} selected={d.ages.includes(a.id)} onPress={() => toggle("ages", a.id)} />
                    ))}
                  </ChipWrap>
                </>
              ) : null}
              <Field testID="experience-years-input" label="Tempo de experiência (anos)" keyboardType="number-pad" maxLength={2} value={d.experience_years} onChangeText={(v) => set("experience_years", v.replace(/\D/g, ""))} />
              <Field testID="experience-desc-input" label="Conte sua experiência" multiline value={d.experience_desc} onChangeText={(v) => set("experience_desc", v)} placeholder="Ex.: Cuidei de 2 irmãos por 3 anos..." />
              <Field testID="bio-input" label="Apresentação curta" multiline value={d.bio} onChangeText={(v) => set("bio", v)} placeholder="Ex.: Sou calma, pontual e adoro crianças." />
            </>
          )}
          {key === "agenda" && (
            <>
              <Txt variant="label">Quando você pode trabalhar?</Txt>
              <ShiftsEditor value={d.shifts} onChange={(v) => set("shifts", v)} />
              <Txt variant="label">Como você cobra?</Txt>
              <PricingEditor items={d.pricing} onChange={(v) => set("pricing", v)} category={d.category} />
              {d.category === "baba" ? (
                <Card style={{ gap: spacing.md }}>
                  <Pressable testID="urgency-toggle" onPress={() => set("disponivel_urgencia", !d.disponivel_urgencia)} style={{ flexDirection: "row", alignItems: "center", gap: spacing.md }}>
                    <Icon name={d.disponivel_urgencia ? "toggle" : "toggle-outline"} size={36} color={d.disponivel_urgencia ? colors.brandPrimary : colors.muted} />
                    <View style={{ flex: 1 }}>
                      <Txt variant="bodyMedium">Atendo urgência</Txt>
                      <Txt variant="caption">Você recebe chamados “Chamar agora” e responde em até 60s.</Txt>
                    </View>
                  </Pressable>
                  {d.disponivel_urgencia ? <MoneyInput testID="urgency-fee-input" label="Taxa de urgência" value={d.urgency_fee} onChange={(v) => set("urgency_fee", v)} /> : null}
                </Card>
              ) : null}
            </>
          )}
          {key === "lgpd" && (
            <>
              <Card testID="lgpd-card" style={{ gap: spacing.md }}>
                <Row>
                  <Icon name="lock-closed-outline" size={20} color={colors.brandPrimary} />
                  <Txt variant="h2">Seus dados, com cuidado (LGPD)</Txt>
                </Row>
                <Txt>• Quem vê a certidão: só a equipe de verificação do Zelo.</Txt>
                <Txt>• O que as famílias veem: apenas o selo “Certidão apresentada em dd/mm/aaaa”. Nunca o documento.</Txt>
                <Txt>• Por quanto tempo: guardamos por até 12 meses ou até você pedir a exclusão.</Txt>
                <Txt>• Para quê: aumentar a confiança. O selo não garante segurança total.</Txt>
              </Card>
              <Pressable testID="lgpd-consent-checkbox" onPress={() => setConsent(!consent)} style={{ flexDirection: "row", gap: spacing.md, alignItems: "center" }}>
                <Icon name={consent ? "checkbox" : "square-outline"} size={28} color={colors.brandPrimary} />
                <Txt style={{ flex: 1 }}>Li e concordo com o uso da minha certidão como explicado acima.</Txt>
              </Pressable>
              <Card style={{ gap: spacing.sm, borderStyle: "dashed", borderColor: colors.borderStrong, borderRadius: radius.lg }}>
                <Txt variant="bodyMedium">Certidão de antecedentes criminais</Txt>
                <Txt variant="caption">Simulação: nenhum documento real é enviado.</Txt>
                <Button testID="attach-certificate-button" small variant={certificate ? "secondary" : "outline"} icon={certificate ? "checkmark-circle" : "attach"} title={certificate ? certificate : "Anexar certidão (simulado)"} onPress={() => setCertificate("certidao-antecedentes.pdf")} />
              </Card>
            </>
          )}
          {err ? (
            <Txt testID="register-error" color="error">
              {err}
            </Txt>
          ) : null}
        </Animated.View>
      </KeyboardAwareScrollView>
      <KeyboardStickyView offset={{ opened: insets.bottom }}>
        <View style={{ padding: spacing.lg, paddingBottom: insets.bottom + spacing.lg, backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.divider }}>
          <Button
            testID="register-next-button"
            title={key === "lgpd" ? "Enviar cadastro" : key === "foto" && d.role === "contratante" ? (user?.photo_path ? "Concluir" : "Pular e concluir") : key === "conta" && !user ? "Criar conta" : "Continuar"}
            loading={loading}
            onPress={next}
          />
        </View>
      </KeyboardStickyView>
    </View>
  );
}