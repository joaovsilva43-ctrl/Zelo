import { useState } from "react";
import { View } from "react-native";
import { KeyboardAwareScrollView, KeyboardStickyView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { pricingErrors, PriceItem, PricingEditor } from "@/src/components/Editors";
import { useToast } from "@/src/components/toast";
import { Button, EmptyState, Header, Txt } from "@/src/components/ui";
import { api, errMsg } from "@/src/services/api";
import { useAuth } from "@/src/services/auth";
import { CATEGORY_LABEL } from "@/src/services/format";
import { spacing, useTheme } from "@/src/theme";

// Perfil > Meus serviços e preços: o prestador edita tipos de cobrança e valores a qualquer momento.
export default function MyServices() {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const toast = useToast();
  const { provider, setMe } = useAuth();
  const [items, setItems] = useState<PriceItem[]>(provider?.pricing ?? []);
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(false);
  if (!provider) return <View style={{ flex: 1, backgroundColor: colors.surface }}><Header title="Meus serviços e preços" /><EmptyState title="Disponível para prestadores" /></View>;

  const save = async () => {
    const e = pricingErrors(items, provider.category);
    setErr(e ?? "");
    if (e) return;
    setLoading(true);
    try {
      setMe(await api("/providers/me/pricing", { method: "PUT", body: { pricing: items } }));
      toast.show("Preços atualizados!", "success");
    } catch (x) {
      setErr(errMsg(x));
    } finally {
      setLoading(false);
    }
  };
  return (
    <View style={{ flex: 1, backgroundColor: colors.surface }}>
      <Header title="Meus serviços e preços" subtitle={CATEGORY_LABEL[provider.category]} />
      <KeyboardAwareScrollView bottomOffset={110} keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: spacing.lg, gap: spacing.lg, paddingBottom: 150 }}>
        <Txt>Ative os tipos de cobrança e digite os valores. Aceita centavos.</Txt>
        <PricingEditor items={items} onChange={setItems} category={provider.category} />
        {err ? <Txt testID="pricing-error" color="error">{err}</Txt> : null}
      </KeyboardAwareScrollView>
      <KeyboardStickyView offset={{ opened: insets.bottom }}>
        <View style={{ padding: spacing.lg, paddingBottom: insets.bottom + spacing.lg, backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.divider }}>
          <Button testID="pricing-save-button" title="Salvar preços" loading={loading} onPress={save} />
        </View>
      </KeyboardStickyView>
    </View>
  );
}
