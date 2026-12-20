import { View } from "react-native";
import { Pressable } from "@/components/ui/pressable";
import type { ReactNode } from "react";
import { Emoji, useEmojiPlay, type EmojiName } from "@/components/ui/emoji";
import { Text } from "@/components/ui/text";

/**
 * A choice with a picture: a softly squared chip (one height everywhere), the emoji or icon at the start, the label after it.
 * `ink` is the colour of the edge; chosen = solid ink, white text. (`grid`/`small` are kept for callers and change nothing.)
 */
export function EmojiTile({ trackAs, noTrack, pic, glyph, label, on, onPress, ink, bg, fg, grid, small }: { trackAs?: string; noTrack?: boolean; pic?: EmojiName; glyph?: ReactNode; label: string; on: boolean; onPress?: () => void; ink: string; bg: string; fg: string; grid?: boolean; small?: boolean }) {
  const { play, bump } = useEmojiPlay();
  return (
    <Pressable trackFrom="emoji-tile" accessibilityRole="button" accessibilityState={{ selected: on }} trackAs={trackAs} noTrack={noTrack} onPress={() => { bump(); onPress?.(); }} onHoverIn={bump}
      className="flex-row items-center active:opacity-80"
      style={{ height: small ? 34 : 40, borderRadius: small ? 10 : 12, borderWidth: 1.5, borderColor: ink, backgroundColor: bg, paddingStart: small ? 6 : 8, paddingEnd: small ? 11 : 13, gap: 6, overflow: "hidden" }}>
      <View style={{ height: small ? 22 : 26, width: small ? 22 : 26, alignItems: "center", justifyContent: "center" }}>
        {pic ? <Emoji name={pic} size={small ? 22 : 26} play={play} /> : glyph}
      </View>
      <Text size={small ? 13 : 14} weight="700" numberOfLines={1} style={{ color: fg }}>{label}</Text>
    </Pressable>
  );
}
