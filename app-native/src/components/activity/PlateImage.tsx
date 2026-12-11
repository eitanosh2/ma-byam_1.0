import { useEffect, useState } from "react";
import { Image, View } from "react-native";
import { PlateArt } from "@/components/shared/Svg";
import { catInk, useCol } from "@/lib/home";

const FILL = { position: "absolute", top: 0, bottom: 0, start: 0, end: 0 } as const;
/** The frame behind a photo while it loads: white, so a logo never sits on a grey slab. */
export const GLASS_BG = "#FFFFFF";

/** An organizer's photo that fills its frame edge to edge. A photo whose shape is close to the frame's is simply cropped to it (cover);
 *  a very different one (a wide logo in a square) is shown whole over a blurred, full-colour copy of itself, so there is never a grey band
 *  or a floating tile. A broken URL calls onError and the poster shows instead. */
export function FittedPhoto({ uri, onError }: { uri: string; onError: () => void }) {
  const [frame, setFrame] = useState<{ w: number; h: number } | null>(null);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  useEffect(() => {
    let live = true;
    Image.getSize(uri, (w, h) => { if (live && w && h) setSize({ w, h }); }, () => {});
    return () => { live = false; };
  }, [uri]);
  const ratio = frame && size ? (size.w / size.h) / (frame.w / frame.h) : 1;
  const similar = ratio > 0.7 && ratio < 1.45;
  return (
    <View style={FILL} onLayout={e => setFrame({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
      {similar ? null : <Image source={{ uri }} resizeMode="cover" blurRadius={28} style={FILL} accessibilityIgnoresInvertColors />}
      <Image source={{ uri }} resizeMode={similar ? "cover" : "contain"} onError={onError} style={FILL} accessibilityIgnoresInvertColors />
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
