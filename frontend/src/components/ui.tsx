import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleProp,
  Text,
  TextInput,
  TextInputProps,
  TextProps,
  View,
  ViewStyle,
} from "react-native";
import Ionicons from "@react-native-vector-icons/ionicons";
import * as Haptics from "expo-haptics";
import { useRouter } from "expo-router";
import Animated, { useAnimatedStyle, useSharedValue, withRepeat, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { fonts, makeStyles, radius, spacing, ThemeColors, useTheme } from "@/src/theme";
import { PRICE_LIMITS } from "@/src/services/format";

export { Ionicons as Icon };
export type IconName = React.ComponentProps<typeof Ionicons>["name"];

// ---------- Texto
type Variant = "display" | "title" | "h2" | "body" | "bodyMedium" | "caption" | "label";
export function Txt({ variant = "body", color, style, ...p }: TextProps & { variant?: Variant; color?: keyof ThemeColors }) {
  const s = useStyles();
  const { colors } = useTheme();
  return <Text {...p} style={[s[variant], color ? { color: colors[color] as string } : null, style]} />;
}

// ---------- Botão
type BtnVariant = "primary" | "secondary" | "ghost" | "danger" | "warning" | "outline";
export function Button({
  title,
  onPress,
  variant = "primary",
  icon,
  loading,
  disabled,
  testID,
  small,
  style,
}: {
  title: string;
  onPress?: () => void;
  variant?: BtnVariant;
  icon?: IconName;
  loading?: boolean;
  disabled?: boolean;
  testID?: string;
  small?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useTheme();
  const map: Record<BtnVariant, [string, string, string?]> = {
    primary: [colors.brandPrimary, colors.onBrandPrimary],
    secondary: [colors.brandSecondary, colors.onBrandSecondary],
    ghost: ["transparent", colors.brandPrimary],
    outline: ["transparent", colors.onSurface, colors.borderStrong],
    danger: [colors.error, colors.onError],
    warning: [colors.warning, colors.onWarning],
  };
  const [bg, fg, border] = map[variant];
  const off = disabled || loading;
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!off }}
      disabled={off}
      onPress={() => {
        Haptics.selectionAsync().catch(() => {});
        onPress?.();
      }}
      style={({ pressed }) => [
        {
          backgroundColor: off && variant !== "ghost" ? colors.surfaceTertiary : bg,
          minHeight: small ? 40 : 54,
          paddingHorizontal: small ? spacing.lg : spacing.xl,
          borderRadius: radius.pill,
          alignItems: "center",
          justifyContent: "center",
          flexDirection: "row",
          gap: spacing.sm,
          borderWidth: border ? 1.5 : 0,
          borderColor: border,
          opacity: pressed ? 0.85 : 1,
          transform: [{ scale: pressed ? 0.98 : 1 }],
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <>
          {icon ? <Ionicons name={icon} size={small ? 16 : 20} color={off ? colors.muted : fg} /> : null}
          <Text style={{ color: off ? colors.muted : fg, fontFamily: fonts.semibold, fontSize: small ? 14 : 16 }}>{title}</Text>
        </>
      )}
    </Pressable>
  );
}

// ---------- Card
export function Card({ children, style, onPress, testID }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void; testID?: string }) {
  const s = useStyles();
  if (!onPress)
    return (
      <View testID={testID} style={[s.card, style]}>
        {children}
      </View>
    );
  return (
    <Pressable testID={testID} onPress={onPress} style={({ pressed }) => [s.card, { transform: [{ scale: pressed ? 0.985 : 1 }] }, style]}>
      {children}
    </Pressable>
  );
}

// ---------- Chips
export function Chip({ label, selected, onPress, testID, icon, disabled }: { label: string; selected?: boolean; onPress?: () => void; testID?: string; icon?: IconName; disabled?: boolean }) {
  const { colors } = useTheme();
  return (
    <Pressable
      testID={testID}
      disabled={disabled}
      onPress={() => {
        Haptics.selectionAsync().catch(() => {});
        onPress?.();
      }}
      style={{
        height: 36,
        flexShrink: 0,
        paddingHorizontal: spacing.lg,
        borderRadius: radius.pill,
        borderWidth: 1.5,
        borderColor: selected ? colors.brandPrimary : colors.border,
        backgroundColor: selected ? colors.brandTertiary : colors.card,
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        opacity: disabled ? 0.5 : 1,
      }}
    >
      {icon ? <Ionicons name={icon} size={15} color={selected ? colors.onBrandTertiary : colors.onSurfaceTertiary} /> : null}
      <Text style={{ fontFamily: fonts.medium, fontSize: 14, color: selected ? colors.onBrandTertiary : colors.onSurfaceTertiary }}>{label}</Text>
    </Pressable>
  );
}

export function ChipRow({ children, testID }: { children: React.ReactNode; testID?: string }) {
  return (
    <ScrollView
      testID={testID}
      horizontal
      showsHorizontalScrollIndicator={false}
      style={{ height: 56, flexGrow: 0 }}
      contentContainerStyle={{ gap: spacing.sm, paddingHorizontal: spacing.lg, alignItems: "center" }}
    >
      {children}
    </ScrollView>
  );
}

export function ChipWrap({ children }: { children: React.ReactNode }) {
  return <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>{children}</View>;
}

// ---------- Campos
export function Field({ label, error, right, hint, ...p }: TextInputProps & { label?: string; error?: string | null; right?: React.ReactNode; hint?: string }) {
  const s = useStyles();
  const { colors } = useTheme();
  const [focus, setFocus] = useState(false);
  return (
    <View style={{ gap: 6 }}>
      {label ? <Txt variant="label">{label}</Txt> : null}
      <View style={[s.inputWrap, { borderColor: error ? colors.error : focus ? colors.brandPrimary : colors.border }]}>
        <TextInput
          placeholderTextColor={colors.muted}
          {...p}
          onFocus={(e) => {
            setFocus(true);
            p.onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocus(false);
            p.onBlur?.(e);
          }}
          style={[s.input, p.multiline ? { minHeight: 96, textAlignVertical: "top", paddingTop: 14 } : null, p.style]}
        />
        {right}
      </View>
      {error ? (
        <Txt variant="caption" color="error">
          {error}
        </Txt>
      ) : hint ? (
        <Txt variant="caption" color="muted">
          {hint}
        </Txt>
      ) : null}
    </View>
  );
}

export function PasswordField(p: TextInputProps & { label?: string; error?: string | null; testID?: string }) {
  const [show, setShow] = useState(false);
  const { colors } = useTheme();
  return (
    <Field
      {...p}
      secureTextEntry={!show}
      autoCapitalize="none"
      autoCorrect={false}
      right={
        <Pressable testID={`${p.testID}-toggle`} onPress={() => setShow(!show)} hitSlop={12} style={{ padding: spacing.sm }} accessibilityLabel={show ? "Ocultar senha" : "Mostrar senha"}>
          <Ionicons name={show ? "eye-off-outline" : "eye-outline"} size={22} color={colors.muted} />
        </Pressable>
      }
    />
  );
}

// Máscara R$ 0,00 — digita apenas números, os 2 últimos são centavos.
export function MoneyInput({ value, onChange, label, testID, type }: { value: number | null; onChange: (v: number | null) => void; label?: string; testID?: string; type?: string }) {
  const text = value == null ? "" : value.toFixed(2).replace(".", ",").replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  let error: string | null = null;
  if (type && value != null) {
    const [lo, hi] = PRICE_LIMITS[type];
    if (value < lo) error = `Mínimo R$ ${lo},00`;
    else if (value > hi) error = `Máximo R$ ${hi.toLocaleString("pt-BR")},00`;
  }
  return (
    <Field
      testID={testID}
      label={label}
      keyboardType="number-pad"
      placeholder="0,00"
      value={text}
      error={error}
      hint={type ? `Entre R$ ${PRICE_LIMITS[type][0]},00 e R$ ${PRICE_LIMITS[type][1].toLocaleString("pt-BR")},00` : undefined}
      onChangeText={(t) => {
        const d = t.replace(/\D/g, "").slice(0, 8);
        onChange(d ? parseInt(d, 10) / 100 : null);
      }}
      right={<Txt style={{ paddingRight: spacing.lg }} color="muted">R$</Txt>}
    />
  );
}

// ---------- Cabeçalho fixo
export function Header({ title, back = true, right, subtitle }: { title: string; back?: boolean; right?: React.ReactNode; subtitle?: string }) {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { colors } = useTheme();
  const s = useStyles();
  return (
    <View style={[s.header, { paddingTop: insets.top + spacing.sm }]}>
      {back ? (
        <Pressable
          testID="header-back-button"
          onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))}
          hitSlop={8}
          style={s.headerBtn}
          accessibilityLabel="Voltar"
        >
          <Ionicons name="chevron-back" size={24} color={colors.onSurface} />
        </Pressable>
      ) : null}
      <View style={{ flex: 1 }}>
        <Txt variant="h2" numberOfLines={1}>
          {title}
        </Txt>
        {subtitle ? (
          <Txt variant="caption" color="muted" numberOfLines={1}>
            {subtitle}
          </Txt>
        ) : null}
      </View>
      {right}
    </View>
  );
}

// ---------- Estados
export function Skeleton({ width = "100%", height = 16, r = radius.sm, style }: { width?: number | `${number}%`; height?: number; r?: number; style?: StyleProp<ViewStyle> }) {
  const { colors } = useTheme();
  const o = useSharedValue(0.5);
  useEffect(() => {
    o.value = withRepeat(withTiming(1, { duration: 700 }), -1, true);
  }, [o]);
  const a = useAnimatedStyle(() => ({ opacity: o.value }));
  return <Animated.View style={[{ width, height, borderRadius: r, backgroundColor: colors.surfaceTertiary }, a, style]} />;
}

export function ListSkeleton({ rows = 4, testID = "list-skeleton" }: { rows?: number; testID?: string }) {
  const s = useStyles();
  return (
    <View testID={testID} style={{ gap: spacing.md, padding: spacing.lg }}>
      {Array.from({ length: rows }).map((_, i) => (
        <View key={i} style={[s.card, { flexDirection: "row", gap: spacing.md }]}>
          <Skeleton width={56} height={56} r={28} />
          <View style={{ flex: 1, gap: spacing.sm }}>
            <Skeleton width="60%" height={16} />
            <Skeleton width="40%" height={12} />
            <Skeleton width="80%" height={12} />
          </View>
        </View>
      ))}
    </View>
  );
}

export function EmptyState({ icon = "leaf-outline", title, text, action, testID = "empty-state" }: { icon?: IconName; title: string; text?: string; action?: React.ReactNode; testID?: string }) {
  const { colors } = useTheme();
  return (
    <View testID={testID} style={{ alignItems: "center", padding: spacing.xxl, gap: spacing.md }}>
      <View style={{ width: 72, height: 72, borderRadius: 36, backgroundColor: colors.brandTertiary, alignItems: "center", justifyContent: "center" }}>
        <Ionicons name={icon} size={32} color={colors.onBrandTertiary} />
      </View>
      <Txt variant="h2" style={{ textAlign: "center" }}>
        {title}
      </Txt>
      {text ? (
        <Txt color="muted" style={{ textAlign: "center" }}>
          {text}
        </Txt>
      ) : null}
      {action}
    </View>
  );
}

export function ErrorState({ message, onRetry }: { message?: string; onRetry: () => void }) {
  return (
    <EmptyState
      testID="error-state"
      icon="cloud-offline-outline"
      title="Não deu para carregar"
      text={message || "Verifique sua internet."}
      action={<Button testID="retry-button" title="Tentar novamente" icon="refresh" onPress={onRetry} small />}
    />
  );
}

export function Badge({ label, tone = "brand", icon, testID }: { label: string; tone?: "brand" | "warning" | "error" | "success" | "muted"; icon?: IconName; testID?: string }) {
  const { colors } = useTheme();
  const map = {
    brand: [colors.brandTertiary, colors.onBrandTertiary],
    success: [colors.brandSecondary, colors.onBrandSecondary],
    warning: [colors.warningSoft, colors.warning],
    error: [colors.errorSoft, colors.error],
    muted: [colors.surfaceTertiary, colors.onSurfaceTertiary],
  } as const;
  const [bg, fg] = map[tone];
  return (
    <View testID={testID} style={{ flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: bg, paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.pill, alignSelf: "flex-start" }}>
      {icon ? <Ionicons name={icon} size={13} color={fg} /> : null}
      <Text style={{ color: fg, fontFamily: fonts.medium, fontSize: 12 }}>{label}</Text>
    </View>
  );
}

export function ProgressBar({ value, testID }: { value: number; testID?: string }) {
  const { colors } = useTheme();
  return (
    <View testID={testID} style={{ height: 8, borderRadius: 4, backgroundColor: colors.surfaceTertiary, overflow: "hidden" }}>
      <View style={{ width: `${Math.max(0, Math.min(1, value)) * 100}%`, height: 8, backgroundColor: colors.brandPrimary, borderRadius: 4 }} />
    </View>
  );
}

export function Segmented({ options, value, onChange, testID }: { options: { id: string; label: string; icon?: IconName }[]; value: string; onChange: (v: string) => void; testID?: string }) {
  const { colors } = useTheme();
  return (
    <View testID={testID} style={{ flexDirection: "row", backgroundColor: colors.surfaceTertiary, borderRadius: radius.pill, padding: 4 }}>
      {options.map((o) => {
        const sel = o.id === value;
        return (
          <Pressable
            key={o.id}
            testID={`${testID}-${o.id}`}
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              onChange(o.id);
            }}
            style={{ flex: 1, height: 44, borderRadius: radius.pill, alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 6, backgroundColor: sel ? colors.card : "transparent" }}
          >
            {o.icon ? <Ionicons name={o.icon} size={16} color={sel ? colors.onSurface : colors.muted} /> : null}
            <Text style={{ fontFamily: fonts.medium, fontSize: 14, color: sel ? colors.onSurface : colors.muted }}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

// ---------- Bottom sheet simples (Modal)
export function Sheet({ visible, onClose, title, children, testID }: { visible: boolean; onClose: () => void; title?: string; children: React.ReactNode; testID?: string }) {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={{ flex: 1, backgroundColor: colors.scrim }} onPress={onClose} testID={`${testID}-backdrop`} />
      <View testID={testID} style={{ backgroundColor: colors.surface, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, padding: spacing.xl, paddingBottom: insets.bottom + spacing.lg, gap: spacing.lg, maxHeight: "88%" }}>
        <View style={{ alignSelf: "center", width: 40, height: 5, borderRadius: 3, backgroundColor: colors.borderStrong }} />
        {title ? <Txt variant="title">{title}</Txt> : null}
        {children}
      </View>
    </Modal>
  );
}

export function Row({ children, style, gap = spacing.sm, testID }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; gap?: number; testID?: string }) {
  return <View testID={testID} style={[{ flexDirection: "row", alignItems: "center", gap }, style]}>{children}</View>;
}

export function Divider() {
  const { colors } = useTheme();
  return <View style={{ height: 1, backgroundColor: colors.divider, marginVertical: spacing.sm }} />;
}

export function SimBanner({ text = "Ambiente de simulação — nenhum valor real é cobrado." }: { text?: string }) {
  const { colors } = useTheme();
  return (
    <View testID="simulation-banner" style={{ flexDirection: "row", gap: spacing.sm, alignItems: "center", backgroundColor: colors.warningSoft, padding: spacing.md, borderRadius: radius.md }}>
      <Ionicons name="flask-outline" size={18} color={colors.warning} />
      <Txt variant="caption" style={{ flex: 1, color: colors.warning }}>
        {text}
      </Txt>
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  display: { fontFamily: fonts.bold, fontSize: 32, color: c.onSurface, letterSpacing: -0.5 },
  title: { fontFamily: fonts.semibold, fontSize: 24, color: c.onSurface, letterSpacing: -0.3 },
  h2: { fontFamily: fonts.semibold, fontSize: 18, color: c.onSurface },
  body: { fontFamily: fonts.regular, fontSize: 15, color: c.onSurfaceSecondary, lineHeight: 22 },
  bodyMedium: { fontFamily: fonts.medium, fontSize: 15, color: c.onSurface, lineHeight: 22 },
  caption: { fontFamily: fonts.regular, fontSize: 13, color: c.muted, lineHeight: 18 },
  label: { fontFamily: fonts.medium, fontSize: 14, color: c.onSurface },
  card: { backgroundColor: c.card, borderRadius: radius.lg, padding: spacing.lg, borderWidth: 1, borderColor: c.border, shadowColor: "#000", shadowOpacity: 0.05, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 1 },
  inputWrap: { flexDirection: "row", alignItems: "center", borderWidth: 1.5, borderRadius: radius.md, backgroundColor: c.card },
  input: { flex: 1, minHeight: 52, paddingHorizontal: spacing.lg, fontFamily: fonts.regular, fontSize: 16, color: c.onSurface },
  header: { flexDirection: "row", alignItems: "center", gap: spacing.sm, paddingHorizontal: spacing.lg, paddingBottom: spacing.md, backgroundColor: c.surface, borderBottomWidth: 1, borderBottomColor: c.divider },
  headerBtn: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", marginLeft: -spacing.sm },
}));
