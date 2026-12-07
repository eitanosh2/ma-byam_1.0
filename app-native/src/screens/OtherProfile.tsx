import { useEffect, useState, type ReactNode } from "react";
import { Pressable, View } from "react-native";
import { SvgXml } from "react-native-svg";
import { S, useT, back, openDetail, getRelationship, canViewProfile, loadFavoritesFor, ACHIEVEMENTS } from "@/lib/app";
import { sb } from "@/lib/supabase";
import { LANG_DIR } from "@/lib/strings";
import { displayNameOf, bidiIsolate } from "@/lib/format";
import { BannerArt, Icon } from "@/components/shared/Svg";
import { UserAvatar } from "@/components/social/UserAvatar";
import { FollowButton } from "@/components/social/FollowButton";
import { usePal } from "@/components/social/useInk";
import { FavRow } from "@/components/activity/FavRow";
import { Text } from "@/components/ui/text";
import { Image } from "react-native";

// Local small badge (rounded hexagon in the achievement ink, mark on top). Replace with AchBadge from the Profile port when it lands.
function MiniBadge({ def }: { def: (typeof ACHIEVEMENTS)[number] }) {
  const pal = usePal();
  const ink = pal[def.ink.replace(/^--/, "")] || pal.accent;
  return (
    <View style={{ width: 44, height: 46 }} className="items-center justify-center" accessibilityElementsHidden>
      <SvgXml xml={`<svg viewBox="0 0 48 52"><path d="M24 5 41.3 15v22L24 47 6.7 37V15z" fill="${ink}"/></svg>`} width={44} height={46} style={{ position: "absolute" }} />
      <Icon name={def.icon} size={20} color={pal.bg} />
    </View>
  );
}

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
  }, [userId, tick, S.activities.length]);

  const rtl = LANG_DIR[S.lang] === "rtl";
  const goBack = () => {
    back("social");
    if (reopen) openDetail(reopen);
  };
  // a flex-row overlay (justify-start follows the direction on web and native; absolute start: does not on web)
  const backBtn = (
    <View style={{ position: "absolute", top: 12, left: 0, right: 0, zIndex: 10 }} className="flex-row px-3" pointerEvents="box-none">
      <Pressable accessibilityRole="button" accessibilityLabel={t.backLabel} onPress={goBack}
        className="size-10 items-center justify-center rounded-full bg-background/85">
        <Icon name={rtl ? "chevronBack" : "chevron"} color={pal.ink} />
      </Pressable>
    </View>
  );

  if (!data) return <View>{backBtn}<Text className="pt-16 text-center text-ink-soft">…</Text></View>;
  if (data.missing) return <View>{backBtn}<Text className="pt-16 text-center text-ink-soft">{t.noUsersFoundMsg}</Text></View>;

  const { user, relationship, visible, favs, interests, counts, earned } = data;
  const defs = ACHIEVEMENTS.filter(a => earned.has(a.key));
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
          <Text display weight="800" size={29} className="text-center">{bidiIsolate(displayNameOf(user))}</Text>
          {user.is_private ? <View accessibilityLabel={t.privateOn}><Icon name="lock" color={pal["ink-faint"]} /></View> : null}
        </View>
        <Text className="text-ink-soft">{bidiIsolate("@" + (user.username || ""))}</Text>
        <View className="my-1 flex-row items-center">
          {stat(counts.followers, t.followersLabel)}
          {stat(counts.following, t.followingLabel)}
          {stat(counts.saved, t.pinnedLabel, true)}
        </View>
        <FollowButton userId={user.id} isPrivate={!!user.is_private} relationship={relationship} onChange={() => setTick(x => x + 1)} />
      </View>

      <Block title={t.interestsHeading}>
        {interests.length
          ? <View className="flex-row flex-wrap gap-2">{interests.map((v: string) => <View key={v} className="rounded-full bg-secondary px-3 py-1"><Text size={14}>{v}</Text></View>)}</View>
          : <Text className="text-ink-soft">{t.noInterestsOther}</Text>}
      </Block>

      <Block title={t.favoritesBtn}>
        {!visible
          ? <View className="flex-row items-center gap-2"><Icon name="lock" size={16} color={pal["ink-soft"]} /><Text className="flex-1 text-ink-soft">{t.lockedProfileMsg}</Text></View>
          : favs.length
            ? <View className="gap-2">{favs.map((a: any) => <FavRow key={a.id} a={a} {...({ readOnly: true } as any)} />)}</View>
            : <Text className="text-ink-soft">{t.noFavoritesForUserMsg}</Text>}
      </Block>

      <Block title={t.achievementsTitle}>
        {defs.length
          ? <View className="flex-row flex-wrap gap-3">{defs.map(def => (
              <View key={def.key} className="w-[22%] items-center gap-1"><MiniBadge def={def} />
                <Text size={11} className="text-center">{t.achievements[def.key][0]}</Text></View>))}</View>
          : <Text className="text-ink-soft">{t.noAchievementsOther}</Text>}
      </Block>
    </View>
  );
}
