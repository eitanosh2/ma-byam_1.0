import { useRef, useState } from "react";
import { useT, followUser, unfollowOrCancel, awardAchievements } from "@/lib/app";
import { Button } from "@/components/ui/button";

/** Follow / requested / following. relationship: null | "pending" | "accepted". onChange runs after the server call. */
export function FollowButton({ userId, isPrivate, relationship, onChange, fromSuggestions }: {
  userId: string; isPrivate: boolean; relationship: string | null; onChange?: () => void; fromSuggestions?: boolean;
}) {
  const t = useT();
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const run = async () => {
    if (lock.current) return; lock.current = true;
    setBusy(true);
    try {
      if (relationship) await unfollowOrCancel(userId);
      else {
        const ok = await followUser(userId, isPrivate);
        if (ok && fromSuggestions) awardAchievements(["widen_circle"]);
      }
    } finally { lock.current = false; setBusy(false); onChange?.(); }
  };
  const label = relationship === "accepted" ? t.followingBtn : relationship === "pending" ? t.requestedBtn : t.followBtn;
  return <Button trackFrom="FollowButton" size="sm" disabled={busy} trackAs={relationship === "accepted" ? "unfollow" : relationship === "pending" ? "cancel_request" : "follow"} onPress={run} variant={relationship ? "outline" : "default"} label={label} />;
}
