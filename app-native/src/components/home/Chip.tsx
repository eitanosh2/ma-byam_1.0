import { Pressable, ScrollView } from "react-native";
import { Text } from "@/components/ui/text";
import { useCol } from "@/lib/home";

/**
 * Filter chip: a white pill with a grey outline; the chosen one is solid blue.
 * One strong colour across the app, so `color` (the category ink) is accepted but no longer paints the chip.
 */
export function Chip({ on, label, onClick, small }: { on: boolean; label: string; color?: string; onClick: () => void; small?: boolean }) {
  const pal = useCol();
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: on }} onPress={onClick}
      className={small ? "rounded-full border px-3 py-1.5" : "rounded-full border px-4 py-2"}
      style={{ backgroundColor: on ? pal.accent : pal.surface, borderColor: on ? pal.accent : pal.field }}>
      <Text size={small ? 12.5 : 13.5} weight={on ? "700" : "600"} style={{ color: on ? pal["accent-ink"] : pal.ink }}>{label}</Text>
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
