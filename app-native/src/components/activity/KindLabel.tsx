import { View } from "react-native";
import { useT } from "@/lib/app";
import { kindLabel } from "@/lib/format";
import { Text } from "@/components/ui/text";
import { catInk, useCol } from "@/lib/home";

/** The small coloured kind label in the ink of the category. */
export function KindLabel({ a }: { a: any }) {
  const t = useT(); const ink = catInk(useCol(), a.category);
  return (
    <View className="flex-row items-center gap-[5px] self-start">
      <View style={{ width: 7, height: 7, borderRadius: 2, backgroundColor: ink }} />
      <Text display weight="700" size={10.5} style={{ color: ink }}>{kindLabel(a, t)}</Text>
    </View>
  );
}
