import { useT, go, enterAsGuest } from "@/lib/app";
import { welcomeArtSvg } from "@/art/art";
import { Svg } from "@/components/shared/Svg";
import { PlateBtn, OutlineBtn, TextLink, Mark } from "@/components/auth/buttons";

export default function WelcomeScreen() {
  const t = useT();
  return (
    <section className="flex min-h-[min(calc(100dvh-48px),760px)] flex-col items-center justify-center px-0 py-3 text-center">
      <h1 className="m-0 font-display text-[calc(64px*var(--text-scale))] font-black leading-[.95] tracking-[-0.05em] text-primary"><Mark /></h1>
      <p className="mt-3 font-display text-[calc(19px*var(--text-scale))] font-bold tracking-tight text-balance">{t.welcomeTitle}</p>
      <Svg html={welcomeArtSvg()} className="my-6 block aspect-[5/4] w-full max-w-[300px] overflow-hidden rounded-[22px] [&>svg]:block [&>svg]:size-full" />
      <div className="flex w-full max-w-[340px] flex-col gap-2.5">
        <PlateBtn onClick={() => go("auth", { mode: "signup" })}>{t.welcomeStart}</PlateBtn>
        <OutlineBtn onClick={() => go("auth", { mode: "login" })}>{t.welcomeLogin}</OutlineBtn>
        <TextLink className="mt-1.5 self-center" onClick={enterAsGuest}>{t.guestBtn}</TextLink>
      </div>
    </section>
  );
}
