import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Card, Header, Txt } from "@/src/components/ui";
import { spacing, useTheme } from "@/src/theme";

const SECTIONS = [
  ["O Zelo intermedia, não emprega", "O Zelo é uma plataforma que conecta famílias e prestadores autônomos. Não somos empregadores, não dirigimos o trabalho e não respondemos por vínculos entre as partes."],
  ["Vínculo trabalhista", "Se o mesmo prestador atende mais de 2 dias por semana na mesma casa, pode haver vínculo de emprego doméstico (Lei Complementar 150/2015). O app avisa quando isso acontece. Nesses casos, procure formalizar a relação."],
  ["Verificação", "Conferimos a certidão de antecedentes apresentada pelo prestador e mostramos a data. Isso não garante segurança total. Combine tudo pelo app, use o chat e o SOS."],
  ["Avaliações", "Só quem contratou e concluiu um serviço pago pelo Zelo pode avaliar, uma vez por serviço. A avaliação pode ser editada por 48 horas. O prestador pode responder."],
  ["Pagamentos", "Os pagamentos deste app de demonstração são simulados. Não armazenamos número de cartão nem CVV."],
  ["Privacidade (LGPD)", "A certidão é vista apenas pela equipe de verificação e guardada por até 12 meses. Você pode pedir acesso, correção ou exclusão dos seus dados a qualquer momento pelo suporte."],
  ["Denúncias e bloqueios", "Você pode denunciar ou bloquear qualquer usuário. Nossa equipe analisa e pode suspender perfis."],
];

export default function Terms() {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  return (
    <View style={{ flex: 1, backgroundColor: colors.surface }}>
      <Header title="Termos de uso" />
      <ScrollView testID="terms-content" contentContainerStyle={{ padding: spacing.lg, gap: spacing.md, paddingBottom: insets.bottom + spacing.xl }}>
        {SECTIONS.map(([t, d]) => (
          <Card key={t} style={{ gap: spacing.sm }}>
            <Txt variant="h2">{t}</Txt>
            <Txt>{d}</Txt>
          </Card>
        ))}
      </ScrollView>
    </View>
  );
}
