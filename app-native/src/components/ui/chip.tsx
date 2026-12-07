import { Pressable } from "react-native";
import { cn } from "@/lib/utils";
import { Text } from "./text";

/** Filter chip (toggle). `color` is the category ink. */
export function Chip({ label, on, onPress, color, className }: { label: string; on?: boolean; onPress?: () => void; color?: string; className?: string }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityState={{ selected: !!on }}
      className={cn("min-h-9 flex-row items-center rounded-full border px-3.5 py-1.5", on ? "border-transparent" : "border-border bg-secondary", on && !color && "bg-primary", className)}
      style={on && color ? { backgroundColor: color } : undefined}>
      <Text weight="700" size={13} className={on ? (color ? "text-white" : "text-primary-foreground") : "text-foreground"}>{label}</Text>
    </Pressable>
  );
}
