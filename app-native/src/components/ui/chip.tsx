import { Pressable } from "@/components/ui/pressable";
import { EmojiTile } from "@/components/ui/emoji-tile";
import { CATEGORY_EMOJI, Emoji, useEmojiPlay } from "@/components/ui/emoji";
import { cn } from "@/lib/utils";
import { catInk, useCol } from "@/lib/home";
import { tint } from "@/lib/colors";
import { Text } from "./text";

/** Filter chip (toggle), same look as the Home chip: category ink for a category (`cat`), light blue otherwise; solid when chosen. */
export function Chip({ trackAs, label, on, onPress, className, cat, color }: { trackAs?: string; label: string; on?: boolean; onPress?: () => void; color?: string; cat?: string; className?: string }) {
  const pal = useCol();
  const { play, bump } = useEmojiPlay();
  const pic = cat ? CATEGORY_EMOJI[cat] : undefined;
  const ink = color || (cat ? catInk(pal, cat) : null);
  const bg = on ? (ink || pal.accent) : ink ? tint(ink, 0.12) : pal["accent-wash"];
  const border = on ? (ink || pal.accent) : ink || pal["accent-wash"];
  const fg = on ? pal["accent-ink"] : ink ? pal.ink : pal.accent;
  if (pic) return <EmojiTile pic={pic} label={label} on={!!on} trackAs={trackAs} onPress={onPress} ink={ink || pal.accent} bg={bg} fg={fg} />;
  return (
    <Pressable trackFrom="chip" trackAs={trackAs} onPress={() => { bump(); onPress?.(); }} onHoverIn={bump} accessibilityRole="button" accessibilityState={{ selected: !!on }}
      className={cn("flex-row items-center gap-2 pe-[13px] active:opacity-80", className)}
      style={{ backgroundColor: bg, borderColor: border, paddingStart: 13, height: 40, borderRadius: 12, borderWidth: 1.5, overflow: "hidden" }}>
      {pic ? <Emoji name={pic} size={30} play={play} /> : null}
      <Text weight="700" size={14} style={{ color: fg }}>{label}</Text>
    </Pressable>
  );
}
