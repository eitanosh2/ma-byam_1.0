import type { ViewStyle } from "react-native";
import { useScheme } from "@/components/shared/Svg";

/**
 * The floating card: a clear edge (thin neutral line), the card surface (white on white in light,
 * a step lighter than the ground in dark) and a soft shadow under it.
 * Used by every list item: activity cards, saved/search rows, user rows, crews and chats.
 * Don't put overflow-hidden on the element that carries the shadow: iOS clips the shadow with it.
 */
export const LIFTED = "rounded-2xl border border-border bg-card";

const LIGHT: ViewStyle = { shadowColor: "#000", shadowOpacity: 0.07, shadowRadius: 10, shadowOffset: { width: 0, height: 3 }, elevation: 2 };
// a shadow barely reads on a near-black ground, so it is darker there; the lighter surface does most of the work
const DARK: ViewStyle = { shadowColor: "#000", shadowOpacity: 0.45, shadowRadius: 10, shadowOffset: { width: 0, height: 3 }, elevation: 2 };

/** The shadow for the current theme, to pass as `style` next to `className={LIFTED}`. */
export function useLift(): ViewStyle {
  return useScheme() === "dark" ? DARK : LIGHT;
}
