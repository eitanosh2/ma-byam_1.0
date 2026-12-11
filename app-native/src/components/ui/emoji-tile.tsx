import { Pressable, View } from "react-native";
import type { ReactNode } from "react";
import { Emoji, useEmojiPlay, type EmojiName } from "@/components/ui/emoji";
import { Text } from "@/components/ui/text";

/**
 * A choice with a picture: a softly squared chip (one height everywhere), the emoji or icon at the start, the label after it.
 * `ink` is the colour of the edge; chosen = solid ink, white text. (`grid`/`small` are kept for callers and change nothing.)
 */
export function EmojiTile({ pic, glyph, label, on, onPress, ink, bg, fg, grid, small }: { pic?: EmojiName; glyph?: ReactNode; label: string; on: boolean; onPress?: () => void; ink: string; bg: string; fg: string; grid?: boolean; small?: boolean }) {
  const { play, bump } = useEmojiPlay();
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => { bump(); onPress?.(); }} onHoverIn={bump}
      className="flex-row items-center active:opacity-80"
      style={{ height: 46, borderRadius: 14, borderWidth: 1.5, borderColor: ink, backgroundColor: bg, paddingStart: 6, paddingEnd: 14, gap: 7, overflow: "hidden" }}>
      <View style={{ height: 32, width: 32, alignItems: "center", justifyContent: "center" }}>
        {pic ? <Emoji name={pic} size={32} play={play} /> : glyph}
      </View>
      <Text size={14} weight="700" numberOfLines={1} style={{ color: fg }}>{label}</Text>
    </Pressable>
  );
}
