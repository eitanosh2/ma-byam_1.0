import { View } from "react-native";
import { useCol } from "@/lib/home";
import { listInk, tint } from "@/lib/colors";
import { Emoji, emojiForLabel } from "./emoji";
import { Text } from "./text";

/** A read-only tag (interests, activity types): a soft pill in a category ink chosen by position, so a list reads as a bunch of colours. */
export function ColorTag({ label, i, size = 13 }: { label: string; i: number; size?: number }) {
  const pal = useCol();
  const ink = listInk(pal, i);
  const pic = emojiForLabel(label);
  return (
    <View className="flex-row items-center gap-1.5 rounded-full border py-1 pe-3.5" style={{ backgroundColor: tint(ink, 0.12), borderColor: tint(ink, 0.45), paddingStart: pic ? 6 : 14, minHeight: pic ? 40 : undefined, paddingVertical: pic ? 4 : 6 }}>
      {pic ? <Emoji name={pic} size={30} /> : <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: ink }} />}
      <Text size={size} weight="700">{label}</Text>
    </View>
  );
}
