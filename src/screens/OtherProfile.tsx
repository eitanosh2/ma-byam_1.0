import { useEffect, useState } from "react";
import {
  S, useT, back, go, openDetail, getRelationship, canViewProfile, loadFavoritesFor, ACHIEVEMENTS, notify
} from "@/lib/app";
import { sb } from "@/lib/supabase";
import { LANG_DIR } from "@/lib/strings";
import { displayNameOf } from "@/lib/format";
import { Banner, Icon } from "@/components/shared/Svg";
import { UserAvatar } from "@/components/shared/UserAvatar";
import { FollowButton } from "@/components/social/FollowButton";
import { FavRow } from "@/components/activity/FavRow";

// Local fallback badge (rounded hexagon in the achievement's ink, mark on top). Fork D's AchBadge can replace it.
function MiniBadge({ def }: { def: (typeof ACHIEVEMENTS)[number] }) {
  return (
    <span className="relative grid size-11 place-items-center" aria-hidden="true">
      <svg viewBox="0 0 48 52" className="absolute inset-0 size-full"><path d="M24 5 41.3 15v22L24 47 6.7 37V15z" style={{ fill: `var(${def.ink})` }} /></svg>
      <span className="relative text-background"><Icon name={def.icon} /></span>
    </span>
  );
}

export default function OtherProfileScreen() {
  const t = useT();
  const userId: string = S.params.userId;
  const reopen: string | null = S.params.reopenDetail || null;
  const [data, setData] = useState<any>(null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let live = true;
    (async () => {
      let res: any = await sb.from("users").select("id, username, display_name, avatar_url, banner_url, is_private").eq("id", userId).maybeSingle();
      if (res.error) res = await sb.from("users").select("id, username, avatar_url, is_private").eq("id", userId).maybeSingle();
      const user = res.data;
      const relationship = await getRelationship(userId);
      if (!user) { if (live) setData({ missing: true }); return; }
      const visible = canViewProfile(user, relationship);
      const [interestRes, countsRes, achRes, favs] = await Promise.all([
        sb.rpc("profile_interests", { p_user: userId }),
        sb.rpc("profile_counts", { p_user: userId }),
        sb.from("user_achievements").select("key").eq("user_id", userId),
        visible ? loadFavoritesFor(userId) : Promise.resolve([] as any[])
      ]);
      if (!live) return;
      setData({
        user, relationship, visible, favs,
        interests: interestRes.error ? [] : ((interestRes.data as any[]) || []),
        counts: (!countsRes.error && (countsRes.data as any)?.[0]) || { followers: 0, following: 0, saved: 0 },
        earned: new Set(((achRes.error ? [] : achRes.data) as any[] || []).map(r => r.key)),
      });
    })();
    return () => { live = false; };
  }, [userId, tick, S.activities.length]);

  const rtl = LANG_DIR[S.lang] === "rtl";
  const goBack = () => {
    back("social");
    if (reopen) { S.detailId = reopen; notify(); }
  };
  const backBtn = (
    <button type="button" onClick={goBack} aria-label={t.backLabel}
      className="absolute start-3 top-3 z-10 grid size-10 place-items-center rounded-full bg-background/85 backdrop-blur">
      <Icon name={rtl ? "chevronBack" : "chevron"} />
    </button>
  );

  if (!data) return <div className="relative">{backBtn}<p className="pt-16 text-center text-ink-soft">…</p></div>;
  if (data.missing) return <div className="relative">{backBtn}<p className="pt-16 text-center text-ink-soft">{t.noUsersFoundMsg}</p></div>;

  const { user, relationship, visible, favs, interests, counts, earned } = data;
  const shown = displayNameOf(user);
  const defs = ACHIEVEMENTS.filter(a => earned.has(a.key));
  const stat = (n: number, label: string) => (
    <span className="flex flex-col items-center gap-0.5 px-4"><b className="num font-display text-lg">{n}</b><span className="text-xs text-ink-soft">{label}</span></span>
  );
  const Block = ({ title, children }: { title: string; children: any }) => (
    <section className="flex flex-col gap-3"><h2 className="font-display text-base font-extrabold">{title}</h2>{children}</section>
  );

  return (
    <div className="flex flex-col gap-5">
      <div className="relative -mx-3.5 -mt-5 h-36 overflow-hidden rounded-b-3xl">
        <Banner seed={user.username || ""} url={visible ? user.banner_url : null} />
        {backBtn}
      </div>
      <div className="-mt-14 flex flex-col items-center gap-2 text-center">
        <UserAvatar u={user} size={88} force={visible} className="border-4 border-background" />
        <h1 className="display display-lg flex items-center gap-2">
          <bdi>{shown}</bdi>
          {user.is_private && <span className="text-ink-faint" aria-label={t.privateOn}><Icon name="lock" /></span>}
        </h1>
        <p className="text-ink-soft"><bdi dir="ltr">@{user.username || ""}</bdi></p>
        <div className="my-1 flex items-center divide-x divide-border rtl:divide-x-reverse">
          {stat(counts.followers, t.followersLabel)}
          {stat(counts.following, t.followingLabel)}
          {stat(counts.saved, t.pinnedLabel)}
        </div>
        <FollowButton userId={user.id} isPrivate={!!user.is_private} relationship={relationship} onChange={() => setTick(x => x + 1)} />
      </div>

      <Block title={t.interestsHeading}>
        {interests.length
          ? <div className="flex flex-wrap gap-2">{interests.map((v: string) => <span key={v} className="rounded-full bg-secondary px-3 py-1 text-sm">{v}</span>)}</div>
          : <p className="text-ink-soft">{t.noInterestsOther}</p>}
      </Block>

      <Block title={t.favoritesBtn}>
        {!visible
          ? <p className="flex items-center gap-2 text-ink-soft"><Icon name="lock" size="sm" /><span>{t.lockedProfileMsg}</span></p>
          : favs.length
            ? <div className="flex flex-col gap-2">{favs.map((a: any) => <FavRow key={a.id} a={a} {...({ readOnly: true } as any)} />)}</div>
            : <p className="text-ink-soft">{t.noFavoritesForUserMsg}</p>}
      </Block>

      <Block title={t.achievementsTitle}>
        {defs.length
          ? <div className="grid grid-cols-4 gap-3">{defs.map(def => (
              <div key={def.key} className="flex flex-col items-center gap-1 text-center"><MiniBadge def={def} />
                <span className="text-[11px] leading-tight">{t.achievements[def.key][0]}</span></div>))}</div>
          : <p className="text-ink-soft">{t.noAchievementsOther}</p>}
      </Block>
    </div>
  );
}
