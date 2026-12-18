// Design tokens do ZELO (light + dark), a partir de /app/design_guidelines.json.
import { useMemo } from "react";
import { Appearance, StyleSheet, useColorScheme } from "react-native";

export type ColorScheme = "light" | "dark";

const light = {
  surface: "#FDFBF7",
  onSurface: "#1A1C19",
  surfaceSecondary: "#F2EFE9",
  onSurfaceSecondary: "#31342F",
  surfaceTertiary: "#E9E5DE",
  onSurfaceTertiary: "#4B4F47",
  surfaceInverse: "#1A1C19",
  onSurfaceInverse: "#FDFBF7",
  muted: "#6D7368",
  brand: "#4C7A5D",
  onBrand: "#FFFFFF",
  brandPrimary: "#4C7A5D",
  onBrandPrimary: "#FFFFFF",
  brandSecondary: "#D8E5DB",
  onBrandSecondary: "#2E4E39",
  brandTertiary: "#EAF0EB",
  onBrandTertiary: "#385A43",
  success: "#3E7B54",
  onSuccess: "#FFFFFF",
  warning: "#C28B00",
  onWarning: "#FFFFFF",
  warningSoft: "#FBF1D6",
  error: "#B83A3A",
  onError: "#FFFFFF",
  errorSoft: "#F8E3E1",
  info: "#6D7368",
  onInfo: "#FFFFFF",
  border: "#E5E1D8",
  borderStrong: "#CFCAC0",
  divider: "#E5E1D8",
  card: "#FFFFFF",
  scrim: "rgba(26,28,25,0.45)",
};

export type ThemeColors = typeof light;

const dark: ThemeColors = {
  surface: "#1A1C19",
  onSurface: "#FDFBF7",
  surfaceSecondary: "#242622",
  onSurfaceSecondary: "#E9E5DE",
  surfaceTertiary: "#2E312C",
  onSurfaceTertiary: "#D3CFC8",
  surfaceInverse: "#FDFBF7",
  onSurfaceInverse: "#1A1C19",
  muted: "#A2A79D",
  brand: "#5D9370",
  onBrand: "#1A1C19",
  brandPrimary: "#5D9370",
  onBrandPrimary: "#1A1C19",
  brandSecondary: "#385A43",
  onBrandSecondary: "#D8E5DB",
  brandTertiary: "#2E4E39",
  onBrandTertiary: "#EAF0EB",
  success: "#4FA66D",
  onSuccess: "#FFFFFF",
  warning: "#D6A327",
  onWarning: "#1A1C19",
  warningSoft: "#3A3220",
  error: "#D95252",
  onError: "#FFFFFF",
  errorSoft: "#3D2423",
  info: "#A2A79D",
  onInfo: "#1A1C19",
  border: "#3A3D38",
  borderStrong: "#4B4F47",
  divider: "#3A3D38",
  card: "#242622",
  scrim: "rgba(0,0,0,0.6)",
};

export const fonts = {
  regular: "Jakarta",
  medium: "JakartaMedium",
  semibold: "JakartaSemi",
  bold: "JakartaBold",
};
export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32, xxxl: 48 };
export const radius = { sm: 8, md: 16, lg: 24, pill: 999 };

export const defaultScheme = "light" satisfies ColorScheme;
export const themes: { light: ThemeColors; dark?: ThemeColors } = { light, dark };

export function setColorScheme(scheme: ColorScheme | null) {
  Appearance.setColorScheme?.(scheme ?? "unspecified");
}
setColorScheme?.(themes.dark ? null : defaultScheme);

export function useTheme(): { scheme: ColorScheme; colors: ThemeColors } {
  const system = useColorScheme();
  const scheme: ColorScheme = (system === "light" || system === "dark") && themes[system] ? system : defaultScheme;
  return { scheme, colors: themes[scheme] ?? themes.light };
}

export function makeStyles<T extends StyleSheet.NamedStyles<T> | StyleSheet.NamedStyles<any>>(
  factory: (colors: ThemeColors) => T & StyleSheet.NamedStyles<any>,
): () => T {
  return function useStyles(): T {
    const { colors } = useTheme();
    return useMemo(() => StyleSheet.create(factory(colors)), [colors]);
  };
}
