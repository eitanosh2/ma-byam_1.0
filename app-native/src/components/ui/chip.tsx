import { Pressable, View } from "react-native";
import { cn } from "@/lib/utils";
import { catInk, useCol } from "@/lib/home";
import { tint } from "@/lib/colors";
import { Text } from "./text";

/** Filter chip (toggle), same look as the Home chip: category ink for a category (`cat`), light blue otherwise; solid when chosen. */
export function Chip({ label, on, onPress, className, cat, color }: { label: string; on?: boolean; onPress?: () => void; color?: string; cat?: string; className?: string }) {
  const pal = useCol();
  const ink = color || (cat ? catInk(pal, cat) : null);
  const bg = on ? (ink || pal.accent) : ink ? tint(ink, 0.12) : pal["accent-wash"];
  const border = on ? (ink || pal.accent) : ink || pal["accent-wash"];
  const fg = on ? pal["accent-ink"] : ink ? pal.ink : pal.accent;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityState={{ selected: !!on }}
      className={cn("min-h-9 flex-row items-center gap-1.5 rounded-full border px-4 py-1.5 active:opacity-80", className)}
      style={{ backgroundColor: bg, borderColor: border }}>
      {ink && !on ? <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: ink }} /> : null}
      <Text weight="700" size={13} style={{ color: fg }}>{label}</Text>
    </Pressable>
  );
}
