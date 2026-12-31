import { useEffect, useState } from "react";
import { View } from "react-native";
import { useT } from "@/lib/app";
import { useCol } from "@/lib/home";
import { Icon } from "@/components/shared/Svg";
import { Input } from "@/components/ui/input";
import { Text } from "@/components/ui/text";
import { TextLink } from "@/components/auth/buttons";

/** What went wrong, read out at once. */
export function Problem({ text }: { text: string }) {
  const pal = useCol();
  return text ? (
    <View accessibilityRole="alert" className="flex-row items-start gap-2">
      <View className="mt-px"><Icon name="alert" size={16} color={pal.danger} strokeWidth={2.1} /></View>
      <Text size={13.5} weight="600" className="flex-1 text-destructive">{text}</Text>
    </View>) : null;
}
export const Label = ({ children }: { children: string }) => <Text weight="700" size={13} className="text-ink-soft">{children}</Text>;

/** The code from the email, and asking for another one after a minute. */
export function CodeStep({ code, onCode, onAgain, bad }: { code: string; onCode: (v: string) => void; onAgain: () => void; bad?: boolean }) {
  const t = useT(); const [left, setLeft] = useState(60);
  useEffect(() => { if (left <= 0) return; const x = setTimeout(() => setLeft(left - 1), 1000); return () => clearTimeout(x); }, [left]);
  return (
    <View className="gap-[7px]">
      <Label>{t.rcCode}</Label>
      <Input accessibilityLabel={t.rcCode} value={code} invalid={bad} onChangeText={v => onCode(v.replace(/\D/g, "").slice(0, 8))} inputMode="numeric" autoComplete="one-time-code" textContentType="oneTimeCode"
        className="h-[54px]" style={{ textAlign: "center", writingDirection: "ltr", letterSpacing: 6, fontSize: 20 }} />
      {left > 0 ? <Text size={12.5} className="text-ink-faint">{t.rcAgainIn(left)}</Text>
        : <TextLink className="self-start" html={`<b>${t.rcAgain}</b>`} trackAs="code_again" onPress={() => { setLeft(60); onAgain(); }} />}
    </View>
  );
}
