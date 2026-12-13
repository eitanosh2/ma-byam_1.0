import * as React from "react";
import { type PressableProps } from "react-native";
import { Pressable } from "@/components/ui/pressable";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";
import { Text } from "./text";

// shadcn "button" for RN. variant "plate" is the primary full-width button of the app (solid blue, rounded corners).
const button = cva("flex-row items-center justify-center gap-2 rounded-md active:opacity-80 disabled:opacity-50", {
  variants: {
    variant: {
      default: "bg-primary", plate: "bg-primary min-h-[52px] w-full px-6", outline: "border border-input bg-transparent",
      secondary: "bg-secondary", ghost: "bg-transparent", destructive: "bg-destructive", link: "bg-transparent",
    },
    size: { default: "min-h-11 px-5 py-2.5", sm: "min-h-9 px-4 py-1.5", lg: "min-h-[54px] px-7", icon: "size-11" },
  },
  defaultVariants: { variant: "default", size: "default" },
});
const labelTone: Record<string, string> = {
  default: "text-primary-foreground", plate: "text-primary-foreground", outline: "text-foreground", secondary: "text-foreground",
  ghost: "text-foreground", destructive: "text-primary-foreground", link: "text-primary underline",
};
export type ButtonProps = Omit<PressableProps, "children"> & VariantProps<typeof button> & { className?: string; label?: string; children?: React.ReactNode; labelClassName?: string };
export function Button({ className, variant, size, label, children, labelClassName, ...p }: ButtonProps) {
  return (
    <Pressable trackFrom="button" accessibilityRole="button" className={cn(button({ variant, size }), className)} {...p}>
      {children}
      {label ? <Text weight="700" className={cn(labelTone[variant || "default"], labelClassName)}>{label}</Text> : null}
    </Pressable>
  );
}
