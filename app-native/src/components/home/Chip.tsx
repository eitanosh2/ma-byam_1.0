import { ScrollView, View } from "react-native";
import { Pressable } from "@/components/ui/pressable";
import { Icon } from "@/components/shared/Svg";
import { EmojiTile } from "@/components/ui/emoji-tile";
import { CATEGORY_EMOJI, Emoji, useEmojiPlay, type EmojiName } from "@/components/ui/emoji";
import { Text } from "@/components/ui/text";
import { catInk, useCol } from "@/lib/home";
import { tint } from "@/lib/colors";

/**
 * Filter chip. A category chip (`cat`) wears its category ink: a tinted pill with a coloured edge and dot, solid when chosen.
 * Any other chip is a light blue pill with blue text, solid blue when chosen. Text stays dark on the tint so it reads at 12px.
 * `color` is an explicit ink for older callers.
 */
export function Chip({ trackAs, on, label, onClick, small, cat, color, emoji, icon, fill, grid }: { trackAs?: string; fill?: boolean; grid?: boolean; on: boolean; label: string; color?: string; cat?: string; emoji?: EmojiName; icon?: string; onClick: () => void; small?: boolean }) {
  const { play, bump } = useEmojiPlay();
  const D = fill ? 20 : small ? 30 : 34;
  const pic = emoji || (cat ? CATEGORY_EMOJI[cat] : undefined);
  const pal = useCol();
  const ink = color || (cat ? catInk(pal, cat) : null);
  const bg = on ? (ink || pal.accent) : ink ? tint(ink, 0.12) : pal["accent-wash"];
  const border = on ? (ink || pal.accent) : ink || pal["accent-wash"];
  const fg = on ? pal["accent-ink"] : ink ? pal.ink : pal.accent;
  if (pic) return <EmojiTile pic={pic} label={label} on={on} trackAs={trackAs} onPress={onClick} ink={ink || pal.accent} bg={bg} fg={fg} grid={grid} small={small} />;
  if (icon && !fill) return <EmojiTile glyph={<Icon name={icon} size={small ? 16 : 19} color={on ? pal["accent-ink"] : ink || pal.accent} strokeWidth={2.2} />} label={label} on={on} trackAs={trackAs} onPress={onClick} ink={ink || pal.accent} bg={bg} fg={fg} grid={grid} small={small} />;
  return (
    <Pressable trackFrom="Chip" accessibilityRole="button" accessibilityState={{ selected: on }} trackAs={trackAs} onPress={() => { bump(); onClick(); }} onHoverIn={bump}
      className={(fill ? "pe-1 gap-1 flex-1 justify-center" : small ? "pe-[11px]" : "pe-[13px]") + " flex-row items-center gap-2 active:opacity-80"}
      style={{ backgroundColor: bg, borderColor: border, borderWidth: 1.5, paddingStart: fill ? 4 : small ? 11 : 13, height: small ? 34 : 40, borderRadius: small ? 10 : 12, overflow: "hidden" }}>
      {pic ? <Emoji name={pic} size={D - 4} play={play} />
        : icon ? <View style={{ width: D, height: D, borderRadius: 99, alignItems: "center", justifyContent: "center", backgroundColor: on ? tint(pal["accent-ink"], 0.22) : tint(ink || pal.accent, 0.18) }}>
            <Icon name={icon} size={fill ? 11 : small ? 16 : 18} color={on ? pal["accent-ink"] : ink || pal.accent} strokeWidth={2.2} /></View> : null}
      <Text size={fill ? 12 : small ? 13 : 14} weight="700" numberOfLines={1} style={{ color: fg }}>{label}</Text>
    </Pressable>
  );
}

/** One horizontally scrolling row of chips. */
export function ChipRow({ children, label }: { children: React.ReactNode; label?: string }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} accessibilityLabel={label} style={{ flexGrow: 0 }}
      contentContainerStyle={{ gap: 8, paddingEnd: 8, alignItems: "center" }}>{children}</ScrollView>
  );
}
