import { Pressable, ScrollView, View } from "react-native";
import { Text } from "@/components/ui/text";
import { catInk, useCol } from "@/lib/home";
import { tint } from "@/lib/colors";

/**
 * Filter chip. A category chip (`cat`) wears its category ink: a tinted pill with a coloured edge and dot, solid when chosen.
 * Any other chip is a light blue pill with blue text, solid blue when chosen. Text stays dark on the tint so it reads at 12px.
 * `color` is an explicit ink for older callers.
 */
export function Chip({ on, label, onClick, small, cat, color }: { on: boolean; label: string; color?: string; cat?: string; onClick: () => void; small?: boolean }) {
  const pal = useCol();
  const ink = color || (cat ? catInk(pal, cat) : null);
  const bg = on ? (ink || pal.accent) : ink ? tint(ink, 0.12) : pal["accent-wash"];
  const border = on ? (ink || pal.accent) : ink || pal["accent-wash"];
  const fg = on ? pal["accent-ink"] : ink ? pal.ink : pal.accent;
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: on }} onPress={onClick}
      className={(small ? "rounded-full border px-3 py-1.5" : "rounded-full border px-4 py-2") + " flex-row items-center gap-1.5 active:opacity-80"}
      style={{ backgroundColor: bg, borderColor: border }}>
      {ink && !on ? <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: ink }} /> : null}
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
