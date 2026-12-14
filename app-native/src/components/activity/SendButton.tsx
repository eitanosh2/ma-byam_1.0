import { Pressable } from "@/components/ui/pressable";
import { SvgXml } from "react-native-svg";
import { S, L, useApp, goRoot, notify } from "@/lib/app";
import { ICONS } from "@/art/art";
import { useCol } from "@/lib/home";
import { cn } from "@/lib/utils";

export const openSendSheet = (id: string) => { if (S.isGuest) { goRoot("social"); return; } S.sendActivityId = id; notify(); };

/**
 * Paper plane that sends the activity into a private chat or a crew (2026-12-11). Sits beside the heart on every card.
 * variant: row (list rows, under the heart), post / plate (over a picture, under the heart). Guests go to the account gate.
 * A nested Pressable, like the heart, so the card itself does not open.
 */
export function SendButton({ a, className, variant = "row", top = 46, end = 8 }: { a: any; className?: string; variant?: "row" | "post" | "plate"; top?: number; end?: number }) {
  useApp();
  const pal = useCol();
  if (!a?.id) return null;
  const onPic = variant !== "row";
  const size = onPic ? 22 : 20;
  const xml = `<svg viewBox="0 0 24 24" fill="${onPic ? "rgba(0,0,0,0.38)" : "none"}" stroke="${onPic ? "#FFFFFF" : pal.ink}" stroke-width="${onPic ? 2 : 1.9}" stroke-linecap="round" stroke-linejoin="round">${(ICONS as any).send}</svg>`;
  return (
    <Pressable trackFrom="SendButton" accessibilityRole="button" accessibilityLabel={L().sendLabel} trackAs="send" onPress={() => openSendSheet(a.id)} hitSlop={8}
      style={onPic ? { top } : undefined}
      className={cn("size-[38px] items-center justify-center active:scale-90", onPic ? (end === 12 ? "absolute end-3 z-[4]" : "absolute end-[8px] z-[4]") : "self-start", className)}>
      <SvgXml xml={xml} width={size} height={size} />
    </Pressable>
  );
}
