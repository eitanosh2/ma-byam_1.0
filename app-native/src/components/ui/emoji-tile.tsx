import { Pressable, View } from "react-native";
import { Emoji, useEmojiPlay, type EmojiName } from "@/components/ui/emoji";
import { Text } from "@/components/ui/text";

/**
 * A choice with a picture: a rounded tile, the emoji large over the label so it fills the area. `grid` makes it a third of a wrapping row;
 * otherwise it has a fixed width for a horizontal scroll row. `ink` is the colour of the tile's edge and tint; chosen = solid ink, white text.
 */
export function EmojiTile({ pic, label, on, onPress, ink, bg, fg, grid, small }: { pic: EmojiName; label: string; on: boolean; onPress?: () => void; ink: string; bg: string; fg: string; grid?: boolean; small?: boolean }) {
  const { play, bump } = useEmojiPlay();
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => { bump(); onPress?.(); }} onHoverIn={bump}
      className="items-center justify-center active:opacity-80"
      style={{ width: grid ? "31.5%" : small ? 86 : 96, flexGrow: grid ? 1 : 0, borderRadius: 22, borderWidth: 1.5, borderColor: ink, backgroundColor: bg, paddingVertical: small ? 8 : 10, paddingHorizontal: 6, gap: 2, overflow: "hidden" }}>
      <View style={{ height: small ? 46 : 54, width: small ? 46 : 54, alignItems: "center", justifyContent: "center" }}>
        <Emoji name={pic} size={small ? 46 : 54} play={play} />
      </View>
      <Text size={small ? 12 : 12.5} weight="700" numberOfLines={2} style={{ color: fg, textAlign: "center" }}>{label}</Text>
    </Pressable>
  );
}
