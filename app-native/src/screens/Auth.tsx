import { useRef, useState } from "react";
import { Pressable, View } from "react-native";
import { useT, S, goRoot, signUp, logIn, usernameProblem, passwordProblem, usernameTaken, isRtl } from "@/lib/app";
import { authArtSvg, loginArtSvg } from "@/art/art";
import { Svg, Icon, useScheme } from "@/components/shared/Svg";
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

  const switchMode = () => { setMode(signup ? "login" : "signup"); setUMsg(null); setPMsg(null); setError(""); setErrField(""); };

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
      setUMsg({ text: taken ? t.errUsernameTaken : t.usernameAvailable, ok: !taken });
    } catch { /* offline: checked again on submit */ }
  }

  async function submit() {
    if (busy) return;
    const name = username.trim();
    if (signup) {
      const u = usernameProblem(name), p = passwordProblem(password);
      setUMsg(u ? { text: u } : null); setPMsg(p ? { text: p } : null);
      if (u || p) { (u ? uRef : pRef).current?.focus(); return; }
    } else if (!name || !password) return;
    setBusy(true); setError(""); setErrField("");
    const res = signup ? await signUp(name, password) : await logIn(name, password);
    setBusy(false);
    if (res.ok) return;
    if (signup && res.field === "username") { setUMsg({ text: res.msg! }); uRef.current?.focus(); return; }
    setError(res.msg || ""); setErrField(res.field || "");
  }

  const msgCls = (m: Msg | null) => (m?.ok ? "text-forest" : "text-destructive");
  const bad = (m: Msg | null, f: string) => !!((m && !m.ok) || errField === f);

  return (
    <View className={signup ? "w-full items-stretch pb-6 pt-1" : "w-full items-stretch"}>
      <View className={signup ? "min-h-12 items-center justify-center" : "absolute inset-x-0 top-0 z-10"}>
        {signup ? <Mark size={40} /> : null}
        <Pressable accessibilityRole="button" accessibilityLabel={signup ? t.backLabel : t.mapClose} onPress={() => goRoot("welcome")}
          className="absolute size-[38px] items-center justify-center rounded-xl border border-border bg-card" style={{ [signup && isRtl() ? "right" : "left"]: 0, top: signup ? 5 : 0 }}>
          <Icon name={signup ? (isRtl() ? "chevronBack" : "chevron") : "x"} size={signup ? 16 : 18} color={pal.ink} strokeWidth={2.1} />
        </Pressable>
      </View>
      <View className="mb-3 mt-1 self-center overflow-hidden rounded-[22px]" style={{ aspectRatio: 4 / 3, width: signup ? 260 : 124 }}>
        <Svg xml={signup ? authArtSvg() : loginArtSvg()} />
      </View>
      <Text display weight="800" size={signup ? 29 : 22} className="mb-3 text-center">{signup ? t.signupTitle : t.loginTitle}</Text>
      <View className={signup ? "w-full gap-4" : "w-full gap-2.5"}>
        <View className={signup ? "gap-[7px]" : "gap-1"}>
          <Text weight="700" size={13} className="text-ink-soft">{t.usernameLabel}</Text>
          <Input ref={uRef} accessibilityLabel={t.usernameLabel} autoComplete="username" autoCapitalize="none" autoCorrect={false} maxLength={20}
            value={username} invalid={bad(uMsg, "username")} className={(signup ? "h-[54px]" : "h-[44px] min-h-[44px]") + " border px-[18px]"} style={{ textAlign: "left", writingDirection: "ltr" }}
            onChangeText={v => { seq.current++; setUsername(v); if (signup) setUMsg(null); }} onBlur={checkUsername}
            returnKeyType="next" onSubmitEditing={() => pRef.current?.focus()} />
          {uMsg ? <Text size={12.5} weight="600" accessibilityLiveRegion="polite" className={msgCls(uMsg)}>{uMsg.text}</Text> : null}
        </View>
        <View className={signup ? "gap-[7px]" : "gap-1"}>
          <Text weight="700" size={13} className="text-ink-soft">{t.passwordLabel}</Text>
          <Input ref={pRef} accessibilityLabel={t.passwordLabel} secureTextEntry autoComplete={signup ? "new-password" : "current-password"} autoCapitalize="none" maxLength={20}
            value={password} invalid={bad(pMsg, "password")} className={(signup ? "h-[54px]" : "h-[44px] min-h-[44px]") + " border px-[18px]"} style={{ textAlign: "left", writingDirection: "ltr" }}
            onChangeText={v => { setPassword(v); if (signup) setPMsg(null); }}
            onBlur={() => { if (signup && password) { const p = passwordProblem(password); setPMsg(p ? { text: p } : null); } }}
            returnKeyType="go" onSubmitEditing={submit} />
          {pMsg?.text ? <Text size={12.5} weight="600" accessibilityLiveRegion="polite" className={msgCls(pMsg)}>{pMsg.text}</Text> : null}
        </View>
        {error ? (
          <View accessibilityRole="alert" className="flex-row items-start gap-2">
            <View className="mt-px"><Icon name="alert" size={16} color={pal.danger} strokeWidth={2.1} /></View>
            <Text size={13.5} weight="600" className="flex-1 text-destructive">{error}</Text>
          </View>
        ) : null}
        <PlateBtn label={signup ? t.signupSubmit : t.loginSubmit} disabled={busy} onPress={submit} />
      </View>
      <TextLink className={signup ? "mt-3.5 self-center" : "mt-1 self-center"} html={signup ? t.switchToLogin : t.switchToSignup} onPress={switchMode} />
    </View>
  );
}
