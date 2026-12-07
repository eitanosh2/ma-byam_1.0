import { useState } from "react";
import { useT, followUser, unfollowOrCancel, awardAchievements } from "@/lib/app";
import { Button } from "@/components/ui/button";

/** Follow / requested / following. `relationship`: null | "pending" | "accepted". onChange runs after the server call. */
export function FollowButton({ userId, isPrivate, relationship, onChange, fromSuggestions }: {
  userId: string; isPrivate: boolean; relationship: string | null; onChange?: () => void; fromSuggestions?: boolean;
}) {
  const t = useT();
  const [busy, setBusy] = useState(false);
  const run = async () => {
    setBusy(true);
    try {
      if (relationship) await unfollowOrCancel(userId);
      else {
        const ok = await followUser(userId, isPrivate);
        if (ok && fromSuggestions) awardAchievements(["widen_circle"]);
      }
    } finally { setBusy(false); onChange?.(); }
  };
  const label = relationship === "accepted" ? t.followingBtn : relationship === "pending" ? t.requestedBtn : t.followBtn;
  return (
    <Button type="button" size="sm" disabled={busy} onClick={run}
      variant={relationship ? "outline" : "default"} className="rounded-full font-display font-bold">{label}</Button>
  );
}
