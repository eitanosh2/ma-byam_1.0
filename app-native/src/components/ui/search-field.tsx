import { useState } from "react";
import { View, type TextInputProps } from "react-native";
import { Icon } from "@/components/shared/Svg";
import { usePal } from "@/components/social/useInk";
import { cn } from "@/lib/utils";
import { Input } from "./input";

/**
 * A round search bar: magnifier, then the text. Focus lights the whole pill's edge (as the Home search does)
 * instead of the browser's own ring, which would draw a rectangle around the inner text box only.
 * The icon is a flex-row sibling (not absolutely positioned with start:) so it follows the root direction on web and native.
 */
export function SearchField({ className, onFocus, onBlur, ...p }: TextInputProps & { className?: string }) {
  const pal = usePal();
  const [focus, setFocus] = useState(false);
  return (
    <View className={cn("h-11 flex-row items-center gap-2 rounded-full border bg-card px-4", className)}
      style={{ borderColor: focus ? pal.ink : pal.field }}>
      <Icon name="search" color={pal["ink-faint"]} />
      <Input autoCapitalize="none" {...p}
        onFocus={e => { setFocus(true); onFocus?.(e); }} onBlur={e => { setFocus(false); onBlur?.(e); }}
        className="h-full min-h-0 flex-1 border-0 bg-transparent px-0"
        style={{ outlineStyle: "none", outlineWidth: 0 } as any} />
    </View>
  );
}
