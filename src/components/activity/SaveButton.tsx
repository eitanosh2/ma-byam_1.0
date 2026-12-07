import { S, L, useApp, toggleFavorite } from "@/lib/app";
import { Icon } from "@/components/shared/Svg";
import { cn } from "@/lib/utils";

/**
 * Heart toggle (aria-pressed). Guests and rows without an id render nothing.
 * variant: "row" (list rows), "post" (carousel posts), "plate" (over a plate image).
 * It is a real <button>; its parent card must be a role="button" div, never a <button>.
 */
export function SaveButton({ a, className, variant = "row" }: { a: any; className?: string; variant?: "row" | "post" | "plate" }) {
  useApp();
  if (S.isGuest || !a?.id) return null;
  const isFav = S.favoriteIds.has(a.id);
  const t = L();
  return (
    <button type="button" data-fav-id={a.id} aria-pressed={isFav} aria-label={isFav ? t.unfavoriteLabel : t.favoriteLabel}
      onClick={e => { e.stopPropagation(); toggleFavorite(a.id); }}
      onKeyDown={e => e.stopPropagation()}
      className={cn(
        "grid flex-none cursor-pointer place-items-center transition-[transform,color,background] duration-200 active:scale-[0.86]",
        variant === "plate"
          ? "absolute end-[11px] top-[11px] z-[4] size-[38px] rounded-xl bg-[hsl(50_100%_96%/0.92)] text-[#111]"
          : "size-[38px] self-center rounded-[11px] hover:bg-secondary hover:text-ink " + (isFav ? "text-[var(--stamp)]" : "text-ink-faint"),
        isFav && "[&_svg]:fill-[var(--stamp)]",
        className)}>
      <Icon name="heart" className={variant === "row" ? "size-[19px]" : "size-5"} />
    </button>
  );
}
