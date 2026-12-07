import { Pressable } from "react-native";
import { SvgXml } from "react-native-svg";
import { S, L, useApp, toggleFavorite } from "@/lib/app";
import { ICONS } from "@/art/art";
import { useCol } from "@/lib/home";
import { cn } from "@/lib/utils";

/**
 * Heart toggle. Guests and rows without an id render nothing.
 * variant: row (list rows), post (carousel posts), plate (over a plate image).
 * It is a nested Pressable: RN gives the inner one the touch, so the card does not open.
 */
export function SaveButton({ a, className, variant = "row" }: { a: any; className?: string; variant?: "row" | "post" | "plate" }) {
  useApp();
  const pal = useCol();
  if (S.isGuest || !a?.id) return null;
  const isFav = S.favoriteIds.has(a.id);
  const t = L();
  const color = variant === "plate" ? "#111111" : isFav ? pal.stamp : pal["ink-faint"];
  const size = variant === "row" ? 19 : 20;
  const xml = `<svg viewBox="0 0 24 24" fill="${isFav ? pal.stamp : "none"}" stroke="${color}" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${(ICONS as any).heart}</svg>`;
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: isFav }} accessibilityLabel={isFav ? t.unfavoriteLabel : t.favoriteLabel}
      onPress={() => toggleFavorite(a.id)} hitSlop={6}
      className={cn("size-[38px] items-center justify-center active:scale-90", variant === "plate" ? "absolute end-[11px] top-[11px] z-[4] rounded-xl bg-[#FFFBEA]/90" : "self-center rounded-[11px]", className)}>
      <SvgXml xml={xml} width={size} height={size} />
    </Pressable>
  );
}
