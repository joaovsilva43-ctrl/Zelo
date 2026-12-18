import { useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, View } from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Logo } from "@/src/components/Logo";
import { Button, Card, Field, Header, PasswordField, Txt } from "@/src/components/ui";
import { errMsg } from "@/src/services/api";
import { useAuth } from "@/src/services/auth";
import { isEmail } from "@/src/services/format";
import { spacing, useTheme } from "@/src/theme";

const DEMO = [
  { label: "Contratante", email: "contratante@zelo.com" },
  { label: "Prestador", email: "prestador@zelo.com" },
  { label: "Admin", email: "admin@zelo.com" },
];

export default function Login() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const { login } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<{ email?: string; password?: string; form?: string }>({});
  const [loading, setLoading] = useState(false);

  const submit = async (e = email, p = password) => {
    const errs: typeof errors = {};
    if (!isEmail(e)) errs.email = "Digite um e-mail válido (ex.: nome@gmail.com).";
    if (p.length < 8) errs.password = "A senha tem pelo menos 8 caracteres.";
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setLoading(true);
    try {
      await login(e.trim(), p);
      router.replace("/(tabs)");
    } catch (err) {
      setErrors({ form: errMsg(err) });
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.surface }}>
      <Header title="Entrar" />
      <KeyboardAwareScrollView bottomOffset={24} contentContainerStyle={{ padding: spacing.xl, gap: spacing.lg, paddingBottom: insets.bottom + spacing.xl }} keyboardShouldPersistTaps="handled">
        <Logo size={36} />
        <Txt variant="title">Que bom te ver!</Txt>
        <Field testID="login-email-input" label="E-mail" placeholder="nome@gmail.com" autoCapitalize="none" keyboardType="email-address" autoComplete="email" value={email} onChangeText={setEmail} error={errors.email} />
        <PasswordField testID="login-password-input" label="Senha" placeholder="Mínimo 8 caracteres" value={password} onChangeText={setPassword} error={errors.password} onSubmitEditing={() => submit()} />
        <Pressable testID="forgot-password-link" onPress={() => router.push("/forgot")} hitSlop={8}>
          <Txt variant="label" color="brandPrimary">
            Esqueci minha senha
          </Txt>
        </Pressable>
        {errors.form ? (
          <Txt testID="login-error" color="error">
            {errors.form}
          </Txt>
        ) : null}
        <Button testID="login-submit-button" title="Entrar" loading={loading} onPress={() => submit()} />
        <Button testID="login-register-link" variant="ghost" title="Não tenho conta — criar agora" onPress={() => router.replace("/register")} />
        <Card style={{ gap: spacing.sm }}>
          <Txt variant="label">Contas de demonstração (senha Zelo@2026)</Txt>
          <View style={{ flexDirection: "row", gap: spacing.sm, flexWrap: "wrap" }}>
            {DEMO.map((d) => (
              <Button
                key={d.email}
                testID={`demo-login-${d.label.toLowerCase()}`}
                small
                variant="secondary"
                title={d.label}
                onPress={() => {
                  setEmail(d.email);
                  setPassword("Zelo@2026");
                  submit(d.email, "Zelo@2026");
                }}
              />
            ))}
          </View>
        </Card>
      </KeyboardAwareScrollView>
    </View>
  );
}
