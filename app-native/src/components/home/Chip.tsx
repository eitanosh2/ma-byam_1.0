import { Pressable, ScrollView } from "react-native";
import { CATEGORY_EMOJI, Emoji, useEmojiPlay, type EmojiName } from "@/components/ui/emoji";
import { Text } from "@/components/ui/text";
import { catInk, useCol } from "@/lib/home";
import { tint } from "@/lib/colors";

/**
 * Filter chip. A category chip (`cat`) wears its category ink: a tinted pill with a coloured edge and dot, solid when chosen.
 * Any other chip is a light blue pill with blue text, solid blue when chosen. Text stays dark on the tint so it reads at 12px.
 * `color` is an explicit ink for older callers.
 */
export function Chip({ on, label, onClick, small, cat, color, emoji }: { on: boolean; label: string; color?: string; cat?: string; emoji?: EmojiName; onClick: () => void; small?: boolean }) {
  const { play, bump } = useEmojiPlay();
  const pic = emoji || (cat ? CATEGORY_EMOJI[cat] : undefined);
  const pal = useCol();
  const ink = color || (cat ? catInk(pal, cat) : null);
  const bg = on ? (ink || pal.accent) : ink ? tint(ink, 0.12) : pal["accent-wash"];
  const border = on ? (ink || pal.accent) : ink || pal["accent-wash"];
  const fg = on ? pal["accent-ink"] : ink ? pal.ink : pal.accent;
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => { bump(); onClick(); }} onHoverIn={bump}
      className={(small ? "rounded-full border py-1 pe-3" : "rounded-full border py-1.5 pe-4") + " flex-row items-center gap-1.5 active:opacity-80"}
      style={{ backgroundColor: bg, borderColor: border, paddingStart: pic ? 6 : small ? 12 : 16, minHeight: pic ? (small ? 36 : 46) : undefined, ...(pic ? {} : { paddingVertical: small ? 6 : 8 }) }}>
      {pic ? <Emoji name={pic} size={small ? 26 : 34} play={play} /> : null}
      <Text size={small ? 12.5 : 13.5} weight="700" style={{ color: fg }}>{label}</Text>
    </Pressable>
  );
}

/** One horizontally scrolling row of chips. */
export function ChipRow({ children, label }: { children: React.ReactNode; label?: string }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} accessibilityLabel={label} style={{ flexGrow: 0 }}
      contentContainerStyle={{ gap: 8, paddingEnd: 8 }}>{children}</ScrollView>
  );
}
