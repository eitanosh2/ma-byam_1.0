import { useState } from "react";
import { View } from "react-native";
import { Pressable } from "@/components/ui/pressable";
import { FittedPhoto, GLASS_BG } from "@/components/activity/PlateImage";
import { SvgXml } from "react-native-svg";
import { ICONS } from "@/art/art";
import { PlateArt } from "@/components/shared/Svg";
import { isRtl } from "@/lib/app";
import { catInk, useCol } from "@/lib/home";

/** Text alignment that follows the language, not the first letter: a time like 18:45 under a Hebrew line must still start on the reading side. */
export const dirStyle = () => ({ textAlign: (isRtl() ? "right" : "left") as "right" | "left", writingDirection: (isRtl() ? "rtl" : "ltr") as "rtl" | "ltr" });

/** Soft dark wash at the top of the plate (no gradient dependency: stacked strips). */
export function TopWash() {
  return <View pointerEvents="none" style={{ position: "absolute", top: 0, start: 0, end: 0 }}>{Array.from({ length: 10 }, (_, i) => <View key={i} style={{ height: 12, backgroundColor: `rgba(0,0,0,${(0.34 * (1 - i / 10)).toFixed(3)})` }} />)}</View>;
}

/** An icon that can be filled (the saved heart, filled stars). The shared Icon is stroke-only. */
export function FillIcon({ name, size = 20, stroke, fill, strokeWidth = 1.9 }: { name: string; size?: number; stroke: string; fill?: string; strokeWidth?: number }) {
  const xml = `<svg viewBox="0 0 24 24" fill="${fill || "none"}" stroke="${stroke}" stroke-width="${strokeWidth}" stroke-linecap="round" stroke-linejoin="round">${(ICONS as any)[name] || ""}</svg>`;
  return <SvgXml xml={xml} width={size} height={size} />;
}

/** Round white button over the picture (back, save). */
export function RoundBtn({ trackAs, onPress, label, selected, children }: { trackAs?: string; onPress: () => void; label: string; selected?: boolean; children: React.ReactNode }) {
  return (
    <Pressable trackFrom="parts" trackAs={trackAs} onPress={onPress} accessibilityRole="button" accessibilityLabel={label} accessibilityState={selected === undefined ? undefined : { selected }}
      className="size-10 items-center justify-center rounded-full active:scale-90"
      style={{ backgroundColor: "#FFFFFF", shadowColor: "#000", shadowOpacity: 0.18, shadowRadius: 8, shadowOffset: { width: 0, height: 2 }, elevation: 4 }}>
      {children}
    </Pressable>
  );
}

/** The generated poster with the organizer's real photo on top (only when it has one). A photo that fails to load removes itself and leaves the poster. */
export function ActivityImage({ a }: { a: any }) {
  const [failed, setFailed] = useState(false);
  const pal = useCol();
  return (
    <View style={{ position: "absolute", top: 0, bottom: 0, start: 0, end: 0, backgroundColor: a.image_url && !failed ? GLASS_BG : catInk(pal, a.category) }}>
      {a.image_url && !failed ? <FittedPhoto uri={a.image_url} onError={() => setFailed(true)} /> : <PlateArt a={a} />}
    </View>
  );
}
