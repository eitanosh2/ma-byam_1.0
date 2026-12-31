import { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import { S, back, go, toast, useT } from "@/lib/app";
import { EMAIL_RE, bidiIsolate } from "@/lib/format";
import { finishVerify, startVerify } from "@/lib/recovery";
import { BackLink } from "@/screens/Rights";
import { CodeStep, Label, Problem } from "@/components/auth/CodeStep";
import { PlateBtn, TextLink } from "@/components/auth/buttons";
import { Input } from "@/components/ui/input";
import { Text } from "@/components/ui/text";
import { ScreenTitle } from "@/components/ui/headings";

/** The address for a forgotten password: typing it, then the code. Opens after a sign-up with params.email (the code goes out by itself), and from Settings. */
export default function Recovery() {
  const t = useT(); const fromSignup: string = S.params?.email || "";
  const [email, setEmail] = useState(fromSignup), [sent, setSent] = useState(!!S.params?.sent), [code, setCode] = useState("");
  const [error, setError] = useState(""), [bad, setBad] = useState(false), [busy, setBusy] = useState(false);
  const started = useRef(false);
  const leave = () => back(fromSignup ? "quiz" : "settings");
  const start = async () => {
    const to = email.trim().toLowerCase();
    if (!EMAIL_RE.test(to)) { setError(t.rcErr.email); setBad(true); return; }
    setBusy(true); setError(""); setBad(false); setCode("");
    const a = await startVerify(to); setBusy(false);
    if (a.ok) { setSent(true); S.params = { ...S.params, sent: true }; } else { setError(t.rcErr[a.error] || t.rcErr.server); if (a.error === "email") { setBad(true); setSent(false); } }
  };
  useEffect(() => { if (fromSignup && !sent && !started.current) { started.current = true; void start(); } }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const confirm = async () => {
    if (code.length !== 8) { setError(t.rcErr.code); setBad(true); return; }
    setBusy(true); setError(""); setBad(false);
    const a = await finishVerify(code); setBusy(false);
    if (a.ok) { toast(t.rcSaved); leave(); } else { setError(t.rcErr[a.error] || t.rcErr.server); setBad(a.error === "code"); }
  };
  return (
    <View className="gap-5">
      {fromSignup ? null : <BackLink label={t.backBtn} />}
      <ScreenTitle sub={sent ? t.rcCodeSent(bidiIsolate(email.trim().toLowerCase())) : t.rcSub}>{t.rcTitle}</ScreenTitle>
      <View className="gap-4">
        {sent ? <CodeStep code={code} onCode={v => { setCode(v); setBad(false); }} bad={bad} onAgain={start} /> : (
          <View className="gap-[7px]"><Label>{t.rcEmail}</Label>
            <Input accessibilityLabel={t.rcEmail} value={email} onChangeText={v => { setEmail(v); setBad(false); setError(""); }} invalid={bad} maxLength={254} inputMode="email" autoComplete="email" autoCapitalize="none" autoCorrect={false}
              className="h-[54px]" style={{ textAlign: "left", writingDirection: "ltr" }} returnKeyType="go" onSubmitEditing={start} /></View>)}
        <Problem text={error} />
        <PlateBtn label={sent ? t.rcConfirm : t.rcSend} trackAs={sent ? "recovery_confirm" : "recovery_send"} disabled={busy} onPress={sent ? confirm : start} />
        {sent ? <TextLink className="self-center" html={`<b>${t.rcOther}</b>`} trackAs="recovery_other" onPress={() => { setSent(false); setError(""); }} /> : null}
        <TextLink className="self-center" html={t.rcStuck} trackAs="recovery_report" onPress={() => go("contact")} />
        {fromSignup ? <TextLink className="self-center" html={`<b>${t.rcLater}</b>`} trackAs="recovery_later" onPress={leave} /> : null}
      </View>
    </View>
  );
}
