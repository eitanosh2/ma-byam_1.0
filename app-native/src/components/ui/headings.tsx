import type { ReactNode } from "react";
import { View } from "react-native";
import { cn } from "@/lib/utils";
import { Text } from "./text";

/**
 * The one big line each tab opens with (34px), with an optional quieter line under it.
 * Section titles inside a screen use SectionTitle, so every screen has the same two-step rhythm.
 */
export function ScreenTitle({ children, sub, center, className }: { children: ReactNode; sub?: ReactNode; center?: boolean; className?: string }) {
  return (
    <View className={cn("gap-1", center && "items-center", className)}>
      <Text display weight="800" size={34} accessibilityRole="header" className={cn("text-ink", center && "text-center")}>{children}</Text>
      {sub ? <Text size={15} className={cn("text-ink-soft", center && "text-center")}>{sub}</Text> : null}
    </View>
  );
}

export function SectionTitle({ children, className, numberOfLines }: { children: ReactNode; className?: string; numberOfLines?: number }) {
  return <Text display weight="800" size={23} accessibilityRole="header" numberOfLines={numberOfLines} className={cn("text-ink", className)}>{children}</Text>;
}
