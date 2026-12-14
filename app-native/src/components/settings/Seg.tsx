import * as React from "react";
import { View } from "react-native";
import { Pressable } from "@/components/ui/pressable";
import { cn } from "@/lib/utils";
import { Text } from "@/components/ui/text";

/** Segmented control (shadcn tabs look): grey track, the selected option a white tab with a soft shadow. */
export function Seg<T extends string>({ trackAs, value, onChange, options }: { trackAs?: string; value: T; onChange: (v: T) => void; options: { value: T; label: string; icon?: React.ReactNode }[] }) {
  return (
    <View accessibilityRole="radiogroup" className="w-full flex-row gap-[5px] rounded-lg bg-accent p-1">
      {options.map(o => {
        const on = o.value === value;
        return (
          <Pressable trackFrom="Seg" key={o.value} accessibilityRole="radio" accessibilityState={{ checked: on }} trackAs={trackAs ? trackAs + "_" + o.value : undefined} onPress={() => onChange(o.value)}
            className={cn("min-h-[42px] flex-1 flex-row items-center justify-center gap-1.5 rounded-md px-2", on ? "bg-card" : "bg-transparent")} style={on ? { shadowColor: "#000", shadowOpacity: 0.1, shadowRadius: 4, shadowOffset: { width: 0, height: 1 }, elevation: 2 } : undefined}>
            {o.icon}
            <Text display weight="700" size={13.5} className={on ? "text-primary" : "text-ink-soft"}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}
