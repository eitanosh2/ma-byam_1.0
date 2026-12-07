import { useEffect, useRef, useState } from "react";
import { S, useT, useApp, go, goRoot, toast, ACHIEVEMENTS, isRtl } from "@/lib/app";
import { loadSocialCounts } from "@/lib/app";
import { AGE_VALUES } from "@/lib/strings";
import { displayNameOf } from "@/lib/format";
import { isleArtSvg, DETAILS_ISLE, sprigSvg, groveArtSvg, achievementsArtSvg } from "@/art/art";
import { Icon, Svg, Banner } from "@/components/shared/Svg";
import { UserAvatar } from "@/components/shared/UserAvatar";
import { AchBadge } from "@/components/achievements/AchBadge";
import { TextField, SelectField, Chips, CustomChips, AddTopic } from "@/components/fields/Fields";
import { loadProfileState, profileEditSnapshot, saveProfileEdits, uploadProfileMedia, type ProfileState } from "@/lib/profile";
import { cn } from "@/lib/utils";
import "@/components/profile/profile.css";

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
  // Language switches re-derive the grade label from the stored grade code.
  useEffect(() => {
    setPs(p => {
      if (!p) return p;
      const m = t.gradeOptions.find((g: any) => g[0] === p.grade);
      return { ...p, gradeLabel: m ? m[1] : (p.grade || "") };
    });
  }, [S.lang]);

  const switchMode = (m: Mode) => { setMode(m); window.scrollTo({ top: 0 }); };
  const enterEdit = () => {
    if (!ps) return;
    const next = { ...ps, displayName: S.userProfile?.display_name || "", isPrivate: S.userProfile?.is_private !== false };
    setPs(next); setPassword("");
    setBaseline(profileEditSnapshot(next, ""));
    switchMode("edit");
  };

  if (!ps) return <div className="p-6 text-center text-ink-soft">…</div>;
  if (mode === "view") return <ProfileView ps={ps} counts={counts} onMode={switchMode} />;
  if (mode === "details") return <ProfileDetails ps={ps} onMode={switchMode} onEdit={enterEdit} />;
  if (mode === "achievements") return <AchievementsPage onBack={() => switchMode("view")} />;
  return (
    <ProfileEdit ps={ps} setPs={setPs} baseline={baseline} setBaseline={setBaseline} password={password} setPassword={setPassword}
      onLeave={async () => { await reload(); switchMode("details"); }} />
  );
}

function Stat({ n, label, onClick }: { n: number; label: string; onClick?: () => void }) {
  return onClick
    ? <button type="button" className="stat" onClick={onClick}><b className="num">{n}</b><span>{label}</span></button>
    : <span className="stat"><b className="num">{n}</b><span>{label}</span></span>;
}

/** Followers, following and saved. Your own open their lists; on someone else's they are counts only. */
export function ProfileStats({ counts, own, userId }: { counts: { followers: number; following: number; saved: number }; own?: boolean; userId?: string }) {
  const t = useT();
  return (
    <div className="stat-row">
      <Stat n={counts.followers} label={t.followersLabel} onClick={own ? () => go("followList", { kind: "followers", userId: userId || S.currentUserId }) : undefined} />
      <span className="stat-divider" />
      <Stat n={counts.following} label={t.followingLabel} onClick={own ? () => go("followList", { kind: "following", userId: userId || S.currentUserId }) : undefined} />
      <span className="stat-divider" />
      <Stat n={counts.saved} label={t.pinnedLabel} onClick={own ? () => goRoot("favorites") : undefined} />
    </div>
  );
}

function ProfileView({ ps, counts, onMode }: { ps: ProfileState; counts: any; onMode: (m: Mode) => void }) {
  const t = useT();
  const up = S.userProfile;
  const shown = displayNameOf(up);
  const earned = ACHIEVEMENTS.filter(a => S.earnedAchievements.has(a.key));
  return (
    <>
      <div className="profile-banner"><Banner seed={up?.username || ""} url={up?.banner_url} /></div>
      <div className="profile-top profile-top--start">
        <button type="button" className="icon-btn" aria-label={t.settingsBtn} onClick={() => go("settings")}><Icon name="gear" /></button>
      </div>
      <div className="profile-id">
        <UserAvatar u={up} force size={96} className="avatar-lg" />
        <h1 className="display display-lg profile-name">{shown}</h1>
        <p className="profile-handle">@{up?.username || ""}</p>
        <ProfileStats own counts={{ followers: counts.followers, following: counts.following, saved: S.favoriteIds.size }} />
        <button type="button" className="pill-btn" onClick={() => onMode("details")}>{t.detailsBtn}</button>
      </div>
      <TagsBlock title={t.interestsHeading} values={ps.interestTopics} empty={t.noInterestsYet} />
      <button type="button" className="outline-btn profile-wide-btn" onClick={() => goRoot("favorites")}>
        <Icon name="heart" /><span>{t.favoritesBtn}</span><span className="profile-btn-count num">{S.favoriteIds.size}</span>
      </button>
      <AchievementsMini defs={earned} title={t.myAchievementsTitle} empty={t.noAchievementsYet} />
      <button type="button" className="plate-btn profile-wide-btn" onClick={() => onMode("achievements")}><Icon name="trophy" />{t.achievementsBtn}</button>
    </>
  );
}

export function TagsBlock({ title, values, empty }: { title: string; values: string[]; empty: string }) {
  return (
    <section className="profile-block">
      <h2 className="profile-block-title">{title}</h2>
      {values.length
        ? <div className="topic-tags">{values.map(v => <span key={v} className="topic-tag">{v}</span>)}</div>
        : <p className="profile-empty">{empty}</p>}
    </section>
  );
}

/** On a profile an achievement is its mark and its name; the condition is on the achievements page. */
export function AchievementsMini({ defs, title, empty }: { defs: { key: string; icon: string; ink: string }[]; title: string; empty: string }) {
  const t = useT();
  return (
    <section className="profile-block">
      <h2 className="profile-block-title">{title}</h2>
      {defs.length
        ? <div className="ach-mini-grid">{defs.map(def => <div key={def.key} className="ach-mini"><AchBadge def={def} earned size="sm" /><span>{t.achievements[def.key][0]}</span></div>)}</div>
        : <p className="profile-empty">{empty}</p>}
    </section>
  );
}

function BackRow({ onBack, children }: { onBack: () => void; children?: React.ReactNode }) {
  const t = useT();
  return (
    <div className="back-row">
      <button type="button" className="back-btn" onClick={onBack}><Icon name={isRtl() ? "chevronBack" : "chevron"} />{t.profileTitle}</button>
      {children}
    </div>
  );
}

function ProfileDetails({ ps, onMode, onEdit }: { ps: ProfileState; onMode: (m: Mode) => void; onEdit: () => void }) {
  const t = useT();
  const up = S.userProfile;
  const isPrivate = up?.is_private !== false;
  const Cell = ({ label, value }: { label: string; value: string }) => <div className="dt-cell"><span>{label}</span><b>{value || "—"}</b></div>;
  const Tags = ({ values }: { values: string[] }) => values.length
    ? <div className="topic-tags">{values.map(v => <span key={v} className="topic-tag">{v}</span>)}</div>
    : <p className="profile-empty">{t.noneYet}</p>;
  const Head = ({ children }: { children: React.ReactNode }) => <h2 className="dt-head"><Svg html={sprigSvg()} className="contents" />{children}</h2>;
  return (
    <>
      <BackRow onBack={() => onMode("view")}>
        <button type="button" className="pill-btn dt-edit" onClick={onEdit}><Icon name="pencil" />{t.editBtnShort}</button>
      </BackRow>
      <Svg className="dt-isle" html={isleArtSvg(DETAILS_ISLE)} />
      <header className="dt-id">
        <h1 className="display display-lg">{displayNameOf(up)}</h1>
        <span className="dt-handle">@{up?.username || ""}</span>
      </header>
      <section className="dt-sec">
        <Head>{t.personalDetailsHeading}</Head>
        <div className="dt-grid">
          <Cell label={t.firstNameShort} value={ps.firstName} />
          <Cell label={t.lastNameShort} value={ps.lastName} />
          <Cell label={t.ageShort} value={ps.ageRange} />
          <Cell label={t.schoolLabelShort} value={ps.school} />
          <Cell label={t.gradeLabelShort} value={ps.gradeLabel} />
          <Cell label={t.areaShort} value={ps.area} />
        </div>
      </section>
      <section className="dt-sec dt-facts">
        <div className="dt-fact"><Icon name={isPrivate ? "lock" : "users"} /><span>{t.profileTypeLabel}</span><b>{isPrivate ? t.privateOn : t.privateOff}</b></div>
      </section>
      <section className="dt-sec"><Head>{t.interestsHeading}</Head><Tags values={ps.interestTopics} /></section>
      <section className="dt-sec"><Head>{t.activityTypesHeading}</Head><Tags values={ps.activityTypes} /></section>
      <Svg className="dt-grove" html={groveArtSvg()} />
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
      <Svg className="ach-hero" html={achievementsArtSvg()} />
      <header className="ach-head">
        <h1 className="display display-lg">{t.achievementsTitle}</h1>
        <p className="ach-progress">{t.achievementsProgress(have, ACHIEVEMENTS.length)}</p>
      </header>
      <div className="ach-rows">
        {rows.map((row, i) => (
          <div key={i} className="ach-row">
            {row.map(def => {
              const earned = S.earnedAchievements.has(def.key);
              const [name, desc] = t.achievements[def.key];
              return <div key={def.key} className={cn("ach-cell", !earned && "is-locked")}><AchBadge def={def} earned={earned} /><b>{name}</b><span>{desc}</span></div>;
            })}
          </div>
        ))}
      </div>
    </>
  );
}

function SecHead({ children, count }: { children: React.ReactNode; count?: number }) {
  const t = useT();
  const head = <h2 className="dt-head"><Svg html={sprigSvg()} className="contents" />{children}</h2>;
  if (count === undefined) return head;
  return (
    <div className="pf-sec-head">
      {head}
      <span className={cn("pf-sec-count", !count && "is-empty")}>{count ? t.selectedCount(count) : t.noneSelectedYet}</span>
    </div>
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
  const [stuck, setStuck] = useState(false);
  const barRef = useRef<HTMLElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const passRef = useRef<HTMLInputElement>(null);
  const dirty = profileEditSnapshot(ps, password) !== baseline;
  const set = (patch: Partial<ProfileState>) => setPs({ ...ps, ...patch });

  useEffect(() => {
    const on = () => setStuck(!!barRef.current && barRef.current.getBoundingClientRect().top <= 0.5);
    on(); window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);

  const cancel = () => { if (dirty && !confirm(t.discardPrompt)) return; onLeave(); };
  const toggle = (key: "interestTopics" | "activityTypes", v: string) =>
    set({ [key]: ps[key].includes(v) ? ps[key].filter(x => x !== v) : [...ps[key], v] } as any);

  const save = async () => {
    setNameMsg(""); setPassMsg(""); setBusy("saving");
    const r = await saveProfileEdits(ps, password, baseline);
    if (!r.ok) {
      setBusy("");
      if (r.field === "displayName") { setNameMsg(r.msg); nameRef.current?.focus(); }
      else if (r.field === "password") { setPassMsg(r.msg); passRef.current?.focus(); passRef.current?.scrollIntoView({ block: "center", behavior: "smooth" }); }
      else toast(r.msg);
      return;
    }
    setPassword(""); setBaseline(profileEditSnapshot(ps, "")); setBusy("saved");
    setTimeout(onLeave, 850);
  };

  const pickFile = (kind: "avatar" | "banner") => {
    const inp = document.createElement("input");
    inp.type = "file"; inp.accept = "image/*";
    inp.onchange = () => uploadProfileMedia(inp.files?.[0], kind);
    inp.click();
  };
  let step = 0;
  const rise = () => ({ className: "pf-sec ink-in", style: { animationDelay: `${(step++) * 55}ms` } });

  return (
    <>
      <header className={cn("pf-editbar", stuck && "is-stuck")} ref={barRef}>
        <button type="button" className="pf-editbar-x" aria-label={t.cancelBtn} onClick={cancel}><Icon name="x" /></button>
        <span className="pf-editbar-title">{t.editProfileTitle}</span>
        <button type="button" className={cn("pf-editbar-save", busy === "saved" && "is-saved")} disabled={!dirty || busy === "saving"} onClick={save}>
          {busy === "saving" ? <><span className="pf-spinner" />{t.savingBtn}</> : busy === "saved" ? <><Icon name="check" />{t.savedMsg}</> : t.saveBtn}
        </button>
      </header>

      <section {...rise()}>
        <div className="pf-media">
          <div className="profile-banner"><Banner seed={up?.username || ""} url={up?.banner_url} /></div>
          <button type="button" className="pf-media-banner-btn" onClick={() => pickFile("banner")}><Icon name="camera" />{t.bannerChange}</button>
          <div className="pf-avatar-wrap">
            <UserAvatar u={up} force size={96} className="avatar-lg" />
            <button type="button" className="pf-avatar-btn" aria-label={t.avatarChange} onClick={() => pickFile("avatar")}><Icon name="camera" /></button>
          </div>
        </div>
      </section>

      <section {...rise()}>
        <div className="pf-grid">
          <div className="pf-field">
            <label className="pf-field-label" htmlFor="pDisplayName">{t.displayNameLabel}</label>
            <input ref={nameRef} type="text" className="pf-input" id="pDisplayName" value={ps.displayName} maxLength={30} placeholder={up?.username || ""}
              aria-describedby="pDisplayNameMsg" aria-invalid={nameMsg ? true : undefined}
              onChange={e => { set({ displayName: e.target.value }); setNameMsg(""); }} />
          </div>
          <div className="pf-field">
            <span className="pf-field-label">{t.usernameLabel}</span>
            <span className="pf-input pf-fixed"><Icon name="lock" size="sm" /><bdi>{up?.username || ""}</bdi></span>
          </div>
        </div>
        <p className="pf-msg" id="pDisplayNameMsg" role="alert">{nameMsg && <><Icon name="alert" />{nameMsg}</>}</p>
      </section>

      <section {...rise()}>
        <SecHead>{t.personalDetailsHeading}</SecHead>
        <div className="pf-grid">
          <TextField label={t.firstNameShort} value={ps.firstName} onChange={v => set({ firstName: v })} />
          <TextField label={t.lastNameShort} value={ps.lastName} onChange={v => set({ lastName: v })} />
          <SelectField label={t.ageShort} options={AGE_VALUES} value={ps.ageRange} onChange={v => set({ ageRange: v })} />
          <SelectField label={t.gradeLabelShort} options={t.gradeOptions.map((g: any) => g[1])} value={ps.gradeLabel}
            onChange={v => { const m = t.gradeOptions.find((g: any) => g[1] === v); set({ grade: m ? m[0] : null, gradeLabel: v }); }} />
        </div>
        <TextField label={t.schoolLabelShort} value={ps.school} onChange={v => set({ school: v })} />
        <SelectField label={t.areaShort} options={t.areaOptions} value={ps.area} onChange={v => set({ area: v })} />
      </section>

      <section {...rise()}>
        <div className="pf-field">
          <span className="pf-field-label">{t.profileTypeLabel}</span>
          <div className="seg-2">
            <button type="button" className="seg-opt" aria-pressed={ps.isPrivate} onClick={() => set({ isPrivate: true })}><Icon name="lock" size="sm" />{t.privateOn}</button>
            <button type="button" className="seg-opt" aria-pressed={!ps.isPrivate} onClick={() => set({ isPrivate: false })}><Icon name="users" size="sm" />{t.privateOff}</button>
          </div>
        </div>
      </section>

      <section {...rise()}>
        <SecHead count={ps.interestTopics.length}>{t.interestsHeading}</SecHead>
        <Chips options={t.topicOptions} selected={ps.interestTopics} onToggle={v => toggle("interestTopics", v)} />
        <CustomChips presetOptions={t.topicOptions} selected={ps.interestTopics} onRemove={v => toggle("interestTopics", v)} />
        <AddTopic topics={ps.interestTopics} label={t.addTopicLabel} inputId="pAddTopic" onAdd={v => set({ interestTopics: [...ps.interestTopics, v] })} />
      </section>

      <section {...rise()}>
        <SecHead count={ps.activityTypes.length}>{t.activityTypesHeading}</SecHead>
        <Chips options={t.activityTypeOptions} selected={ps.activityTypes} onToggle={v => toggle("activityTypes", v)} />
      </section>

      <section {...rise()}>
        <SecHead>{t.changePasswordLabel}</SecHead>
        <p className="pf-sec-note">{t.loginNote}</p>
        <div className="pf-field">
          <div className="pf-pass-wrap">
            <input ref={passRef} type={showPass ? "text" : "password"} className="pf-input" value={password} placeholder={t.newPasswordPlaceholder}
              aria-label={t.newPasswordPlaceholder} maxLength={20} dir="ltr" autoComplete="new-password" aria-describedby="pPasswordHint pPasswordMsg"
              aria-invalid={passMsg ? true : undefined} onChange={e => { setPassword(e.target.value); setPassMsg(""); }} />
            <button type="button" className="pf-pass-toggle" aria-label={showPass ? t.hidePasswordLabel : t.showPasswordLabel} aria-pressed={showPass}
              onClick={() => { setShowPass(!showPass); passRef.current?.focus(); }}><Icon name={showPass ? "eyeOff" : "eye"} /></button>
          </div>
          <p className="pf-hint" id="pPasswordHint">{t.passwordHint}</p>
          <p className="pf-msg" id="pPasswordMsg" role="alert">{passMsg && <><Icon name="alert" />{passMsg}</>}</p>
        </div>
      </section>

      <div className="pf-foot"><button type="button" className="pf-discard" onClick={cancel}>{t.discardBtn}</button></div>
    </>
  );
}
