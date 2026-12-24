import { useState } from "react";
import { bodyFamily } from "@/components/ui/text";
import { TextInput, View } from "react-native";
import { Icon } from "@/components/shared/Svg";
import { S, useApp, isRtl } from "@/lib/app";
import { textScale } from "@/lib/scale";
import { useCol } from "@/lib/home";
import { SHADOW } from "@/lib/ui";

/** The search pill at the top of Home: white, round, lifted by a soft shadow. */
export function SearchBar({ value, onChange, onSubmit, placeholder, label }: { value: string; onChange: (v: string) => void; onSubmit?: () => void; placeholder: string; label?: string }) {
  useApp();
  const pal = useCol();
  const [focus, setFocus] = useState(false);
  return (
    <View className="min-h-[56px] min-w-0 flex-1 flex-row items-center gap-2.5 rounded-full border bg-card ps-5 pe-4"
      style={[SHADOW.pill, { borderColor: focus ? pal.ink : pal.line }]}>
      <Icon name="search" size={20} color={pal.ink} strokeWidth={2.2} />
      <TextInput {...({ dir: isRtl() ? "rtl" : "ltr" } as any)} value={value} onChangeText={onChange} onSubmitEditing={onSubmit} returnKeyType="search" placeholder={placeholder} placeholderTextColor={pal["ink-soft"]}
        accessibilityLabel={label || placeholder} onFocus={() => setFocus(true)} onBlur={() => setFocus(false)}
        style={{ flex: 1, minWidth: 0, paddingVertical: 16, color: pal.ink, fontFamily: bodyFamily(S.lang, "700"), fontSize: 15 * textScale(), textAlign: isRtl() ? "right" : "left", writingDirection: isRtl() ? "rtl" : "ltr", outlineStyle: "none", outlineWidth: 0 } as any} />
    </View>
  );
}
