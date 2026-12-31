import { useEffect, useState } from "react";
import { View } from "react-native";
import { passwordProblem, toast, useT } from "@/lib/app";
import { finishReset, recoveryOn, startReset } from "@/lib/recovery";
import { onInnerBack } from "@/lib/backNav";
import { CodeStep, Label, Problem } from "@/components/auth/CodeStep";
import { PasswordInput } from "@/components/auth/PasswordInput";
import { SignInReport } from "@/components/auth/SignInReport";
import { PlateBtn, TextLink } from "@/components/auth/buttons";
import { Input } from "@/components/ui/input";
import { Text } from "@/components/ui/text";

type Step = "wait" | "name" | "code" | "report";

/** A forgotten password: the username, the code from the email with a new password, and at any point a report to the team. */
export function Forgot({ username, onClose }: { username: string; onClose: (name?: string) => void }) {
  const t = useT();
  const [step, setStep] = useState<Step>("wait"), [noEmail, setNoEmail] = useState(false);
  const [name, setName] = useState(username), [code, setCode] = useState(""), [password, setPassword] = useState("");
  const [error, setError] = useState(""), [trouble, setTrouble] = useState("asked"), [bad, setBad] = useState<"" | "name" | "code" | "password">(""), [busy, setBusy] = useState(false);
  useEffect(() => { let here = true; recoveryOn().then(on => { if (!here) return; if (!on) { setNoEmail(true); setTrouble("no email service"); } setStep(on ? "name" : "report"); }); return () => { here = false; }; }, []);
  useEffect(() => onInnerBack(() => { if (step === "code" || (step === "report" && !noEmail)) { setStep("name"); setError(""); return true; } onClose(); return true; }), [step, noEmail]); // eslint-disable-line react-hooks/exhaustive-deps
  const wrong = (e: string, where: typeof bad) => { setError(e === "password" ? passwordProblem(password) || t.errPasswordRule : t.rcErr[e] || t.rcErr.server); setBad(where); setTrouble(`${step}: ${e}`); };

  const ask = async () => {
    if (busy) return;
    if (!name.trim()) { setError(t.errNeedUsername); setBad("name"); return; }
    setBusy(true); setError(""); setBad("");
    const a = await startReset(name.trim()); setBusy(false);
    if (a.ok) { setStep("code"); setTrouble("code: waiting"); } else wrong(a.error, "");
  };
  const save = async () => {
    if (busy) return;
    if (code.length !== 8) { setError(t.rcErr.code); setBad("code"); return; }
    const p = passwordProblem(password); if (p) { setError(p); setBad("password"); return; }
    setBusy(true); setError(""); setBad("");
    const a = await finishReset(name.trim(), code, password); setBusy(false);
    if (a.ok) { toast(t.fgDone); onClose(name.trim()); } else wrong(a.error, a.error === "code" ? "code" : a.error === "password" ? "password" : "");
  };
  if (step === "wait") return <View className="min-h-[120px]" />;
  return (
    <View className="w-full gap-4">
      <Text display weight="800" size={27} className="text-center">{step === "report" ? t.srTitle : t.fgTitle}</Text>
      {step === "report" ? <SignInReport username={name.trim()} trouble={trouble} noEmail={noEmail} onSent={() => onClose()} /> : (
        <>
          <Text className="text-ink-soft">{step === "name" ? t.fgSub : t.fgSent}</Text>
          {step === "name" ? (
            <View className="gap-[7px]"><Label>{t.usernameLabel}</Label>
              <Input accessibilityLabel={t.usernameLabel} value={name} onChangeText={v => { setName(v); setError(""); setBad(""); }} invalid={bad === "name"} maxLength={20} autoCapitalize="none" autoCorrect={false} autoComplete="username"
                className="h-[54px]" style={{ textAlign: "left", writingDirection: "ltr" }} returnKeyType="go" onSubmitEditing={ask} /></View>
          ) : (
            <>
              <CodeStep code={code} onCode={v => { setCode(v); setBad(""); }} bad={bad === "code"} onAgain={() => { setCode(""); void ask(); }} />
              <View className="gap-[7px]"><Label>{t.fgNew}</Label>
                <PasswordInput accessibilityLabel={t.fgNew} autoComplete="new-password" value={password} invalid={bad === "password"} onChangeText={(v: string) => { setPassword(v); setBad(""); }} returnKeyType="go" onSubmitEditing={save} />
                <Text size={12.5} className="text-ink-faint">{t.passwordHint}</Text></View>
            </>)}
          <Problem text={error} />
          <PlateBtn label={step === "name" ? t.rcSend : t.fgSave} trackAs={step === "name" ? "forgot_send" : "forgot_save"} disabled={busy} onPress={step === "name" ? ask : save} />
          <TextLink className="self-center" html={t.fgStuck} trackAs="forgot_report" onPress={() => { setError(""); setStep("report"); }} />
        </>)}
      <TextLink className="self-center" html={`<b>${t.fgBack}</b>`} trackAs="forgot_back" onPress={() => onClose()} />
    </View>
  );
}
