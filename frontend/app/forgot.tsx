import { useRouter } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useToast } from "@/src/components/toast";
import { Button, Card, Field, Header, PasswordField, Row, Icon, Txt } from "@/src/components/ui";
import { api, errMsg } from "@/src/services/api";
import { isEmail } from "@/src/services/format";
import { spacing, useTheme } from "@/src/theme";

// Fluxo SIMULADO por e-mail: o "e-mail" aparece na tela. Integração futura: envio real (ex.: Resend).
export default function Forgot() {
  const router = useRouter();
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState<{ to: string; code: string | null } | null>(null);
  const [code, setCode] = useState("");
  const [pw, setPw] = useState("");
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(false);

  const request = async () => {
    if (!isEmail(email)) return setErr("Digite um e-mail válido.");
    setErr("");
    setLoading(true);
    try {
      const r = await api("/auth/forgot", { body: { email } });
      setSent(r.simulated_email);
    } catch (e) {
      setErr(errMsg(e));
    } finally {
      setLoading(false);
    }
  };
  const confirm = async () => {
    if (pw.length < 8) return setErr("A nova senha precisa ter 8 caracteres ou mais.");
    setLoading(true);
    try {
      await api("/auth/reset", { body: { email, code, new_password: pw } });
      toast.show("Senha alterada! Entre com a nova senha.", "success");
      router.replace("/login");
    } catch (e) {
      setErr(errMsg(e));
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.surface }}>
      <Header title="Esqueci minha senha" />
      <KeyboardAwareScrollView bottomOffset={24} contentContainerStyle={{ padding: spacing.xl, gap: spacing.lg, paddingBottom: insets.bottom + spacing.xl }} keyboardShouldPersistTaps="handled">
        {!sent ? (
          <>
            <Txt>Digite seu e-mail. Vamos enviar um código para criar uma nova senha.</Txt>
            <Field testID="forgot-email-input" label="E-mail" autoCapitalize="none" keyboardType="email-address" value={email} onChangeText={setEmail} placeholder="nome@gmail.com" />
            {err ? <Txt color="error">{err}</Txt> : null}
            <Button testID="forgot-send-button" title="Enviar código" loading={loading} onPress={request} />
          </>
        ) : (
          <>
            <Card testID="simulated-email-card" style={{ gap: spacing.sm, backgroundColor: colors.brandTertiary }}>
              <Row>
                <Icon name="mail-outline" size={18} color={colors.onBrandTertiary} />
                <Txt variant="label">E-mail simulado para {sent.to}</Txt>
              </Row>
              {sent.code ? (
                <Txt variant="title" testID="simulated-reset-code">
                  Código: {sent.code}
                </Txt>
              ) : (
                <Txt>Nenhuma conta com este e-mail.</Txt>
              )}
            </Card>
            <Field testID="reset-code-input" label="Código" keyboardType="number-pad" maxLength={6} value={code} onChangeText={setCode} />
            <PasswordField testID="reset-password-input" label="Nova senha" value={pw} onChangeText={setPw} placeholder="Mínimo 8 caracteres" />
            {err ? <Txt color="error">{err}</Txt> : null}
            <Button testID="reset-confirm-button" title="Salvar nova senha" loading={loading} onPress={confirm} />
          </>
        )}
      </KeyboardAwareScrollView>
    </View>
  );
}
