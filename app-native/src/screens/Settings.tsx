import * as React from "react";
import { useState } from "react";
import { View } from "react-native";
import { Pressable } from "@/components/ui/pressable";
import { S, useT, go, back, doSignOut, isRtl, setLocationEnabled, setAchSound } from "@/lib/app";
import { LANG_NAME, type Lang } from "@/lib/strings";
import { saveProfileField, changeLanguage, changeTheme, changeTextSize } from "@/lib/settings";
import { Icon, useScheme } from "@/components/shared/Svg";
import { PALETTE } from "@/theme";
import { Seg } from "@/components/settings/Seg";
import { PushCard, Toggle } from "@/components/notifs/NotifParts";
import { groupOn, notifPrefs, setGroup, setNotifPrefs } from "@/lib/notifPrefs";
import { pushState } from "@/lib/push";
import { BlockedList, DeleteAccount } from "@/components/settings/AccountSafety";
import type { NGroup } from "@/lib/notifTexts";
import { Text } from "@/components/ui/text";
import { ScreenTitle, SectionTitle } from "@/components/ui/headings";
import { Button } from "@/components/ui/button";
import { RecoveryRow } from "@/components/settings/RecoveryRow";

const Group = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <View className="w-full gap-[9px]">
    <Text display weight="700" size={11} className="mx-0.5 text-ink-faint" style={{ letterSpacing: 1 }}>{label}</Text>
    <View className="w-full overflow-hidden rounded-2xl border border-border bg-card">
      {React.Children.toArray(children).map((c, i) => <View key={i} className={i > 0 ? "border-t border-border" : ""}>{c}</View>)}
    </View>
  </View>
);
const Row = ({ title, hint, stack, children }: { title: string; hint?: string; stack?: boolean; children: React.ReactNode }) => (
  <View className={`w-full gap-3.5 px-4 py-[15px] ${stack ? "" : "flex-row items-center justify-between"}`}>
    <View className="min-w-0 shrink gap-[3px]">
      <Text weight="700" size={15}>{title}</Text>
      {hint ? <Text size={12.5} className="text-ink-faint">{hint}</Text> : null}
    </View>
    {children}
  </View>
);

/** Language picker: a button that opens an inline list (the native counterpart of the web dropdown). */
function LangPicker() {
  const [open, setOpen] = useState(false);
  const pal: any = PALETTE[useScheme()];
  return (
    <View className="min-w-[130px]">
      <Pressable trackFrom="Settings" accessibilityRole="combobox" accessibilityState={{ expanded: open }} trackAs="language" onPress={() => setOpen(o => !o)}
        className="h-10 flex-row items-center justify-between gap-2 rounded-xl border border-border bg-card px-3">
        <Text weight="600">{LANG_NAME[S.lang]}</Text>
        <Icon name="chevron" size={14} color={pal.ink} strokeWidth={2.1} />
      </Pressable>
      {open && (
        <View className="mt-1 overflow-hidden rounded-xl border border-border bg-popover">
          {(Object.keys(LANG_NAME) as Lang[]).map(l => (
            <Pressable trackFrom="Settings" key={l} accessibilityRole="menuitem" trackAs={"language_" + l} onPress={() => { setOpen(false); changeLanguage(l); }}
              className={`min-h-10 justify-center px-3 ${l === S.lang ? "bg-accent" : ""}`}>
              <Text weight={l === S.lang ? "700" : "400"}>{LANG_NAME[l]}</Text>
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );
}

const KINDS: NGroup[] = ["chats", "crews", "meetings", "follows", "saved", "picks"];
/** What may be announced, and when. The server reads the same choices before every push. */
function NotifGroup() {
  const t: any = useT(); const p = notifPrefs();
  return (
    <Group label={t.ntTitle}>
      <View className="gap-1 px-4 py-[15px]">{pushState() === "granted" ? <Text size={12.5} className="text-ink-soft">{t.ntOn}</Text> : <PushCard always />}</View>
      {KINDS.map(g => <Row key={g} title={t.ntKinds[g][0]} hint={t.ntKinds[g][1]}><Toggle on={groupOn(g)} label={t.ntKinds[g][0]} trackAs={"notif_" + g} onChange={v => setGroup(g, v)} /></Row>)}
      <Row title={t.ntQuiet} hint={t.ntQuietHint}><Toggle on={p.quiet} label={t.ntQuiet} trackAs="notif_quiet" onChange={v => setNotifPrefs({ quiet: v })} /></Row>
      <Row title={t.ntShabbat} hint={t.ntShabbatHint}><Toggle on={p.shabbat} label={t.ntShabbat} trackAs="notif_shabbat" onChange={v => setNotifPrefs({ shabbat: v })} /></Row>
      <Row title={t.ntPreviews} hint={t.ntPreviewsHint}><Toggle on={p.previews} label={t.ntPreviews} trackAs="notif_previews" onChange={v => setNotifPrefs({ previews: v })} /></Row>
    </Group>
  );
}

export default function SettingsScreen() {
  const t = useT();
  const pal: any = PALETTE[useScheme()];
  const theme = (S.userProfile?.theme_pref || S.theme || "system") as any;
  const size = (S.userProfile?.text_size || S.textSize || "medium") as any;
  const isPrivate = S.userProfile?.is_private !== false;
  const loggedIn = !!S.currentUserId;
  return (
    <View className="gap-5">
      {(
        <Pressable trackFrom="Settings" accessibilityRole="button" trackAs="back" onPress={() => back("profile")} className="flex-row items-center gap-1.5 self-start py-1.5">
          <Icon name={isRtl() ? "chevronBack" : "chevron"} size={16} color={pal["ink-soft"]} strokeWidth={2.1} />
          <Text weight="700" size={14} className="text-ink-soft">{t.profileTitle}</Text>
        </Pressable>
      )}
      <ScreenTitle>{t.settingsTitle}</ScreenTitle>

      {loggedIn && (
        <Group label={t.accountGroup}>
          <Row stack title={t.privateProfileLabel} hint={t.privateProfileHint}>
            <Seg trackAs="private" value={isPrivate ? "true" : "false"} onChange={v => saveProfileField("is_private", v === "true")}
              options={[
                { value: "true", label: t.privateOn, icon: <Icon name="lock" size={16} color={isPrivate ? pal.bg : pal["ink-soft"]} strokeWidth={2.1} /> },
                { value: "false", label: t.privateOff, icon: <Icon name="users" size={16} color={!isPrivate ? pal.bg : pal["ink-soft"]} strokeWidth={2.1} /> },
              ]} />
          </Row>
          <Row stack title={t.crewAskLabel} hint={t.crewAskHint}>
            <Seg trackAs="crew_join" value={S.userProfile?.crew_join_ask ? "ask" : "auto"} onChange={v => saveProfileField("crew_join_ask", v === "ask")}
              options={[{ value: "auto", label: t.crewAskAuto }, { value: "ask", label: t.crewAskAsk }]} />
          </Row>
          <RecoveryRow />
        </Group>
      )}

      {loggedIn && <NotifGroup />}

      <Group label={t.permsGroup}>
        <Row title={t.permLocation}
          hint={S.locStatus === "granted" ? t.permLocOn : S.locStatus === "off" ? t.permLocOffApp : S.locStatus === "asking" ? t.locAsking
            : S.locStatus === "denied" ? t.permLocDeniedTap : t.permLocOff}>
          {S.locStatus === "granted"
            ? <Button trackFrom="Settings" variant="outline" size="sm" label={t.permTurnOff} trackAs="location_off" onPress={() => setLocationEnabled(false)} />
            : <Button trackFrom="Settings" size="sm" label={S.locStatus === "asking" ? t.locAsking : t.permAllow} disabled={S.locStatus === "asking"} trackAs="location_on" onPress={() => setLocationEnabled(true)} />}
        </Row>
      </Group>

      <Group label={t.displayGroup}>
        <Row stack title={t.themeLabel}>
          <Seg trackAs="theme" value={theme} onChange={changeTheme}
            options={[{ value: "light", label: t.themeLight }, { value: "dark", label: t.themeDark }, { value: "system", label: t.themeSystem }]} />
        </Row>
        <Row title={t.languageLabel}><LangPicker /></Row>
      </Group>

      <Group label={t.accessibilityLabel}>
        <Row stack title={t.textSizeLabel} hint={t.textSizeHint}>
          <Seg trackAs="text_size" value={size} onChange={changeTextSize}
            options={[{ value: "small", label: t.textSizeSmall }, { value: "medium", label: t.textSizeMedium }, { value: "large", label: t.textSizeLarge }]} />
        </Row>
      </Group>

      {loggedIn && (
        <Group label={t.soundGroup}>
          <Row stack title={t.soundLabel} hint={t.soundHint}>
            <Seg trackAs="achievement_sound" value={S.achSound ? "on" : "off"} onChange={v => setAchSound(v === "on")}
              options={[{ value: "on", label: t.soundOn }, { value: "off", label: t.soundOff }]} />
          </Row>
        </Group>
      )}

      <Group label={t.rtMore}>
        <Row title={t.rtTitle}><Button trackFrom="Settings" variant="outline" size="sm" label={t.setOpen} trackAs="rights" onPress={() => go("rights")} /></Row>
        <Row title={t.cfTitle}><Button trackFrom="Settings" variant="outline" size="sm" label={t.setOpen} trackAs="contact" onPress={() => go("contact")} /></Row>
      </Group>

      {loggedIn && (
        <Group label={t.accountGroup}>
          <Row stack title={t.sfBlockedTitle}><BlockedList /></Row>
          <Row stack title={t.dlTitle} hint={t.dlHint}><DeleteAccount /></Row>
        </Group>
      )}

      <Button trackFrom="Settings" variant="outline" trackAs={loggedIn ? "sign_out" : "exit_guest"} onPress={() => doSignOut()} label={loggedIn ? t.signOut : t.guestExitBtn}
        className="min-h-[52px] w-full border border-destructive" labelClassName="font-display text-destructive" />
    </View>
  );
}
