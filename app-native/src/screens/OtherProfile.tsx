import { useEffect, useState, type ReactNode } from "react";
import { View } from "react-native";
import { Pressable } from "@/components/ui/pressable";
import { SvgXml } from "react-native-svg";
import { S, useT, back, openDetail, getRelationship, canViewProfile, loadFavoritesFor } from "@/lib/app";
import { sb } from "@/lib/supabase";
import { LANG_DIR } from "@/lib/strings";
import { displayNameOf, bidiIsolate } from "@/lib/format";
import { BannerArt, Icon } from "@/components/shared/Svg";
import { UserAvatar } from "@/components/social/UserAvatar";
import { isBlocked, openSafety, unblockUser } from "@/lib/safety";
import { FollowButton } from "@/components/social/FollowButton";
import { usePal } from "@/components/social/useInk";
import { FavRow } from "@/components/activity/FavRow";
import { Text } from "@/components/ui/text";
import { Dots } from "@/components/ui/motion";
import { ColorTag } from "@/components/ui/tag";
import { ScreenTitle, SectionTitle } from "@/components/ui/headings";
import { Image } from "react-native";
import { RankPill, AchShelf } from "@/components/achievements/AchUI";


function Block({ title, children }: { title: string; children: ReactNode }) {
  return <View className="gap-3"><Text display weight="800" size={16}>{title}</Text>{children}</View>;
}

export default function OtherProfileScreen() {
  const t = useT(); const pal = usePal();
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
  }, [userId, tick, S.activities.length, S.blocked]);

  const rtl = LANG_DIR[S.lang] === "rtl";
  const goBack = () => {
    back("social");
    if (reopen) openDetail(reopen, { count: false });
  };
  // a flex-row overlay (justify-start follows the direction on web and native; absolute start: does not on web)
  const backBtn = (
    <View style={{ position: "absolute", top: 12, left: 0, right: 0, zIndex: 10 }} className="flex-row px-3" pointerEvents="box-none">
      <Pressable trackFrom="OtherProfile" accessibilityRole="button" accessibilityLabel={t.backLabel} trackAs="back" onPress={goBack}
        className="size-10 items-center justify-center rounded-full bg-background/85">
        <Icon name={rtl ? "chevronBack" : "chevron"} color={pal.ink} />
      </Pressable>
    </View>
  );

  if (!data) return <View>{backBtn}<View className="pt-16"><Dots /></View></View>;
  if (data.missing) return <View>{backBtn}<Text className="pt-16 text-center text-ink-soft">{t.noUsersFoundMsg}</Text></View>;

  const { user, relationship, visible, favs, interests, counts, earned } = data;
  const stat = (n: number, label: string, last?: boolean) => (
    <View className={"items-center gap-0.5 px-4 " + (last ? "" : "border-e border-border")}>
      <Text display weight="700" size={18}>{n}</Text><Text size={12} className="text-ink-soft">{label}</Text>
    </View>
  );

  return (
    <View className="gap-5">
      {/* banner bleeds to the screen edges: undo the scroll content padding */}
      <View className="-mx-3.5 -mt-3 h-36 overflow-hidden rounded-b-3xl">
        {visible && user.banner_url
          ? <Image source={{ uri: user.banner_url }} style={{ width: "100%", height: "100%" }} resizeMode="cover" />
          : <BannerArt seed={user.username || ""} />}
        {backBtn}
      </View>
      <View className="-mt-14 items-center gap-2">
        <UserAvatar u={user} size={88} force={visible} className="border-4 border-background" />
        <View className="flex-row items-center gap-2">
          <ScreenTitle center>{bidiIsolate(displayNameOf(user))}</ScreenTitle>
          {user.is_private ? <View accessibilityLabel={t.privateOn}><Icon name="lock" color={pal["ink-faint"]} /></View> : null}
        </View>
        <Text className="text-ink-soft">{bidiIsolate("@" + (user.username || ""))}</Text>
        {visible || earned.size ? <View className="mt-1"><RankPill earned={earned} /></View> : null}
        <View className="my-1 flex-row items-center">
          {stat(counts.followers, t.followersLabel)}
          {stat(counts.following, t.followingLabel)}
          {stat(counts.saved, t.pinnedLabel, true)}
        </View>
        {isBlocked(user.id)
          ? <Pressable trackFrom="OtherProfile" accessibilityRole="button" trackAs="unblock" onPress={async () => { await unblockUser(user.id); setTick(x => x + 1); }} className="min-h-9 justify-center rounded-md border border-input px-4 active:opacity-80"><Text weight="700">{t.sfUnblock}</Text></Pressable>
          : <FollowButton userId={user.id} isPrivate={!!user.is_private} relationship={relationship} onChange={() => setTick(x => x + 1)} />}
        <Pressable trackFrom="OtherProfile" accessibilityRole="button" trackAs="report_or_block" onPress={() => openSafety({ kind: "user", ref: user.id, userId: user.id, name: displayNameOf(user) })} className="min-h-9 flex-row items-center gap-1.5 px-2 active:opacity-70">
          <Icon name="flag" size={14} color={pal["ink-faint"]} /><Text size={13} className="text-ink-soft">{t.sfMenu}</Text>
        </Pressable>
      </View>

      <Block title={t.interestsHeading}>
        {interests.length
          ? <View className="flex-row flex-wrap gap-2">{interests.map((v: string, i: number) => <ColorTag key={v} label={v} i={i} size={14} />)}</View>
          : <Text className="text-ink-soft">{t.noInterestsOther}</Text>}
      </Block>

      <Block title={t.favoritesBtn}>
        {!visible
          ? <View className="flex-row items-center gap-2"><Icon name="lock" size={16} color={pal["ink-soft"]} /><Text className="flex-1 text-ink-soft">{t.lockedProfileMsg}</Text></View>
          : favs.length
            ? <View className="gap-2">{favs.map((a: any) => <FavRow key={a.id} a={a} {...({ readOnly: true } as any)} />)}</View>
            : <Text className="text-ink-soft">{t.noFavoritesForUserMsg}</Text>}
      </Block>

      <AchShelf earned={earned} title={t.achievementsTitle} empty={t.noAchievementsOther} other />
    </View>
  );
}
