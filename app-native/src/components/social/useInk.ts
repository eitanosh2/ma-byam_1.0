import { PALETTE } from "@/theme";
import { useScheme } from "@/components/shared/Svg";

/** Palette colours for the current scheme (for Icon colours and inline styles). */
export function usePal(): Record<string, string> {
  return PALETTE[useScheme()] as any;
}
