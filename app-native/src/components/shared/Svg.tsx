import { View, type StyleProp, type ViewStyle } from "react-native";
import { SvgXml } from "react-native-svg";
import { useColorScheme } from "nativewind";
import { ICONS, categoryArtSvg, bannerArtSvg } from "@/art/art";
import { PALETTE } from "@/theme";

/** The art strings were written for the web: they use CSS variables (var(--forest)) and class names, which react-native-svg does not know. Resolve them against the palette for the current scheme. */
export function resolveSvg(xml: string, scheme: "light" | "dark") {
  const pal: Record<string, string> = PALETTE[scheme] as any;
  return xml
    .replace(/var\(\s*--([\w-]+)\s*(?:,\s*([^)]+))?\)/g, (_m, name, fb) => pal[name] ?? fb ?? "#000")
    .replace(/\sclass="[^"]*"/g, "")
    .replace(/mix-blend-mode:[^;"]*;?/g, "");
}
export const useScheme = (): "light" | "dark" => (useColorScheme().colorScheme === "dark" ? "dark" : "light");

/** Renders one of our own generated SVG strings. `ratio` = width / height of the viewBox when the art should keep its shape. */
export function Svg({ xml, width, height, style, preserve }: { xml: string; width?: number | string; height?: number | string; style?: StyleProp<ViewStyle>; preserve?: string }) {
  const scheme = useScheme();
  return (
    <View style={style} pointerEvents="none">
      <SvgXml xml={resolveSvg(xml, scheme)} width={(width ?? "100%") as any} height={(height ?? "100%") as any} preserveAspectRatio={preserve} />
    </View>
  );
}

/** A drawn icon from the ICONS registry (never emoji). `color` defaults to the text colour passed in. */
export function Icon({ name, size = 20, color = "#111111", strokeWidth = 1.9 }: { name: string; size?: number; color?: string; strokeWidth?: number }) {
  const xml = `<svg viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="${strokeWidth}" stroke-linecap="round" stroke-linejoin="round">${(ICONS as any)[name] || ""}</svg>`;
  return <SvgXml xml={xml} width={size} height={size} />;
}

/** Generated poster for an activity (the real photo goes on top: see ActivityImage in the screens). */
export function PlateArt({ a, style }: { a: any; style?: StyleProp<ViewStyle> }) {
  return <Svg xml={categoryArtSvg(a)} style={[{ position: "absolute", top: 0, bottom: 0, start: 0, end: 0 }, style]} preserve="xMidYMid slice" />;
}
export function BannerArt({ seed, style }: { seed: string; style?: StyleProp<ViewStyle> }) {
  return <Svg xml={bannerArtSvg(seed)} style={style} preserve="xMidYMid slice" />;
}
