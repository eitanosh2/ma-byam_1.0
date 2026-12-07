import { Pressable, ScrollView } from "react-native";
import { Text } from "@/components/ui/text";
import { useCol } from "@/lib/home";

/** Filter chip. color = category ink; without it the active chip is cyan. */
export function Chip({ on, label, color, onClick, small }: { on: boolean; label: string; color?: string; onClick: () => void; small?: boolean }) {
  const pal = useCol();
  const ink = color || pal.accent;
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: on }} onPress={onClick}
      className={small ? "rounded-full border px-3 py-1.5" : "rounded-full border px-3.5 py-[7px]"}
      style={{ backgroundColor: on ? ink : pal.surface, borderColor: on ? ink : pal.line }}>
      <Text size={small ? 12.5 : 13} weight={small ? "600" : "700"} style={{ color: on ? "#FFFFFF" : pal["ink-soft"] }}>{label}</Text>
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
