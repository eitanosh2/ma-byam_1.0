import { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import { Pressable } from "@/components/ui/pressable";
import { S, useT, searchUsers, approveRequest, denyOrRemove, inviteLink } from "@/lib/app";
import { shareUrl } from "@/lib/detail";
import { Icon as InviteIcon } from "@/components/shared/Svg";
import { sb } from "@/lib/supabase";
import { recommendedUsers } from "@/lib/social";
import { UserRow } from "@/components/social/UserRow";
import { FollowButton } from "@/components/social/FollowButton";
import { usePal } from "@/components/social/useInk";
import { Icon } from "@/components/shared/Svg";
import { Button } from "@/components/ui/button";
import { SearchField } from "@/components/ui/search-field";
import { Text } from "@/components/ui/text";
import { EmptyState, Scene } from "@/components/ui/empty-state";
import { Shimmer } from "@/components/ui/motion";
import { ScreenTitle, SectionTitle } from "@/components/ui/headings";
import { searchCrews, pendingInvite } from "@/lib/crews";
import { JoinCard } from "@/components/crews/CrewAdmin";
import { searchChats } from "@/lib/chats";
import { NewCrewToggle, NewCrewCard, CrewsList, ChatsSection, CrewInvites, LocalOnlyCard } from "@/components/crews/CrewParts";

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
      <ScreenTitle sub={t.socialSub}>{t.socialTitle}</ScreenTitle>
      {/* one search for everything: people, crews and chats */}
      <View className="flex-row items-center gap-2.5">
        <SearchField value={q} onChangeText={onType} placeholder="חיפוש אנשים, חבורות וצ׳אטים…" returnKeyType="search" className="flex-1" />
        {S.userProfile?.username ? (
          <Pressable trackFrom="Social" accessibilityRole="button" accessibilityLabel={t.inviteBtn}
            trackAs="invite" onPress={() => shareUrl(t.inviteBtn, t.inviteMsg, inviteLink(S.userProfile.username))}
            className="size-12 items-center justify-center rounded-full bg-primary active:opacity-80">
            <InviteIcon name="userPlus" size={20} color="#FFFFFF" strokeWidth={2.1} />
          </Pressable>) : null}
      </View>
      {newCrew ? <NewCrewCard onDone={() => setNewCrew(false)} /> : null}
      {pendingInvite() ? <JoinCard code={pendingInvite()!} /> : null}
      {!q.trim() ? <><CrewInvites /><LocalOnlyCard /></> : null}

      {q.trim() ? (() => {
        const hit = searchCrews(q);
        const chats = searchChats(q);
        const none = !results.length && !hit.length && !chats.length;
        return (
          <View className="gap-5">
            <CrewsList list={hit} title="חבורות" />
            <ChatsSection rows={chats} title="צ׳אטים" />
            {results.length ? <View className="gap-3">
              <SectionTitle>אנשים</SectionTitle>
              <View className="gap-2">{results.map(u => (
                <UserRow key={u.id} u={u} action={<FollowButton userId={u.id} isPrivate={!!u.is_private} relationship={u.relationship} onChange={() => runSearch(q.trim())} />} />))}</View>
            </View> : null}
            {none ? <EmptyState scene="noResults" height={90} body="אופס, אין פה כלום. אולי מילה אחרת?" /> : null}
          </View>
        );
      })() : <>
        <CrewsList empty={"עוד אין חבורה? זה הזמן להקים אחת עם החבר׳ה."} end={<NewCrewToggle open={newCrew} trackAs="new_crew" onPress={() => setNewCrew(!newCrew)} />} />
        <ChatsSection canCreate empty="שקט פה. אולי לשלוח למישהו היי? רק מי שבצ׳אט רואה אותו." />
      </>}

      {requests.length > 0 && (
        <View className="gap-3">
          <View className="flex-row items-center gap-2">
            <SectionTitle>{t.followRequestsTitle}</SectionTitle>
            <View className="min-w-6 items-center rounded-full bg-primary px-1.5"><Text weight="700" size={12} className="text-primary-foreground">{requests.length}</Text></View>
          </View>
          <View className="gap-2">{requests.map(u => (
            <UserRow key={u.id} u={u} subline={t.wantsToFollow} action={<>
              <Button trackFrom="Social" size="sm" label={t.approveBtn} trackAs="request_approve" onPress={async () => { await approveRequest(u.id); loadRequests(); }} />
              <Button trackFrom="Social" size="sm" variant="outline" label={t.denyBtn} labelClassName="text-destructive" trackAs="request_deny" onPress={async () => { await denyOrRemove(u.id); loadRequests(); }} />
            </>} />))}</View>
        </View>
      )}

      <View className="gap-3">
        <SectionTitle>{t.recommendedUsersTitle}</SectionTitle>
        {recs === null ? <View className="gap-2">{[0, 1, 2].map(i => <Shimmer key={i} height={64} radius={16} />)}</View>
          : !recs.length ? (
            <EmptyState card scene="crews" height={90} body={t.noSuggestionsMsg} />)
          : <View className="gap-2">{recs.map(u => (
              <UserRow key={u.id} u={u} subline={u.score > 0 ? t.sharedInterests(u.score) : t.newHereLabel} action={<>
                <FollowButton userId={u.id} isPrivate={!!u.is_private} relationship={null} fromSuggestions
                  onChange={() => { loadRecs(); if (q.trim()) runSearch(q.trim()); }} />
                <Pressable trackFrom="Social" accessibilityRole="button" accessibilityLabel={t.dismissBtn} className="size-8 items-center justify-center rounded-full active:bg-accent"
                  trackAs="suggestion_dismiss" onPress={() => { S.dismissedRecommendedUsers.add(u.id); loadRecs(); }}><Icon name="x" size={16} color={pal["ink-faint"]} /></Pressable>
              </>} />))}</View>}
      </View>
    </View>
  );
}
