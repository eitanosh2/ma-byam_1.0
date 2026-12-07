import { useState } from "react";
import { Image, View } from "react-native";
import { PlateArt } from "@/components/shared/Svg";
import { catInk, useCol } from "@/lib/home";

/** Generated poster, with the organizer's own photo on top when there is one (a broken URL removes itself and leaves the poster). */
export function PlateImage({ a, className, style }: { a: any; className?: string; style?: any }) {
  const pal = useCol();
  const [bad, setBad] = useState(false);
  return (
    <View className={className} style={[{ overflow: "hidden", backgroundColor: catInk(pal, a.category) }, style]}>
      <PlateArt a={a} />
      {a.image_url && !bad ? <Image source={{ uri: a.image_url }} resizeMode="cover" onError={() => setBad(true)}
        style={{ position: "absolute", top: 0, bottom: 0, start: 0, end: 0 }} accessibilityIgnoresInvertColors /> : null}
    </View>
  );
}
