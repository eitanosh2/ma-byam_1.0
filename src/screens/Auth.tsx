import { useRef, useState } from "react";
import { useT, S, goRoot, signUp, logIn, usernameProblem, passwordProblem, usernameTaken, isRtl } from "@/lib/app";
import { authArtSvg, loginArtSvg } from "@/art/art";
import { Svg, Icon } from "@/components/shared/Svg";
import { PlateBtn, TextLink, Mark } from "@/components/auth/buttons";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type Msg = { text: string; ok?: boolean };

// A field is judged when the user leaves it or presses the button, never while typing.
export default function AuthScreen() {
  const t = useT();
  const [mode, setMode] = useState<"signup" | "login">(S.params?.mode === "login" ? "login" : "signup");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [uMsg, setUMsg] = useState<Msg | null>(null);
  const [pMsg, setPMsg] = useState<Msg | null>(null);
  const [error, setError] = useState("");
  const [errField, setErrField] = useState<"" | "username" | "password">("");
  const [busy, setBusy] = useState(false);
  const seq = useRef(0);
  const uRef = useRef<HTMLInputElement>(null);
  const pRef = useRef<HTMLInputElement>(null);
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

  async function submit(e: React.FormEvent) {
    e.preventDefault();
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

  const inputCls = "h-[54px] rounded-2xl border-[1.5px] border-border bg-card px-[18px] text-[calc(16px*var(--text-scale))] font-medium text-start aria-invalid:border-destructive";
  const msgCls = (m: Msg | null) => `m-0 text-[calc(12.5px*var(--text-scale))] font-semibold leading-snug ${m?.ok ? "text-forest" : "text-destructive"}`;

  return (
    <section className="flex w-full flex-col items-stretch pb-6 pt-1">
      <div className="relative flex min-h-12 items-center justify-center">
        <Mark className="font-display text-[calc(40px*var(--text-scale))] font-black tracking-[-0.05em] text-primary" />
        <button type="button" aria-label={t.backLabel} onClick={() => goRoot("welcome")}
          className="absolute start-0 top-1/2 grid size-[38px] -translate-y-1/2 place-items-center rounded-xl border-[1.5px] bg-card hover:bg-secondary">
          <Icon name={isRtl() ? "chevronBack" : "chevron"} size="sm" />
        </button>
      </div>
      <Svg html={signup ? authArtSvg() : loginArtSvg()} className="mb-[26px] mt-2.5 block aspect-[4/3] w-full max-w-[300px] self-center overflow-hidden rounded-[22px] [&>svg]:block [&>svg]:size-full" />
      <h1 className="display display-lg mb-4 text-center">{signup ? t.signupTitle : t.loginTitle}</h1>
      <form noValidate onSubmit={submit} className="flex w-full flex-col gap-4">
        <div className="flex flex-col gap-[7px]">
          <Label htmlFor="authUsername" className="text-[calc(13px*var(--text-scale))] font-bold text-ink-soft">{t.usernameLabel}</Label>
          <Input id="authUsername" ref={uRef} dir="ltr" autoComplete="username" autoCapitalize="off" spellCheck={false} maxLength={20} required
            value={username} aria-invalid={(uMsg && !uMsg.ok) || errField === "username" ? true : undefined} className={inputCls}
            onChange={e => { seq.current++; setUsername(e.target.value); if (signup) setUMsg(null); }} onBlur={checkUsername} />
          {uMsg && <p aria-live="polite" className={msgCls(uMsg)}>{uMsg.text}</p>}
        </div>
        <div className="flex flex-col gap-[7px]">
          <Label htmlFor="authPassword" className="text-[calc(13px*var(--text-scale))] font-bold text-ink-soft">{t.passwordLabel}</Label>
          <Input id="authPassword" ref={pRef} type="password" dir="ltr" autoComplete={signup ? "new-password" : "current-password"} maxLength={20} required
            value={password} aria-invalid={(pMsg && !pMsg.ok) || errField === "password" ? true : undefined} className={inputCls}
            onChange={e => { setPassword(e.target.value); if (signup) setPMsg(null); }}
            onBlur={() => { if (signup && password) { const p = passwordProblem(password); setPMsg(p ? { text: p } : null); } }} />
          {pMsg?.text && <p aria-live="polite" className={msgCls(pMsg)}>{pMsg.text}</p>}
        </div>
        {error && (
          <p role="alert" className="flex items-start gap-2 text-[calc(13.5px*var(--text-scale))] font-semibold leading-normal text-destructive">
            <Icon name="alert" size="sm" className="mt-px stroke-destructive" /><span>{error}</span>
          </p>
        )}
        <PlateBtn type="submit" disabled={busy}>{signup ? t.signupSubmit : t.loginSubmit}</PlateBtn>
      </form>
      <TextLink className="mt-3.5 self-center" onClick={switchMode}
        dangerouslySetInnerHTML={{ __html: signup ? t.switchToLogin : t.switchToSignup }} />
    </section>
  );
}
