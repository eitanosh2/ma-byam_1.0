import { sb } from "./supabase";
import { S, go } from "./app";

/** Open someone's profile (your own goes to the Profile tab). `reopenDetail`: activity id to reopen on back. */
export function openProfile(userId: string, reopenDetail?: string | null) {
  if (userId === S.currentUserId) { go("profile", {}); return; }
  go("otherProfile", { userId, reopenDetail: reopenDetail || null });
}

/** Public accounts you do not follow, ranked by shared interests (count only, from the shared_interest_counts RPC). */
export async function recommendedUsers() {
  if (!S.currentUserId) return [];
  const [{ data: candidates }, { data: myFollows }] = await Promise.all([
    sb.from("users").select("id, username, display_name, avatar_url, is_private, created_at")
      .eq("is_private", false).neq("id", S.currentUserId).order("created_at", { ascending: false }).limit(30),
    sb.from("follows").select("followee_id").eq("follower_id", S.currentUserId)
  ]);
  const excluded = new Set((myFollows || []).map((r: any) => r.followee_id));
  const pool = ((candidates || []) as any[]).filter(u => !excluded.has(u.id) && !S.blocked.has(u.id) && !S.dismissedRecommendedUsers.has(u.id));
  if (!pool.length) return [];
  const { data: shared, error } = await sb.rpc("shared_interest_counts", { p_users: pool.map(u => u.id) });
  const byUser = new Map(((error ? [] : shared || []) as any[]).map(r => [r.user_id, r.shared]));
  const scored = pool.map(u => ({ ...u, score: (byUser.get(u.id) as number) || 0 }));
  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, 8);
}
