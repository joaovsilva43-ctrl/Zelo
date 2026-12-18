import React, { useState } from "react";
import { ActivityIndicator } from "react-native";

import { CepAddress, lookupCep, maskCep } from "@/src/services/cep";
import { spacing, useTheme } from "@/src/theme";
import { Field } from "./ui";

// Campo de CEP com máscara 00000-000; ao completar 8 dígitos busca no ViaCEP e preenche o endereço.
export function CepField({ value, onChange, onFound, testID = "cep-input" }: { value: string; onChange: (v: string) => void; onFound: (a: CepAddress) => void; testID?: string }) {
  const { colors } = useTheme();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <Field
      testID={testID}
      label="CEP"
      placeholder="00000-000"
      keyboardType="number-pad"
      maxLength={9}
      value={value}
      error={error}
      hint={!error ? "Preenchemos rua, bairro e cidade para você" : undefined}
      onChangeText={async (t) => {
        const m = maskCep(t);
        onChange(m);
        setError(null);
        if (m.replace(/\D/g, "").length === 8) {
          setLoading(true);
          const a = await lookupCep(m);
          setLoading(false);
          if (a) onFound(a);
          else setError("CEP não encontrado. Preencha o endereço à mão.");
        }
      }}
      right={loading ? <ActivityIndicator testID={`${testID}-loading`} color={colors.brandPrimary} style={{ paddingRight: spacing.lg }} /> : undefined}
    />
  );
}
