import { useState } from "react";
import { View } from "react-native";
import { toast, useT } from "@/lib/app";
import { sendSigninReport } from "@/lib/recovery";
import { Label, Problem } from "@/components/auth/CodeStep";
import { PlateBtn } from "@/components/auth/buttons";
import { Input } from "@/components/ui/input";
import { Text } from "@/components/ui/text";

/** A message to the team from someone who cannot log in. The only thing the app writes without an account. */
export function SignInReport({ username, trouble, noEmail, onSent }: { username: string; trouble: string; noEmail: boolean; onSent: () => void }) {
  const t = useT();
  const [name, setName] = useState(username), [body, setBody] = useState(""), [reply, setReply] = useState("");
  const [error, setError] = useState(""), [busy, setBusy] = useState(false);
  const send = async () => {
    if (busy) return;
    if (body.trim().length < 3) { setError(t.cfShort); return; }
    setBusy(true); setError("");
    const ok = await sendSigninReport(name.trim(), body.trim(), reply.trim(), trouble);
    setBusy(false);
    if (ok) { toast(t.srSent); onSent(); } else setError(t.cfFailed);
  };
  return (
    <View className="w-full gap-4">
      <Text className="text-ink-soft">{noEmail ? t.srOff + " " + t.srSub : t.srSub}</Text>
      <View className="gap-[7px]"><Label>{t.usernameLabel}</Label>
        <Input accessibilityLabel={t.usernameLabel} value={name} onChangeText={setName} maxLength={40} autoCapitalize="none" autoCorrect={false} style={{ textAlign: "left", writingDirection: "ltr" }} /></View>
      <View className="gap-[7px]"><Label>{t.srBody}</Label>
        <Input accessibilityLabel={t.srBody} value={body} onChangeText={v => { setBody(v); setError(""); }} multiline maxLength={1000} className="min-h-[110px] py-3" style={{ textAlignVertical: "top" }} /></View>
      <View className="gap-[7px]"><Label>{t.srReply}</Label>
        <Input accessibilityLabel={t.srReply} value={reply} onChangeText={setReply} maxLength={100} autoCapitalize="none" />
        <Text size={12.5} className="text-ink-faint">{t.srReplyHint}</Text></View>
      <Problem text={error} />
      <PlateBtn label={t.cfSend} trackAs="signin_report_send" disabled={busy} onPress={send} />
    </View>
  );
}
