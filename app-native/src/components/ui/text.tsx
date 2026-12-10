import * as React from "react";
import { Text as RNText, type TextProps } from "react-native";
import { cn } from "@/lib/utils";
import { useApp, isRtl } from "@/lib/app";
import { textScale } from "@/lib/scale";

/**
 * Body text (Assistant). `display` uses Fredoka for headlines: round and friendly, with Hebrew and Latin.
 * Fredoka has no Arabic or Cyrillic, so Arabic and Russian headlines keep Rubik.
 * `size` is in px and follows the Settings text size. Arabic body text uses Noto Sans Arabic.
 */
const displayFamily = (lang: string, weight: string) =>
  lang === "ar" || lang === "ru"
    ? (weight === "800" ? "Rubik_800ExtraBold" : weight === "400" ? "Rubik_500Medium" : "Rubik_700Bold")
    : (weight === "800" ? "Fredoka_700Bold" : weight === "400" ? "Fredoka_500Medium" : "Fredoka_600SemiBold");
export type AppTextProps = TextProps & { display?: boolean; size?: number; weight?: "400" | "600" | "700" | "800"; className?: string };
export const Text = React.forwardRef<any, AppTextProps>(({ className, display, size = 15, weight = "400", style, ...p }, ref) => {
  const S = useApp();
  const family = display
    ? displayFamily(S.lang, weight)
    : S.lang === "ar" ? (weight === "400" ? "NotoSansArabic_400Regular" : "NotoSansArabic_700Bold")
    : (weight === "400" ? "Assistant_400Regular" : weight === "600" ? "Assistant_600SemiBold" : "Assistant_700Bold");
  const px = size * textScale();
  return <RNText ref={ref} {...({ dir: isRtl() ? "rtl" : "ltr" } as any)} className={cn("text-foreground", className)} style={[{ fontFamily: family, fontSize: px, lineHeight: px * (display ? 1.15 : 1.45) }, style]} {...p} />;
});
Text.displayName = "Text";
