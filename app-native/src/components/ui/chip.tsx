import { Pressable } from "react-native";
import { cn } from "@/lib/utils";
import { Text } from "./text";

/** Filter chip (toggle): white with a grey outline, solid blue when chosen. `color` is accepted for old callers and not used. */
export function Chip({ label, on, onPress, className }: { label: string; on?: boolean; onPress?: () => void; color?: string; className?: string }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityState={{ selected: !!on }}
      className={cn("min-h-9 flex-row items-center rounded-full border px-4 py-1.5", on ? "border-primary bg-primary" : "border-input bg-card", className)}>
      <Text weight={on ? "700" : "600"} size={13} className={on ? "text-primary-foreground" : "text-foreground"}>{label}</Text>
    </Pressable>
  );
}
