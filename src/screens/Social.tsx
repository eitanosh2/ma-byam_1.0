import { useEffect, useRef, useState } from "react";
import { S, useT, searchUsers, approveRequest, denyOrRemove } from "@/lib/app";
import { sb } from "@/lib/supabase";
import { recommendedUsers } from "@/lib/social";
import { UserRow } from "@/components/social/UserRow";
import { FollowButton } from "@/components/social/FollowButton";
import { Icon } from "@/components/shared/Svg";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export default function SocialScreen() {
  const t = useT();
  const [q, setQ] = useState("");
  const [results, setResults] = useState<any[]>([]);
  const [requests, setRequests] = useState<any[]>([]);
  const [recs, setRecs] = useState<any[] | null>(null);
  const seq = useRef(0);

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
  useEffect(() => { loadRequests(); loadRecs(); }, []);

  return (
    <div className="flex flex-col gap-5">
      <header><h1 className="display display-lg">{t.socialTab}</h1></header>
      <div className="relative">
        <span className="pointer-events-none absolute inset-y-0 start-3 grid place-items-center text-ink-faint"><Icon name="search" /></span>
        <Input type="search" value={q} placeholder={t.userSearchPlaceholder} className="h-11 rounded-full ps-10"
          onChange={e => { const v = e.target.value; setQ(v); runSearch(v.trim()); }} />
      </div>
      {q.trim() && (results.length
        ? <div className="flex flex-col gap-2">{results.map(u => (
            <UserRow key={u.id} u={u} action={<FollowButton userId={u.id} isPrivate={!!u.is_private} relationship={u.relationship} onChange={() => runSearch(q.trim())} />} />))}</div>
        : <p className="text-ink-soft">{t.noUsersFoundMsg}</p>)}

      {requests.length > 0 && (
        <section className="flex flex-col gap-3">
          <div className="flex items-center gap-2">
            <h2 className="display display-md">{t.followRequestsTitle}</h2>
            <span className="num grid min-w-6 place-items-center rounded-full bg-primary px-1.5 text-xs font-bold text-primary-foreground">{requests.length}</span>
          </div>
          <div className="flex flex-col gap-2">{requests.map(u => (
            <UserRow key={u.id} u={u} subline={t.wantsToFollow} action={<>
              <Button size="sm" className="rounded-full font-bold" onClick={async () => { await approveRequest(u.id); loadRequests(); }}>{t.approveBtn}</Button>
              <Button size="sm" variant="outline" className="rounded-full font-bold text-destructive" onClick={async () => { await denyOrRemove(u.id); loadRequests(); }}>{t.denyBtn}</Button>
            </>} />))}</div>
        </section>
      )}

      <section className="flex flex-col gap-3">
        <h2 className="display display-md">{t.recommendedUsersTitle}</h2>
        {recs === null ? <p className="text-ink-soft">…</p>
          : !recs.length ? (
            <div className="flex flex-col items-center gap-3 rounded-2xl border bg-card px-5 py-7 text-center">
              <span className="text-ink-faint"><Icon name="users" size="lg" /></span>
              <p className="text-ink-soft">{t.noSuggestionsMsg}</p>
            </div>)
          : <div className="flex flex-col gap-2">{recs.map(u => (
              <UserRow key={u.id} u={u} subline={u.score > 0 ? t.sharedInterests(u.score) : t.newHereLabel} action={<>
                <FollowButton userId={u.id} isPrivate={!!u.is_private} relationship={null} fromSuggestions
                  onChange={() => { loadRecs(); if (q.trim()) runSearch(q.trim()); }} />
                <button type="button" aria-label={t.dismissBtn} className="grid size-8 place-items-center rounded-full text-ink-faint hover:bg-accent"
                  onClick={() => { S.dismissedRecommendedUsers.add(u.id); loadRecs(); }}><Icon name="x" size="sm" /></button>
              </>} />))}</div>}
      </section>
    </div>
  );
}
