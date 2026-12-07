import { Icon, useScheme } from "@/components/shared/Svg";
import { PALETTE } from "@/theme";

export type Tone = "ink" | "soft" | "faint" | "accent" | "onAccent" | "danger" | "gold" | "forest";
const KEY: Record<Tone, string> = { ink: "ink", soft: "ink-soft", faint: "ink-faint", accent: "accent", onAccent: "accent-ink", danger: "danger", gold: "gold", forest: "forest" };

/** Palette colours for the current scheme (for places that need a raw value rather than a className). */
export function usePal(): Record<string, string> { return PALETTE[useScheme()] as any; }

/** A drawn icon coloured from the palette, so it follows light and dark. */
export function Ic({ name, tone = "ink", size = 20, strokeWidth }: { name: string; tone?: Tone; size?: number; strokeWidth?: number }) {
  const pal = usePal();
  return <Icon name={name} size={size} color={pal[KEY[tone]]} strokeWidth={strokeWidth} />;
}
