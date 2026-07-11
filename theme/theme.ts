import type { Preferences, ThemeId } from "@/types";
import { normalizeHexColor } from "@/utils/text";

export type NexusColors = {
  background: string; surface: string; surfaceAlt: string; surfaceRaised: string; primary: string; primarySoft: string;
  text: string; textSecondary: string; success: string; warning: string; danger: string; border: string; borderStrong: string;
  overlay: string; tabBar: string;
};
const base = { text: "#F7F7F8", textSecondary: "#A1A1AA", success: "#4ADE80", warning: "#FBBF24", danger: "#FB7185" };
const palettes: Record<Exclude<ThemeId, "custom">, NexusColors> = {
  nexus: { ...base, background: "#050505", surface: "#111114", surfaceAlt: "#19191F", surfaceRaised: "#202028", primary: "#8B5CF6", primarySoft: "#A78BFA", border: "#27272F", borderStrong: "#3F3F4A", overlay: "rgba(0,0,0,0.74)", tabBar: "#0B0B0E" },
  amoled: { ...base, background: "#000000", surface: "#080808", surfaceAlt: "#101012", surfaceRaised: "#17171A", primary: "#9B7BFF", primarySoft: "#C4B5FD", border: "#1D1D22", borderStrong: "#34343B", overlay: "rgba(0,0,0,0.84)", tabBar: "#030303" },
  oneui: { ...base, background: "#080A10", surface: "#141823", surfaceAlt: "#1D2330", surfaceRaised: "#252C3A", primary: "#7C9CFF", primarySoft: "#AFC2FF", border: "#2C3445", borderStrong: "#465169", overlay: "rgba(3,5,10,0.78)", tabBar: "#0E121B" },
  hud: { ...base, background: "#030807", surface: "#0B1412", surfaceAlt: "#101D19", surfaceRaised: "#162721", primary: "#2DD4A8", primarySoft: "#6EE7C7", border: "#1C3931", borderStrong: "#2A5C4D", overlay: "rgba(0,5,4,0.82)", tabBar: "#07100E" },
  pixel: { ...base, background: "#07060A", surface: "#121019", surfaceAlt: "#1B1725", surfaceRaised: "#261F34", primary: "#D978FF", primarySoft: "#E9B1FF", border: "#352A48", borderStrong: "#594072", overlay: "rgba(4,2,8,0.82)", tabBar: "#0D0A12" },
  cinematic: { ...base, background: "#07080C", surface: "#11141B", surfaceAlt: "#191E28", surfaceRaised: "#232A37", primary: "#69A8FF", primarySoft: "#A8CDFF", border: "#283142", borderStrong: "#46536A", overlay: "rgba(2,4,8,0.80)", tabBar: "#0B0D13" },
};
export function getColors(preferences: Preferences): NexusColors {
  if (preferences.theme !== "custom") return palettes[preferences.theme];
  const primary = normalizeHexColor(preferences.customAccent);
  return { ...palettes.nexus, primary, primarySoft: primary };
}
export const radii = { small: 10, medium: 16, large: 22, pill: 999 } as const;
export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
