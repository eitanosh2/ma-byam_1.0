import * as React from "react";
import { Pressable, View } from "react-native";
import { cn } from "@/lib/utils";
import { Text } from "@/components/ui/text";

/** Segmented control (shadcn toggle-group look): the selected option is an ink plate. */
export function Seg<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: { value: T; label: string; icon?: React.ReactNode }[] }) {
  return (
    <View accessibilityRole="radiogroup" className="w-full flex-row gap-[5px] rounded-[14px] bg-secondary p-[5px]">
      {options.map(o => {
        const on = o.value === value;
        return (
          <Pressable key={o.value} accessibilityRole="radio" accessibilityState={{ checked: on }} onPress={() => onChange(o.value)}
            className={cn("min-h-[42px] flex-1 flex-row items-center justify-center gap-1.5 rounded-[10px] px-2", on ? "bg-ink" : "bg-transparent")}>
            {o.icon}
            <Text display weight="700" size={13.5} className={on ? "text-background" : "text-ink-soft"}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}
