import { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import { Pressable } from "@/components/ui/pressable";
import { useT, S, go, goRoot, signUp, logIn, usernameProblem, passwordProblem, usernameTaken, isRtl } from "@/lib/app";
import { reportFailedLogin } from "@/lib/tasks";
import { recoveryOn } from "@/lib/recovery";
import { EMAIL_RE } from "@/lib/format";
import type { BotCheckRef } from "@/lib/botCheck";
import { BotCheck } from "@/components/auth/BotCheck";
import { Forgot } from "@/components/auth/Forgot";
import { PasswordInput } from "@/components/auth/PasswordInput";
import { LoginArt } from "@/components/auth/LoginArt";
import { Icon, useScheme } from "@/components/shared/Svg";
import { PALETTE } from "@/theme";
import { PlateBtn, TextLink, Mark } from "@/components/auth/buttons";
import { Input } from "@/components/ui/input";
import { Text } from "@/components/ui/text";

type Msg = { text: string; ok?: boolean };

// A field is judged when the user leaves it or presses the button, never while typing.
export default function AuthScreen() {
  const t = useT();
  const pal: any = PALETTE[useScheme()];
  const [mode, setMode] = useState<"signup" | "login">(S.params?.mode === "login" ? "login" : "signup");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [uMsg, setUMsg] = useState<Msg | null>(null);
  const [pMsg, setPMsg] = useState<Msg | null>(null);
  const [error, setError] = useState("");
  const [errField, setErrField] = useState<"" | "username" | "password">("");
  const [busy, setBusy] = useState(false);
  const seq = useRef(0);
  const uRef = useRef<any>(null);
  const pRef = useRef<any>(null);
  const signup = mode === "signup";
  const [taken, setTaken] = useState(false), [forgot, setForgot] = useState(false);
  const [email, setEmail] = useState(""), [eMsg, setEMsg] = useState(""), [canMail, setCanMail] = useState(false);
  const eRef = useRef<any>(null), bots = useRef<BotCheckRef>(null);
  useEffect(() => { let here = true; recoveryOn().then(on => here && setCanMail(on)); return () => { here = false; }; }, []);

  const switchMode = () => { setMode(signup ? "login" : "signup"); setTaken(false); setEMsg(""); setUMsg(null); setPMsg(null); setError(""); setErrField(""); };

  async function checkUsername() {
    if (!signup) return;
    const name = username.trim();
    const my = ++seq.current;
    if (!name) return;
    const problem = usernameProblem(name);
    if (problem) { setUMsg({ text: problem }); return; }
    try {
      const taken = await usernameTaken(name);
      if (my !== seq.current) return;
      setTaken(taken); setUMsg({ text: taken ? t.errUsernameTaken : t.usernameAvailable, ok: !taken });
    } catch { /* offline: checked again on submit */ }
  }

  async function submit() {
    if (busy) return;
    const name = username.trim();
    if (signup) {
      const u = usernameProblem(name), p = passwordProblem(password);
      setUMsg(u ? { text: u } : null); setPMsg(p ? { text: p } : null);
      const mail = email.trim(), e = canMail && mail && !EMAIL_RE.test(mail) ? t.rcErrEmail : ""; setEMsg(e);
      if (u || p || e) { (u ? uRef : p ? pRef : eRef).current?.focus(); return; }
    } else if (!name || !password) {
      setUMsg(name ? null : { text: t.errNeedUsername }); setPMsg(password ? null : { text: t.errNeedPassword });
      (name ? pRef : uRef).current?.focus(); return;
    }
    setBusy(true); setError(""); setErrField("");
    // A password is never stored longer than 20: accounts made when the field cut it silently still get in with the whole of it.
    let res = signup ? await signUp(name, password, await bots.current?.token()) : await logIn(name, password.slice(0, 20), await bots.current?.token());
    if (signup && res.field === "username") { // taken, maybe by themselves: an earlier try made the account and its answer was lost on the way
      const mine = await logIn(name, password, await bots.current?.token());
      if (mine.ok) res = mine;
    }
    setBusy(false);
    if (res.ok) { if (signup && canMail && email.trim()) go("recovery", { email: email.trim().toLowerCase() }); return; }
    setTaken(signup && res.field === "username");
    if (!signup && res.msg === t.errLoginFailed) reportFailedLogin(name);
    if (signup && res.field === "username") { setUMsg({ text: res.msg! }); uRef.current?.focus(); return; }
    setError(res.msg || ""); setErrField(res.field || "");
  }

  const msgCls = (m: Msg | null) => (m?.ok ? "text-forest" : "text-destructive");
  const bad = (m: Msg | null, f: string) => !!((m && !m.ok) || errField === f);

  const close = () => (forgot ? setForgot(false) : goRoot("welcome"));
  return (
    <View className="w-full items-stretch pb-6 pt-1">
      <View className="min-h-12 items-center justify-center">
        <Mark size={40} />
        <Pressable trackFrom="Auth" accessibilityRole="button" accessibilityLabel={t.mapClose} trackAs="close" onPress={close}
          className="absolute size-[38px] items-center justify-center rounded-xl border border-border bg-card" style={{ [isRtl() ? "right" : "left"]: 0, top: 5 }}>
          <Icon name="x" size={18} color={pal.ink} strokeWidth={2.1} />
        </Pressable>
      </View>
      <LoginArt width={260} />
      {forgot ? <Forgot username={username.trim()} onClose={name => { setForgot(false); setPassword(""); setError(""); setErrField(""); setPMsg(null); if (name) setUsername(name); }} /> : <>
      <Text display weight="800" size={29} className="mb-3 text-center">{signup ? t.signupTitle : t.loginTitle}</Text>
      <View className="w-full gap-4">
        <View className="gap-[7px]">
          <Text weight="700" size={13} className="text-ink-soft">{t.usernameLabel}</Text>
          <Input ref={uRef} accessibilityLabel={t.usernameLabel} autoComplete="username" autoCapitalize="none" autoCorrect={false} maxLength={20}
            value={username} invalid={bad(uMsg, "username")} className={"h-[54px]" + " border px-[18px]"} style={{ textAlign: "left", writingDirection: "ltr" }}
            onChangeText={v => { seq.current++; setUsername(v); setTaken(false); setUMsg(null); }} onBlur={checkUsername}
            returnKeyType="next" onSubmitEditing={() => pRef.current?.focus()} />
          {uMsg ? <Text size={12.5} weight="600" accessibilityLiveRegion="polite" className={msgCls(uMsg)}>{uMsg.text}</Text> : null}
          {signup && taken ? <TextLink className="self-start" html={t.takenMine} trackAs="taken_to_login" onPress={switchMode} /> : null}
        </View>
        <View className="gap-[7px]">
          <Text weight="700" size={13} className="text-ink-soft">{t.passwordLabel}</Text>
          <PasswordInput ref={pRef} accessibilityLabel={t.passwordLabel} autoComplete={signup ? "new-password" : "current-password"}
            value={password} invalid={bad(pMsg, "password")}
            onChangeText={(v: string) => { setPassword(v); setPMsg(null); }}
            onBlur={() => { if (signup && password) { const p = passwordProblem(password); setPMsg(p ? { text: p } : null); } }}
            returnKeyType="go" onSubmitEditing={submit} />
          {pMsg?.text ? <Text size={12.5} weight="600" accessibilityLiveRegion="polite" className={msgCls(pMsg)}>{pMsg.text}</Text> : null}
          {signup ? null : <TextLink className="self-start" html={`<b>${t.forgot}</b>`} trackAs="forgot" onPress={() => { setError(""); setForgot(true); }} />}
        </View>
        {signup && canMail ? (
          <View className="gap-[7px]">
            <Text weight="700" size={13} className="text-ink-soft">{t.rcOptional}</Text>
            <Input ref={eRef} accessibilityLabel={t.rcOptional} inputMode="email" autoComplete="email" autoCapitalize="none" autoCorrect={false} maxLength={254}
              value={email} invalid={!!eMsg} className="h-[54px] border px-[18px]" style={{ textAlign: "left", writingDirection: "ltr" }}
              onChangeText={v => { setEmail(v); setEMsg(""); }} returnKeyType="go" onSubmitEditing={submit} />
            <Text size={12.5} className={eMsg ? "text-destructive" : "text-ink-faint"}>{eMsg || t.rcOptionalHint}</Text>
          </View>
        ) : null}
        <BotCheck ref={bots} />
        {error ? (
          <View accessibilityRole="alert" className="flex-row items-start gap-2">
            <View className="mt-px"><Icon name="alert" size={16} color={pal.danger} strokeWidth={2.1} /></View>
            <Text size={13.5} weight="600" className="flex-1 text-destructive">{error}</Text>
          </View>
        ) : null}
        <PlateBtn label={signup ? t.signupSubmit : t.loginSubmit} disabled={busy} trackAs={signup ? "signup" : "login"} onPress={submit} />
      </View>
      <TextLink className="mt-3.5 self-center" html={signup ? t.switchToLogin : t.switchToSignup} trackAs={signup ? "switch_to_login" : "switch_to_signup"} onPress={switchMode} />
      </>}
    </View>
  );
}
