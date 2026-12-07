import { useApp, followedFavoritesFor, L } from "@/lib/app";
import { displayNameOf, bidiIsolate, escHtml } from "@/lib/format";
import { UserAvatar } from "@/components/shared/UserAvatar";
import { fs } from "@/lib/home";
import { cn } from "@/lib/utils";

/** "Friends who saved this": names (bidi-isolated) + overlapping mini avatars. Independent of whether the viewer saved it. */
export function FriendsMeta({ id, className }: { id: string; className?: string }) {
  useApp();
  const users = followedFavoritesFor(id);
  if (!users.length) return null;
  const shown = users.slice(0, 3);
  const names = shown.map(u => bidiIsolate(escHtml(displayNameOf(u) || "?")));
  return (
    <p style={fs(12.5)} className={cn("m-0 flex min-w-0 items-center gap-1.5 font-medium text-ink-soft", className)}>
      <span className="flex flex-none">
        {shown.map((u, i) => (
          <UserAvatar key={u.id} u={u} size={19} className={cn("rounded-[7px] border-[1.5px] border-card", i > 0 && "-ms-2")} />
        ))}
      </span>
      {/* savedByLine returns markup with <b>; every name was escaped above */}
      <span className="min-w-0 truncate" dangerouslySetInnerHTML={{ __html: L().savedByLine(names, users.length) }} />
    </p>
  );
}
