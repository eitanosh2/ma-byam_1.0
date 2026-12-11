import { Pressable, View } from "react-native";
import type { ReactNode } from "react";
import { Emoji, useEmojiPlay, type EmojiName } from "@/components/ui/emoji";
import { Text } from "@/components/ui/text";

/**
 * A choice with a picture: a rounded tile, the emoji large over the label so it fills the area. `grid` makes it a third of a wrapping row;
 * otherwise it has a fixed width for a horizontal scroll row. `ink` is the colour of the tile's edge and tint; chosen = solid ink, white text.
 */
export function EmojiTile({ pic, glyph, label, on, onPress, ink, bg, fg, grid, small }: { pic?: EmojiName; glyph?: ReactNode; label: string; on: boolean; onPress?: () => void; ink: string; bg: string; fg: string; grid?: boolean; small?: boolean }) {
  const { play, bump } = useEmojiPlay();
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => { bump(); onPress?.(); }} onHoverIn={bump}
      className="items-center justify-center active:opacity-80"
      style={{ width: grid ? "31.5%" : 82, flexGrow: grid ? 1 : 0, height: 68, borderRadius: 16, borderWidth: 1.5, borderColor: ink, backgroundColor: bg, paddingHorizontal: 4, gap: 1, overflow: "hidden" }}>
      <View style={{ height: 32, width: 32, alignItems: "center", justifyContent: "center" }}>
        {pic ? <Emoji name={pic} size={32} play={play} /> : glyph}
      </View>
      <Text size={12} weight="700" numberOfLines={2} style={{ color: fg, textAlign: "center" }}>{label}</Text>
    </Pressable>
  );
}
