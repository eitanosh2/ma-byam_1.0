// Small helpers shared by the Home / Archive / Favorites port (native).
import { PALETTE } from "@/theme";
import { useScheme } from "@/components/shared/Svg";

/** Palette for the current colour scheme (hex values). Use for Icon colours and category inks. */
export function useCol(): Record<string, string> {
  return PALETTE[useScheme()] as unknown as Record<string, string>;
}
/** Category ink (the old data-cat / --cat variable). */
export const catInk = (pal: Record<string, string>, category?: string) => pal["cat-" + category] || pal.accent;
