import { S, useT, back, doSignOut, isRtl } from "@/lib/app";
import { LANG_NAME, type Lang } from "@/lib/strings";
import { saveProfileField, changeLanguage, changeTheme, changeTextSize } from "@/lib/settings";
import { Icon } from "@/components/shared/Svg";
import { Seg } from "@/components/settings/Seg";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const Group = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <section className="flex w-full flex-col gap-[9px]">
    <p className="mx-0.5 font-display text-[calc(11px*var(--text-scale))] font-bold tracking-[0.09em] text-ink-faint">{label}</p>
    <div className="flex w-full flex-col overflow-hidden rounded-2xl border-[1.5px] bg-card [&>*+*]:border-t-[1.5px]">{children}</div>
  </section>
);
const Row = ({ title, hint, stack, children }: { title: string; hint?: string; stack?: boolean; children: React.ReactNode }) => (
  <div className={`flex w-full gap-3.5 px-4 py-[15px] ${stack ? "flex-col items-stretch gap-3" : "items-center justify-between"}`}>
    <div className="flex min-w-0 flex-col gap-[3px]">
      <b className="text-[calc(15px*var(--text-scale))] font-bold">{title}</b>
      {hint && <span className="text-[calc(12.5px*var(--text-scale))] leading-normal text-ink-faint text-pretty">{hint}</span>}
    </div>
    {children}
  </div>
);

export default function SettingsScreen() {
  const t = useT();
  const theme = (S.userProfile?.theme_pref || S.theme || "system") as any;
  const size = (S.userProfile?.text_size || S.textSize || "medium") as any;
  const isPrivate = S.userProfile?.is_private !== false;
  const loggedIn = !!S.currentUserId;
  return (
    <>
      {loggedIn && (
        <div className="flex items-center">
          <button type="button" onClick={() => back("profile")} className="inline-flex items-center gap-1.5 py-1.5 text-[calc(14px*var(--text-scale))] font-bold text-ink-soft hover:text-ink">
            <Icon name={isRtl() ? "chevronBack" : "chevron"} size="sm" />{t.profileTitle}
          </button>
        </div>
      )}
      <h1 className="display display-lg">{t.settingsTitle}</h1>

      {loggedIn && (
        <Group label={t.accountGroup}>
          <Row stack title={t.privateProfileLabel} hint={t.privateProfileHint}>
            <Seg value={isPrivate ? "true" : "false"} onChange={v => saveProfileField("is_private", v === "true")}
              options={[{ value: "true", label: <><Icon name="lock" size="sm" />{t.privateOn}</> }, { value: "false", label: <><Icon name="users" size="sm" />{t.privateOff}</> }]} />
          </Row>
        </Group>
      )}

      <Group label={t.displayGroup}>
        <Row stack title={t.themeLabel}>
          <Seg value={theme} onChange={changeTheme}
            options={[{ value: "light", label: t.themeLight }, { value: "dark", label: t.themeDark }, { value: "system", label: t.themeSystem }]} />
        </Row>
        <Row title={t.languageLabel}>
          <Select value={S.lang} onValueChange={v => changeLanguage(v as Lang)}>
            <SelectTrigger className="h-10 w-auto min-w-[130px] rounded-xl border-[1.5px] bg-card font-semibold"><SelectValue /></SelectTrigger>
            <SelectContent>
              {(Object.keys(LANG_NAME) as Lang[]).map(l => <SelectItem key={l} value={l}>{LANG_NAME[l]}</SelectItem>)}
            </SelectContent>
          </Select>
        </Row>
      </Group>

      <Group label={t.accessibilityLabel}>
        <Row stack title={t.textSizeLabel} hint={t.textSizeHint}>
          <Seg value={size} onChange={changeTextSize}
            options={[{ value: "small", label: t.textSizeSmall }, { value: "medium", label: t.textSizeMedium }, { value: "large", label: t.textSizeLarge }]} />
        </Row>
      </Group>

      <Button variant="outline" onClick={() => doSignOut()}
        className="h-auto min-h-[52px] w-full rounded-full border-[1.5px] border-destructive bg-transparent font-display font-bold text-destructive hover:bg-destructive/10">
        {loggedIn ? t.signOut : t.guestExitBtn}
      </Button>
    </>
  );
}
