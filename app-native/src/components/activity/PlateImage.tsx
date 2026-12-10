import { useState } from "react";
import { Image, View } from "react-native";
import { PlateArt } from "@/components/shared/Svg";
import { catInk, useCol } from "@/lib/home";

const FILL = { position: "absolute", top: 0, bottom: 0, start: 0, end: 0 } as const;
/** The frame behind a photo: a pale, see-through grey, never the category colour. */
export const GLASS_BG = "#E9EDF1";

/** An organizer's photo on frosted glass: a blurred, washed-out copy fills the frame and the picture sits in a clear glass tile
 *  (thin bright edge, soft shadow), uncropped. A logo with a white background just reads as a glass pane.
 *  A broken URL calls onError and the poster shows instead. */
export function FittedPhoto({ uri, onError }: { uri: string; onError: () => void }) {
  return (
    <View style={FILL}>
      <Image source={{ uri }} resizeMode="cover" blurRadius={30} style={[FILL, { opacity: 0.55 }]} accessibilityIgnoresInvertColors />
      <View style={[FILL, { backgroundColor: "rgba(255,255,255,0.45)" }]} />
      <View style={{ position: "absolute", top: "7%", bottom: "7%", start: "7%", end: "7%", borderRadius: 14, overflow: "hidden",
        backgroundColor: "rgba(255,255,255,0.35)", borderWidth: 1, borderColor: "rgba(255,255,255,0.95)",
        shadowColor: "#000", shadowOpacity: 0.22, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 5 }}>
        <Image source={{ uri }} resizeMode="contain" onError={onError} style={FILL} accessibilityIgnoresInvertColors />
      </View>
    </View>
  );
}

/** Generated poster, with the organizer's own photo on glass instead when there is one (a broken URL leaves the poster). */
export function PlateImage({ a, className, style }: { a: any; className?: string; style?: any }) {
  const pal = useCol();
  const [bad, setBad] = useState(false);
  const photo = !!a.image_url && !bad;
  return (
    <View className={className} style={[{ overflow: "hidden", backgroundColor: photo ? GLASS_BG : catInk(pal, a.category) }, style]}>
      {photo ? <FittedPhoto uri={a.image_url} onError={() => setBad(true)} /> : <PlateArt a={a} />}
    </View>
  );
}
