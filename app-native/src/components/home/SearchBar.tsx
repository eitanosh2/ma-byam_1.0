import { useState } from "react";
import { TextInput, View } from "react-native";
import { Icon } from "@/components/shared/Svg";
import { useApp } from "@/lib/app";
import { textScale } from "@/lib/scale";
import { useCol } from "@/lib/home";

export function SearchBar({ value, onChange, onSubmit, placeholder, label }: { value: string; onChange: (v: string) => void; onSubmit?: () => void; placeholder: string; label?: string }) {
  useApp();
  const pal = useCol();
  const [focus, setFocus] = useState(false);
  return (
    <View className="min-h-[54px] min-w-0 flex-1 flex-row items-center gap-2.5 rounded-2xl border-[1.5px] bg-card px-[18px]"
      style={{ borderColor: focus ? pal.accent : pal.line }}>
      <Icon name="search" size={20} color={focus ? pal.accent : pal["ink-faint"]} />
      <TextInput value={value} onChangeText={onChange} onSubmitEditing={onSubmit} returnKeyType="search" placeholder={placeholder} placeholderTextColor={pal["ink-faint"]}
        accessibilityLabel={label || placeholder} onFocus={() => setFocus(true)} onBlur={() => setFocus(false)}
        style={{ flex: 1, minWidth: 0, paddingVertical: 15, color: pal.ink, fontFamily: "Assistant_600SemiBold", fontSize: 15.5 * textScale(), textAlign: "auto", outlineStyle: "none" } as any} />
    </View>
  );
}
