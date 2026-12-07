import { useEffect, useRef, useState } from "react";
import { Alert, Platform, Pressable, View } from "react-native";
import * as ImagePicker from "expo-image-picker";
import { S, useT, useApp, go, goRoot, toast, ACHIEVEMENTS, isRtl, loadSocialCounts } from "@/lib/app";
import { AGE_VALUES } from "@/lib/strings";
import { displayNameOf } from "@/lib/format";
import { isleArtSvg, DETAILS_ISLE, sprigSvg, groveArtSvg, achievementsArtSvg } from "@/art/art";
import { Svg } from "@/components/shared/Svg";
import { Text } from "@/components/ui/text";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Ic } from "@/components/profile/Ic";
import { ProfileBanner, ProfileAvatar } from "@/components/profile/Media";
import { AchBadge } from "@/components/achievements/AchBadge";
import { TextField, SelectField, Chips, CustomChips, AddTopic } from "@/components/fields/Fields";
import { loadProfileState, profileEditSnapshot, saveProfileEdits, uploadProfileMedia, type ProfileState } from "@/lib/profile";
import { cn } from "@/lib/utils";

type Mode = "view" | "details" | "edit" | "achievements";

// The profile is four views on one screen: the page, its details, the edit form and the achievements.
export default function ProfileScreen() {
  const t = useT();
  useApp();
  const [mode, setMode] = useState<Mode>((S.params?.mode as Mode) || "view");
  const [ps, setPs] = useState<ProfileState | null>(null);
  const [counts, setCounts] = useState({ followers: 0, following: 0, pending: 0 });
  const [baseline, setBaseline] = useState("");
  const [password, setPassword] = useState("");

  const reload = async () => {
    const st = await loadProfileState();
    setPs(st);
    setCounts(await loadSocialCounts(S.currentUserId!));
    return st;
  };
  useEffect(() => { if (S.currentUserId) reload(); }, []);
  // A language switch re-derives the grade label from the stored grade code.
  useEffect(() => {
    setPs(p => {
      if (!p) return p;
      const m = t.gradeOptions.find((g: any) => g[0] === p.grade);
      return { ...p, gradeLabel: m ? m[1] : (p.grade || "") };
    });
  }, [S.lang]);

  const enterEdit = () => {
    if (!ps) return;
    const next = { ...ps, displayName: S.userProfile?.display_name || "", isPrivate: S.userProfile?.is_private !== false };
    setPs(next); setPassword("");
    setBaseline(profileEditSnapshot(next, ""));
    setMode("edit");
  };

  if (!ps) return <View className="p-6 items-center"><Text className="text-ink-soft">…</Text></View>;
  if (mode === "view") return <ProfileView ps={ps} counts={counts} onMode={setMode} />;
  if (mode === "details") return <ProfileDetails ps={ps} onMode={setMode} onEdit={enterEdit} />;
  if (mode === "achievements") return <AchievementsPage onBack={() => setMode("view")} />;
  return (
    <ProfileEdit ps={ps} setPs={setPs} baseline={baseline} setBaseline={setBaseline} password={password} setPassword={setPassword}
      onLeave={async () => { await reload(); setMode("details"); }} />
  );
}

function Stat({ n, label, onPress }: { n: number; label: string; onPress?: () => void }) {
  const inner = <><Text display weight="800" size={20}>{n}</Text><Text size={12} className="text-ink-soft">{label}</Text></>;
  return onPress
    ? <Pressable accessibilityRole="button" onPress={onPress} className="items-center px-4 py-1">{inner}</Pressable>
    : <View className="items-center px-4 py-1">{inner}</View>;
}

/** Followers, following and saved. Your own open their lists; on someone else they are counts only. */
export function ProfileStats({ counts, own, userId }: { counts: { followers: number; following: number; saved: number }; own?: boolean; userId?: string }) {
  const t = useT();
  return (
    <View className="flex-row items-center justify-center">
      <Stat n={counts.followers} label={t.followersLabel} onPress={own ? () => go("followList", { kind: "followers", userId: userId || S.currentUserId }) : undefined} />
      <View className="h-7 w-px bg-border" />
      <Stat n={counts.following} label={t.followingLabel} onPress={own ? () => go("followList", { kind: "following", userId: userId || S.currentUserId }) : undefined} />
      <View className="h-7 w-px bg-border" />
      <Stat n={counts.saved} label={t.pinnedLabel} onPress={own ? () => goRoot("favorites") : undefined} />
    </View>
  );
}

function ProfileView({ ps, counts, onMode }: { ps: ProfileState; counts: any; onMode: (m: Mode) => void }) {
  const t = useT();
  const up = S.userProfile;
  const earned = ACHIEVEMENTS.filter(a => S.earnedAchievements.has(a.key));
  return (
    <>
      <View>
        <ProfileBanner seed={up?.username || ""} url={up?.banner_url} />
        <Pressable accessibilityRole="button" accessibilityLabel={t.settingsBtn} onPress={() => go("settings")}
          style={{ position: "absolute", top: 10, end: 10 }} className="size-10 items-center justify-center rounded-full bg-background/90">
          <Ic name="gear" />
        </Pressable>
      </View>
      <View className="items-center gap-1.5" style={{ marginTop: -62 }}>
        <ProfileAvatar u={up} size={96} />
        <Text display weight="800" size={29} className="mt-2.5 text-center">{displayNameOf(up)}</Text>
        <Text size={14} className="text-ink-soft" style={{ writingDirection: "ltr" }}>@{up?.username || ""}</Text>
        <ProfileStats own counts={{ followers: counts.followers, following: counts.following, saved: S.favoriteIds.size }} />
        <Pressable accessibilityRole="button" onPress={() => onMode("details")} className="mt-1 rounded-full bg-secondary px-5 py-2">
          <Text size={14} weight="700">{t.detailsBtn}</Text>
        </Pressable>
      </View>
      <TagsBlock title={t.interestsHeading} values={ps.interestTopics} empty={t.noInterestsYet} />
      <Pressable accessibilityRole="button" onPress={() => goRoot("favorites")} className="min-h-[54px] flex-row items-center gap-3 rounded-full border border-input px-5">
        <Ic name="heart" /><Text weight="700" className="flex-1">{t.favoritesBtn}</Text><Text weight="700" className="text-ink-soft">{S.favoriteIds.size}</Text>
      </Pressable>
      <AchievementsMini defs={earned} title={t.myAchievementsTitle} empty={t.noAchievementsYet} />
      <Button variant="plate" onPress={() => onMode("achievements")}><Ic name="trophy" tone="onAccent" /><Text weight="700" className="text-primary-foreground">{t.achievementsBtn}</Text></Button>
    </>
  );
}

export function TagsBlock({ title, values, empty }: { title: string; values: string[]; empty: string }) {
  return (
    <View className="gap-2.5">
      <Text display weight="700" size={17}>{title}</Text>
      {values.length
        ? <View className="flex-row flex-wrap gap-2">{values.map(v => <View key={v} className="rounded-full bg-secondary px-3.5 py-1.5"><Text size={13} weight="600">{v}</Text></View>)}</View>
        : <Text size={14} className="text-ink-faint">{empty}</Text>}
    </View>
  );
}

/** On a profile an achievement is its mark and its name; the condition is on the achievements page. */
export function AchievementsMini({ defs, title, empty }: { defs: { key: string; icon: string; ink: string }[]; title: string; empty: string }) {
  const t = useT();
  return (
    <View className="gap-2.5">
      <Text display weight="700" size={17}>{title}</Text>
      {defs.length
        ? <View className="flex-row flex-wrap gap-3">{defs.map(def => (
            <View key={def.key} className="w-[22%] items-center gap-1"><AchBadge def={def} earned size="sm" /><Text size={11} weight="600" className="text-center">{t.achievements[def.key][0]}</Text></View>))}</View>
        : <Text size={14} className="text-ink-faint">{empty}</Text>}
    </View>
  );
}

function BackRow({ onBack, children }: { onBack: () => void; children?: React.ReactNode }) {
  const t = useT();
  return (
    <View className="flex-row items-center justify-between">
      <Pressable accessibilityRole="button" onPress={onBack} className="min-h-10 flex-row items-center gap-1.5">
        <Ic name={isRtl() ? "chevronBack" : "chevron"} /><Text weight="700">{t.profileTitle}</Text>
      </Pressable>
      {children}
    </View>
  );
}

function SecHead({ children, count }: { children: React.ReactNode; count?: number }) {
  const t = useT();
  return (
    <View className="flex-row items-center justify-between">
      <View className="flex-row items-center gap-2">
        <Svg xml={sprigSvg()} width={20} height={20} />
        <Text display weight="700" size={15} className="text-forest">{children}</Text>
      </View>
      {count !== undefined ? <Text size={12} className={count ? "text-ink-soft" : "text-ink-faint"}>{count ? t.selectedCount(count) : t.noneSelectedYet}</Text> : null}
    </View>
  );
}

function ProfileDetails({ ps, onMode, onEdit }: { ps: ProfileState; onMode: (m: Mode) => void; onEdit: () => void }) {
  const t = useT();
  const up = S.userProfile;
  const isPrivate = up?.is_private !== false;
  const Cell = ({ label, value }: { label: string; value: string }) => (
    <View className="w-[48%] gap-0.5"><Text size={12} className="text-ink-soft">{label}</Text><Text weight="700">{value || "—"}</Text></View>
  );
  const Tags = ({ values }: { values: string[] }) => values.length
    ? <View className="flex-row flex-wrap gap-2">{values.map(v => <View key={v} className="rounded-full bg-secondary px-3.5 py-1.5"><Text size={13} weight="600">{v}</Text></View>)}</View>
    : <Text size={14} className="text-ink-faint">{t.noneYet}</Text>;
  return (
    <>
      <BackRow onBack={() => onMode("view")}>
        <Pressable accessibilityRole="button" onPress={onEdit} className="min-h-10 flex-row items-center gap-1.5 rounded-full bg-secondary px-4"><Ic name="pencil" size={16} /><Text size={14} weight="700">{t.editBtnShort}</Text></Pressable>
      </BackRow>
      <Svg xml={isleArtSvg(DETAILS_ISLE)} height={150} preserve="xMidYMid meet" />
      <View className="items-center gap-0.5">
        <Text display weight="800" size={29} className="text-center">{displayNameOf(up)}</Text>
        <Text size={14} className="text-ink-soft" style={{ writingDirection: "ltr" }}>@{up?.username || ""}</Text>
      </View>
      <View className="gap-3">
        <SecHead>{t.personalDetailsHeading}</SecHead>
        <View className="flex-row flex-wrap justify-between gap-y-3.5">
          <Cell label={t.firstNameShort} value={ps.firstName} />
          <Cell label={t.lastNameShort} value={ps.lastName} />
          <Cell label={t.ageShort} value={ps.ageRange} />
          <Cell label={t.schoolLabelShort} value={ps.school} />
          <Cell label={t.gradeLabelShort} value={ps.gradeLabel} />
          <Cell label={t.areaShort} value={ps.area} />
        </View>
      </View>
      <View className="flex-row items-center gap-2.5 border-y border-border py-3">
        <Ic name={isPrivate ? "lock" : "users"} tone="soft" /><Text className="text-ink-soft">{t.profileTypeLabel}</Text><Text weight="700">{isPrivate ? t.privateOn : t.privateOff}</Text>
      </View>
      <View className="gap-2.5"><SecHead>{t.interestsHeading}</SecHead><Tags values={ps.interestTopics} /></View>
      <View className="gap-2.5"><SecHead>{t.activityTypesHeading}</SecHead><Tags values={ps.activityTypes} /></View>
      <Svg xml={groveArtSvg()} height={90} preserve="xMidYMax meet" />
    </>
  );
}

function AchievementsPage({ onBack }: { onBack: () => void }) {
  const t = useT();
  const have = ACHIEVEMENTS.filter(a => S.earnedAchievements.has(a.key)).length;
  const rows: (typeof ACHIEVEMENTS)[] = [];
  for (let i = 0; i < ACHIEVEMENTS.length; i += 5) rows.push(ACHIEVEMENTS.slice(i, i + 5));
  return (
    <>
      <BackRow onBack={onBack} />
      <Svg xml={achievementsArtSvg()} height={110} preserve="xMidYMid slice" />
      <View className="items-center gap-1">
        <Text display weight="800" size={29}>{t.achievementsTitle}</Text>
        <Text size={14} className="text-ink-soft">{t.achievementsProgress(have, ACHIEVEMENTS.length)}</Text>
      </View>
      <View className="gap-4">
        {rows.map((row, i) => (
          <View key={i} className="flex-row justify-between">
            {row.map(def => {
              const earned = S.earnedAchievements.has(def.key);
              const [name, desc] = t.achievements[def.key];
              return (
                <View key={def.key} className="items-center gap-1" style={{ width: "19%" }}>
                  <AchBadge def={def} earned={earned} />
                  <Text size={11} weight="700" className={cn("text-center", !earned && "text-ink-faint")}>{name}</Text>
                  <Text size={10} className="text-center text-ink-faint">{desc}</Text>
                </View>
              );
            })}
            {row.length < 5 ? Array.from({ length: 5 - row.length }, (_, k) => <View key={"p" + k} style={{ width: "19%" }} />) : null}
          </View>
        ))}
      </View>
    </>
  );
}

function ProfileEdit({ ps, setPs, baseline, setBaseline, password, setPassword, onLeave }:
  { ps: ProfileState; setPs: (p: ProfileState) => void; baseline: string; setBaseline: (b: string) => void; password: string; setPassword: (p: string) => void; onLeave: () => void }) {
  const t = useT();
  const up = S.userProfile;
  const [nameMsg, setNameMsg] = useState("");
  const [passMsg, setPassMsg] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [busy, setBusy] = useState<"" | "saving" | "saved">("");
  const dirty = profileEditSnapshot(ps, password) !== baseline;
  const set = (patch: Partial<ProfileState>) => setPs({ ...ps, ...patch });
  const timer = useRef<any>(null);
  useEffect(() => () => clearTimeout(timer.current), []);

  const cancel = () => {
    if (!dirty) { onLeave(); return; }
    // The web port uses confirm(); on device an Alert, and window.confirm on web.
    if (Platform.OS === "web") { if (typeof window !== "undefined" && window.confirm(t.discardPrompt)) onLeave(); return; }
    Alert.alert(t.discardPrompt, undefined, [{ text: t.cancelBtn, style: "cancel" }, { text: t.discardBtn, style: "destructive", onPress: onLeave }]);
  };
  const toggle = (key: "interestTopics" | "activityTypes", v: string) =>
    set({ [key]: ps[key].includes(v) ? ps[key].filter(x => x !== v) : [...ps[key], v] } as any);

  const save = async () => {
    setNameMsg(""); setPassMsg(""); setBusy("saving");
    const r = await saveProfileEdits(ps, password, baseline);
    if (!r.ok) {
      setBusy("");
      if (r.field === "displayName") setNameMsg(r.msg);
      else if (r.field === "password") setPassMsg(r.msg);
      else toast(r.msg);
      return;
    }
    setPassword(""); setBaseline(profileEditSnapshot(ps, "")); setBusy("saved");
    timer.current = setTimeout(onLeave, 850);
  };

  // Native-only: expo-image-picker (photo library); the picked uri is uploaded by uploadProfileMedia().
  const pick = async (kind: "avatar" | "banner") => {
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted && Platform.OS !== "web") { toast(t.mediaFailed); return; }
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"], quality: 0.8, allowsEditing: true, aspect: kind === "banner" ? [3, 1] : [1, 1],
      });
      if (res.canceled || !res.assets?.[0]) return;
      const a = res.assets[0];
      await uploadProfileMedia({ uri: a.uri, mimeType: a.mimeType, fileName: a.fileName, fileSize: a.fileSize }, kind);
    } catch (e) { console.error(e); toast(t.mediaFailed); }
  };

  const SaveBtn = () => (
    <Pressable accessibilityRole="button" disabled={!dirty || busy === "saving"} onPress={save}
      className={cn("min-h-10 flex-row items-center gap-1.5 rounded-full px-5", busy === "saved" ? "bg-forest" : "bg-primary", (!dirty && busy !== "saved") && "opacity-40")}>
      {busy === "saved" ? <Ic name="check" tone="onAccent" size={16} /> : null}
      <Text size={14} weight="700" className="text-primary-foreground">{busy === "saving" ? t.savingBtn : busy === "saved" ? t.savedMsg : t.saveBtn}</Text>
    </Pressable>
  );

  return (
    <>
      {/* The web edit bar sticks to the top while scrolling; inside the shared ScrollView it scrolls away, so Save is repeated at the foot. */}
      <View className="flex-row items-center justify-between">
        <Pressable accessibilityRole="button" accessibilityLabel={t.cancelBtn} onPress={cancel} className="size-10 items-center justify-center"><Ic name="x" /></Pressable>
        <Text display weight="700" size={17}>{t.editProfileTitle}</Text>
        <SaveBtn />
      </View>

      <View>
        <ProfileBanner seed={up?.username || ""} url={up?.banner_url} />
        <Pressable accessibilityRole="button" onPress={() => pick("banner")} style={{ position: "absolute", top: 10, end: 10 }}
          className="min-h-9 flex-row items-center gap-1.5 rounded-full bg-background/90 px-3.5"><Ic name="camera" size={16} /><Text size={13} weight="700">{t.bannerChange}</Text></Pressable>
        <View style={{ marginTop: -44, alignSelf: "flex-start", marginStart: 14 }}>
          <ProfileAvatar u={up} size={88} />
          <Pressable accessibilityRole="button" accessibilityLabel={t.avatarChange} onPress={() => pick("avatar")}
            style={{ position: "absolute", bottom: -2, end: -2 }} className="size-9 items-center justify-center rounded-full bg-primary"><Ic name="camera" tone="onAccent" size={17} /></Pressable>
        </View>
      </View>

      <View className="gap-1.5">
        <View className="flex-row gap-3">
          <TextField label={t.displayNameLabel} value={ps.displayName} maxLength={30} placeholder={up?.username || ""} invalid={!!nameMsg}
            onChange={v => { set({ displayName: v }); setNameMsg(""); }} />
          <View className="flex-1 gap-1.5">
            <Text size={12} weight="700" className="text-ink-soft">{t.usernameLabel}</Text>
            <View style={{ borderStyle: "dashed" }} className="min-h-12 flex-row items-center gap-2 rounded-2xl border border-input px-3.5">
              <Ic name="lock" tone="faint" size={16} /><Text className="flex-1 text-ink-soft" numberOfLines={1} style={{ writingDirection: "ltr" }}>{up?.username || ""}</Text>
            </View>
          </View>
        </View>
        {nameMsg ? <Text size={13} className="text-destructive">{nameMsg}</Text> : null}
      </View>

      <View className="gap-3">
        <SecHead>{t.personalDetailsHeading}</SecHead>
        <View className="flex-row gap-3">
          <TextField label={t.firstNameShort} value={ps.firstName} onChange={v => set({ firstName: v })} />
          <TextField label={t.lastNameShort} value={ps.lastName} onChange={v => set({ lastName: v })} />
        </View>
        <View className="flex-row gap-3">
          <SelectField label={t.ageShort} options={AGE_VALUES} value={ps.ageRange} onChange={v => set({ ageRange: v })} />
          <SelectField label={t.gradeLabelShort} options={t.gradeOptions.map((g: any) => g[1])} value={ps.gradeLabel}
            onChange={v => { const m = t.gradeOptions.find((g: any) => g[1] === v); set({ grade: m ? m[0] : null, gradeLabel: v }); }} />
        </View>
        <TextField className="flex-none" label={t.schoolLabelShort} value={ps.school} maxLength={60} onChange={v => set({ school: v })} />
        <SelectField className="flex-none" label={t.areaShort} options={t.areaOptions} value={ps.area} onChange={v => set({ area: v })} />
      </View>

      <View className="gap-1.5">
        <Text size={12} weight="700" className="text-ink-soft">{t.profileTypeLabel}</Text>
        <View className="flex-row rounded-full bg-secondary p-1">
          {[{ priv: true, icon: "lock", label: t.privateOn }, { priv: false, icon: "users", label: t.privateOff }].map(o => {
            const on = ps.isPrivate === o.priv;
            return (
              <Pressable key={String(o.priv)} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => set({ isPrivate: o.priv })}
                className={cn("min-h-10 flex-1 flex-row items-center justify-center gap-1.5 rounded-full", on && "bg-primary")}>
                <Ic name={o.icon} size={16} tone={on ? "onAccent" : "soft"} /><Text size={14} weight="700" className={on ? "text-primary-foreground" : "text-ink-soft"}>{o.label}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <View className="gap-3">
        <SecHead count={ps.interestTopics.length}>{t.interestsHeading}</SecHead>
        <Chips options={t.topicOptions} selected={ps.interestTopics} onToggle={v => toggle("interestTopics", v)} />
        <CustomChips presetOptions={t.topicOptions} selected={ps.interestTopics} onRemove={v => toggle("interestTopics", v)} />
        <AddTopic topics={ps.interestTopics} label={t.addTopicLabel} onAdd={v => set({ interestTopics: [...ps.interestTopics, v] })} />
      </View>

      <View className="gap-3">
        <SecHead count={ps.activityTypes.length}>{t.activityTypesHeading}</SecHead>
        <Chips options={t.activityTypeOptions} selected={ps.activityTypes} onToggle={v => toggle("activityTypes", v)} />
      </View>

      <View className="gap-2">
        <SecHead>{t.changePasswordLabel}</SecHead>
        <Text size={13} className="text-ink-soft">{t.loginNote}</Text>
        <View className="justify-center">
          <Input value={password} onChangeText={v => { setPassword(v); setPassMsg(""); }} placeholder={t.newPasswordPlaceholder} accessibilityLabel={t.newPasswordPlaceholder}
            maxLength={20} secureTextEntry={!showPass} autoCapitalize="none" autoCorrect={false} invalid={!!passMsg}
            style={{ writingDirection: "ltr", textAlign: "left", paddingEnd: 48 }} />
          <Pressable accessibilityRole="button" accessibilityLabel={showPass ? t.hidePasswordLabel : t.showPasswordLabel} onPress={() => setShowPass(!showPass)}
            style={{ position: "absolute", end: 6 }} className="size-10 items-center justify-center"><Ic name={showPass ? "eyeOff" : "eye"} tone="soft" /></Pressable>
        </View>
        <Text size={12} className="text-ink-faint">{t.passwordHint}</Text>
        {passMsg ? <Text size={13} className="text-destructive">{passMsg}</Text> : null}
      </View>

      <View className="items-center gap-3 pt-2">
        <SaveBtn />
        <Pressable accessibilityRole="button" onPress={cancel} className="py-2"><Text size={14} weight="600" className="text-ink-soft underline">{t.discardBtn}</Text></Pressable>
      </View>
    </>
  );
}
