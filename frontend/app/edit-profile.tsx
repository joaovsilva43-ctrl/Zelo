import { useState } from "react";
import { View } from "react-native";
import { KeyboardAwareScrollView, KeyboardStickyView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { PhotoPicker } from "@/src/components/PhotoPicker";
import { useToast } from "@/src/components/toast";
import { Button, Field, Header, Row, Txt } from "@/src/components/ui";
import { api, errMsg } from "@/src/services/api";
import { useAuth } from "@/src/services/auth";
import { spacing, useTheme } from "@/src/theme";

export default function EditProfile() {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const toast = useToast();
  const { user, setMe } = useAuth();
  const [f, setF] = useState({
    name: user?.name ?? "",
    city: user?.city ?? "",
    neighborhood: user?.neighborhood ?? "",
    phone: user?.phone ?? "",
    sos_contact_name: user?.sos_contact?.name ?? "",
    sos_contact_phone: user?.sos_contact?.phone ?? "",
  });
  const [loading, setLoading] = useState(false);
  if (!user) return null;
  const set = (k: keyof typeof f) => (v: string) => setF({ ...f, [k]: v });
  const save = async () => {
    if (f.name.trim().length < 2) return toast.show("Digite seu nome.", "error");
    setLoading(true);
    try {
      setMe(await api("/me", { method: "PUT", body: f }));
      toast.show("Perfil salvo!", "success");
    } catch (e) {
      toast.show(errMsg(e), "error");
    } finally {
      setLoading(false);
    }
  };
  return (
    <View style={{ flex: 1, backgroundColor: colors.surface }}>
      <Header title="Editar perfil" />
      <KeyboardAwareScrollView bottomOffset={110} keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: spacing.xl, gap: spacing.lg, paddingBottom: 150 }}>
        <PhotoPicker name={user.name} path={user.photo_path} onChange={setMe} recommended={user.role === "prestador"} />
        <Field testID="edit-name-input" label="Nome" value={f.name} onChangeText={set("name")} />
        <Row style={{ alignItems: "flex-start" }}>
          <View style={{ flex: 1 }}><Field testID="edit-city-input" label="Cidade" value={f.city} onChangeText={set("city")} /></View>
          <View style={{ flex: 1 }}><Field testID="edit-neighborhood-input" label="Bairro" value={f.neighborhood} onChangeText={set("neighborhood")} /></View>
        </Row>
        <Field testID="edit-phone-input" label="Telefone" keyboardType="phone-pad" value={f.phone} onChangeText={set("phone")} />
        <Txt variant="h2">Contato de emergência (SOS)</Txt>
        <Txt variant="caption">Avisamos esta pessoa se você acionar o SOS durante um serviço.</Txt>
        <Field testID="edit-sos-name-input" label="Nome do contato" value={f.sos_contact_name} onChangeText={set("sos_contact_name")} />
        <Field testID="edit-sos-phone-input" label="Telefone do contato" keyboardType="phone-pad" value={f.sos_contact_phone} onChangeText={set("sos_contact_phone")} />
      </KeyboardAwareScrollView>
      <KeyboardStickyView offset={{ opened: insets.bottom }}>
        <View style={{ padding: spacing.lg, paddingBottom: insets.bottom + spacing.lg, backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.divider }}>
          <Button testID="edit-save-button" title="Salvar" loading={loading} onPress={save} />
        </View>
      </KeyboardStickyView>
    </View>
  );
}
