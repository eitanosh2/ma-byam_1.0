import { Pressable } from "@/components/ui/pressable";
import { SvgXml } from "react-native-svg";
import { S, L, useApp, toggleFavorite, goRoot } from "@/lib/app";
import { ICONS } from "@/art/art";
import { useCol } from "@/lib/home";
import { cn } from "@/lib/utils";
import { Pop, Burst } from "@/components/ui/motion";

/**
 * Heart toggle. Guests and rows without an id render nothing.
 * variant: row (list rows), post / plate (over a picture: a white outline over a dark see-through fill, solid red when saved).
 * It pops when it changes and throws a ring of dots when saved. It is a nested Pressable: RN gives the inner one the touch, so the card does not open.
 */
export function SaveButton({ a, className, variant = "row" }: { a: any; className?: string; variant?: "row" | "post" | "plate" }) {
  useApp();
  const pal = useCol();
  if (!a?.id) return null;
  const isFav = S.favoriteIds.has(a.id);
  const t = L();
  const onPic = variant !== "row";
  const fill = isFav ? pal.stamp : onPic ? "rgba(0,0,0,0.38)" : "none";
  const stroke = onPic ? "#FFFFFF" : isFav ? pal.stamp : pal.ink;
  const size = onPic ? 24 : 21;
  const xml = `<svg viewBox="0 0 24 24" fill="${fill}" stroke="${stroke}" stroke-width="${onPic ? 2 : 1.9}" stroke-linecap="round" stroke-linejoin="round">${(ICONS as any).heart}</svg>`;
  return (
    <Pressable trackFrom="SaveButton" accessibilityRole="button" accessibilityState={{ selected: isFav }} accessibilityLabel={isFav ? t.unfavoriteLabel : t.favoriteLabel}
      trackAs={isFav ? "unsave" : "save"} onPress={() => (S.isGuest ? goRoot("favorites") : toggleFavorite(a.id))} hitSlop={8}
      className={cn("size-[38px] items-center justify-center active:scale-90", onPic ? "absolute end-[8px] top-[8px] z-[4]" : "self-start", className)}>
      <Burst trigger={isFav} color={pal.stamp} />
      <Pop trigger={isFav}><SvgXml xml={xml} width={size} height={size} /></Pop>
    </Pressable>
  );
}
