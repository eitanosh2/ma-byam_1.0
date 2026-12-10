import { useEffect, useRef, useState } from "react";
import { Pressable, View } from "react-native";
import { S, useT, searchUsers, approveRequest, denyOrRemove } from "@/lib/app";
import { sb } from "@/lib/supabase";
import { recommendedUsers } from "@/lib/social";
import { UserRow } from "@/components/social/UserRow";
import { FollowButton } from "@/components/social/FollowButton";
import { usePal } from "@/components/social/useInk";
import { Icon } from "@/components/shared/Svg";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Text } from "@/components/ui/text";
import { searchCrews, pendingInvite } from "@/lib/crews";
import { JoinCard } from "@/components/crews/CrewAdmin";
import { searchChats } from "@/lib/chats";
import { NewCrewToggle, NewCrewCard, CrewsList, ChatsSection } from "@/components/crews/CrewParts";

export default function SocialScreen() {
  const t = useT(); const pal = usePal();
  const [q, setQ] = useState("");
  const [results, setResults] = useState<any[]>([]);
  const [requests, setRequests] = useState<any[]>([]);
  const [recs, setRecs] = useState<any[] | null>(null);
  const [newCrew, setNewCrew] = useState(false);
  const seq = useRef(0);
  const timer = useRef<any>(null);

  const runSearch = async (text: string) => {
    const mine = ++seq.current;
    const r = text ? await searchUsers(text) : [];
    if (mine === seq.current) setResults(r);
  };
  const loadRequests = async () => {
    const { data: rows } = await sb.from("follows").select("follower_id, created_at")
      .eq("followee_id", S.currentUserId!).eq("status", "pending").order("created_at", { ascending: false });
    const list = (rows || []) as any[];
    if (!list.length) { setRequests([]); return; }
    const { data: us } = await sb.from("users").select("id, username, display_name, avatar_url, is_private").in("id", list.map(r => r.follower_id));
    const by = new Map(((us || []) as any[]).map(u => [u.id, u]));
    setRequests(list.map(r => by.get(r.follower_id)).filter(Boolean));
  };
  const loadRecs = async () => setRecs(await recommendedUsers());
  useEffect(() => { loadRequests(); loadRecs(); return () => clearTimeout(timer.current); }, []);

  const onType = (v: string) => {
    setQ(v);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => runSearch(v.trim()), 250); // debounce, as in the legacy app
  };

  return (
    <View className="gap-5">
      {/* one search for everything: people, crews and chats; no page title */}
      <View className="flex-row items-center gap-2.5">
        {/* icon is a flex-row sibling (not absolutely positioned with start:) so it follows the root direction on web and native */}
        <View className="h-11 flex-1 flex-row items-center gap-2 rounded-full border border-input bg-card px-4">
          <Icon name="search" color={pal["ink-faint"]} />
          <Input value={q} onChangeText={onType} placeholder="חיפוש אנשים, חבורות וצ׳אטים…" returnKeyType="search" autoCapitalize="none"
            className="h-full min-h-0 flex-1 border-0 bg-transparent px-0" />
        </View>
      </View>
      {newCrew ? <NewCrewCard onDone={() => setNewCrew(false)} /> : null}
      {pendingInvite() ? <JoinCard code={pendingInvite()!} /> : null}

      {q.trim() ? (() => {
        const hit = searchCrews(q);
        const chats = searchChats(q);
        const none = !results.length && !hit.length && !chats.length;
        return (
          <View className="gap-5">
            <CrewsList list={hit} title="חבורות" />
            <ChatsSection rows={chats} title="צ׳אטים" />
            {results.length ? <View className="gap-3">
              <Text display weight="800" size={22}>אנשים</Text>
              <View className="gap-2">{results.map(u => (
                <UserRow key={u.id} u={u} action={<FollowButton userId={u.id} isPrivate={!!u.is_private} relationship={u.relationship} onChange={() => runSearch(q.trim())} />} />))}</View>
            </View> : null}
            {none ? <Text className="text-ink-soft">לא נמצא כלום.</Text> : null}
          </View>
        );
      })() : <>
        <CrewsList empty={"עוד אין חבורות. לחצו על \"יאללה חבורה חדשה\" כדי להתחיל."} end={<NewCrewToggle open={newCrew} onPress={() => setNewCrew(!newCrew)} />} />
        <ChatsSection canCreate empty="הצ׳אטים שלך עם חברים יופיעו כאן. רק מי שבצ׳אט רואה אותו." />
      </>}

      {requests.length > 0 && (
        <View className="gap-3">
          <View className="flex-row items-center gap-2">
            <Text display weight="800" size={22}>{t.followRequestsTitle}</Text>
            <View className="min-w-6 items-center rounded-full bg-primary px-1.5"><Text weight="700" size={12} className="text-primary-foreground">{requests.length}</Text></View>
          </View>
          <View className="gap-2">{requests.map(u => (
            <UserRow key={u.id} u={u} subline={t.wantsToFollow} action={<>
              <Button size="sm" label={t.approveBtn} onPress={async () => { await approveRequest(u.id); loadRequests(); }} />
              <Button size="sm" variant="outline" label={t.denyBtn} labelClassName="text-destructive" onPress={async () => { await denyOrRemove(u.id); loadRequests(); }} />
            </>} />))}</View>
        </View>
      )}

      <View className="gap-3">
        <Text display weight="800" size={22}>{t.recommendedUsersTitle}</Text>
        {recs === null ? <Text className="text-ink-soft">…</Text>
          : !recs.length ? (
            <View className="items-center gap-3 rounded-2xl border border-border bg-card px-5 py-7">
              <Icon name="users" size={24} color={pal["ink-faint"]} />
              <Text className="text-center text-ink-soft">{t.noSuggestionsMsg}</Text>
            </View>)
          : <View className="gap-2">{recs.map(u => (
              <UserRow key={u.id} u={u} subline={u.score > 0 ? t.sharedInterests(u.score) : t.newHereLabel} action={<>
                <FollowButton userId={u.id} isPrivate={!!u.is_private} relationship={null} fromSuggestions
                  onChange={() => { loadRecs(); if (q.trim()) runSearch(q.trim()); }} />
                <Pressable accessibilityRole="button" accessibilityLabel={t.dismissBtn} className="size-8 items-center justify-center rounded-full active:bg-accent"
                  onPress={() => { S.dismissedRecommendedUsers.add(u.id); loadRecs(); }}><Icon name="x" size={16} color={pal["ink-faint"]} /></Pressable>
              </>} />))}</View>}
      </View>
    </View>
  );
}
