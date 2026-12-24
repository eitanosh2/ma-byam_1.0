import * as React from "react";
import { bodyFamily } from "@/components/ui/text";
import { TextInput, type TextInputProps } from "react-native";
import { cn } from "@/lib/utils";
import { S, useApp, isRtl } from "@/lib/app";
import { textScale } from "@/lib/scale";

export const Input = React.forwardRef<any, TextInputProps & { className?: string; invalid?: boolean }>(({ className, invalid, style, ...p }, ref) => {
  useApp();
  return <TextInput ref={ref} {...({ dir: isRtl() ? "rtl" : "ltr" } as any)} placeholderTextColor="#929292" className={cn("min-h-[52px] rounded-md border border-input bg-card px-4 text-foreground", invalid && "border-destructive", className)}
    style={[{ fontFamily: bodyFamily(S.lang), fontSize: 15 * textScale(), textAlign: isRtl() ? "right" : "left" }, style]} {...p} />;
});
Input.displayName = "Input";
