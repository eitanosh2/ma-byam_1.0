import { forwardRef, useState } from "react";
import { View } from "react-native";
import { useT, isRtl } from "@/lib/app";
import { Pressable } from "@/components/ui/pressable";
import { Input } from "@/components/ui/input";
import { Ic } from "@/components/profile/Ic";

/** A password field with a button that shows what was typed. The limit is far above the real one, so a long password gets a message instead of being cut. */
export const PasswordInput = forwardRef<any, any>(({ style, ...p }, ref) => {
  const t = useT(); const [show, setShow] = useState(false);
  const side = isRtl() ? "left" : "right";
  return (
    <View className="justify-center">
      <Input ref={ref} {...p} secureTextEntry={!show} autoCapitalize="none" autoCorrect={false} maxLength={64}
        className="h-[54px] border" style={[{ textAlign: "left", writingDirection: "ltr", paddingLeft: side === "left" ? 52 : 18, paddingRight: side === "right" ? 52 : 18 }, style]} />
      <Pressable trackFrom="PasswordInput" accessibilityRole="button" accessibilityLabel={show ? t.hidePasswordLabel : t.showPasswordLabel} trackAs="show_password" onPress={() => setShow(!show)}
        style={{ position: "absolute", [side]: 6 }} className="size-11 items-center justify-center"><Ic name={show ? "eyeOff" : "eye"} tone="soft" /></Pressable>
    </View>
  );
});
PasswordInput.displayName = "PasswordInput";
