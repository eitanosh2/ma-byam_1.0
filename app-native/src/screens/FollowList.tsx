import { useEffect, useState } from "react";
import { View } from "react-native";
import { Pressable } from "@/components/ui/pressable";
import { S, useT, back, goRoot, go, denyOrRemove } from "@/lib/app";
import { sb } from "@/lib/supabase";
import { LANG_DIR } from "@/lib/strings";
import { UserRow } from "@/components/social/UserRow";
import { FollowButton } from "@/components/social/FollowButton";
import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import { Shimmer } from "@/components/ui/motion";
import { cn } from "@/lib/utils";

export default function FollowListScreen() {
  const t = useT();
  const userId: string = S.params.userId;
  const [kind, setKind] = useState<"followers" | "following">(S.params.kind || "followers");
  const [users, setUsers] = useState<any[] | null>(null);
  const [rel, setRel] = useState<Map<string, string>>(new Map());
  const [tick, setTick] = useState(0);
  const own = kind === "followers" && userId === S.currentUserId;

  useEffect(() => {
    let live = true;
    (async () => {
      const filterCol = kind === "followers" ? "followee_id" : "follower_id";
      const targetCol = kind === "followers" ? "follower_id" : "followee_id";
      const { data: rows } = await sb.from("follows").select(targetCol).eq(filterCol, userId).eq("status", "accepted");
      const ids = ((rows || []) as any[]).map(r => r[targetCol]);
      if (!ids.length) { if (live) setUsers([]); return; }
      const { data: us } = await sb.from("users").select("id, username, display_name, avatar_url, is_private").in("id", ids);
      let relMap = new Map<string, string>();
      if (!own) {
        const { data: r } = await sb.from("follows").select("followee_id, status").eq("follower_id", S.currentUserId!).in("followee_id", ids);
        relMap = new Map(((r || []) as any[]).map(x => [x.followee_id, x.status]));
      }
      if (live) { setRel(relMap); setUsers((us || []) as any[]); }
    })();
    return () => { live = false; };
  }, [kind, userId, tick, own]);

  const rtl = LANG_DIR[S.lang] === "rtl";
  const goBack = () => {
    if (S.stack.length) back("profile");
    else if (userId === S.currentUserId) goRoot("profile");
    else go("otherProfile", { userId }, { replace: true });
  };
  return (
    <View className="gap-4">
      <Pressable trackFrom="FollowList" accessibilityRole="button" trackAs="back" onPress={goBack} className="self-start py-1">
        <Text display weight="700" size={14} className="text-ink-soft">{(rtl ? "› " : "‹ ") + t.profileTitle}</Text>
      </Pressable>
      <View className="flex-row gap-2">
        {(["followers", "following"] as const).map(k => (
          <Pressable trackFrom="FollowList" key={k} accessibilityRole="button" accessibilityState={{ selected: kind === k }} trackAs={"tab_" + k} onPress={() => { setUsers(null); setKind(k); }}
            className={cn("flex-1 items-center rounded-full border px-3 py-2", kind === k ? "border-primary bg-primary" : "border-accent bg-accent")}>
            <Text display weight="700" size={14} className={kind === k ? "text-primary-foreground" : "text-primary"}>{k === "followers" ? t.followersLabel : t.followingLabel}</Text>
          </Pressable>
        ))}
      </View>
      {users === null ? <View className="gap-2">{[0, 1, 2].map(i => <Shimmer key={i} height={64} radius={16} />)}</View>
        : !users.length ? <Text className="text-ink-soft">{kind === "followers" ? t.noFollowersMsg : t.noFollowingMsg}</Text>
        : <View className="gap-2">
            {users.map(u => (
              <UserRow key={u.id} u={u} action={own
                ? <Button trackFrom="FollowList" size="sm" variant="outline" label={t.removeFollowerBtn} labelClassName="text-destructive" trackAs="remove_follower" onPress={async () => { await denyOrRemove(u.id); setTick(x => x + 1); }} />
                : <FollowButton userId={u.id} isPrivate={!!u.is_private} relationship={rel.get(u.id) || null} onChange={() => setTick(x => x + 1)} />} />
            ))}
          </View>}
    </View>
  );
}
