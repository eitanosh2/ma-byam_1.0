import type { ReactNode } from "react";
import { useT } from "@/lib/app";
import { displayNameOf } from "@/lib/format";
import { openProfile } from "@/lib/social";
import { UserAvatar } from "@/components/shared/UserAvatar";
import { Icon } from "@/components/shared/Svg";

/** Shared user row: avatar (hidden for private accounts), name + lock, @handle, trailing action. */
export function UserRow({ u, action, subline }: { u: any; action?: ReactNode; subline?: string }) {
  const t = useT();
  const hasDisplay = !!(u.display_name && u.display_name.trim());
  return (
    <div role="button" tabIndex={0} onClick={() => openProfile(u.id)}
      onKeyDown={e => { if (e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); openProfile(u.id); } }}
      className="flex cursor-pointer items-center gap-3 rounded-2xl border bg-card p-3 text-start transition-colors hover:bg-accent">
      <UserAvatar u={u} size={44} />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="flex items-center gap-1.5 truncate font-display font-bold">
          <bdi className="truncate">{displayNameOf(u)}</bdi>
          {u.is_private && <span className="text-ink-faint" aria-label={t.privateOn}><Icon name="lock" size="sm" /></span>}
        </span>
        {(hasDisplay || subline) && (
          <span className="truncate text-[13px] text-ink-soft">
            {hasDisplay && <bdi dir="ltr">@{u.username}</bdi>}{hasDisplay && subline ? " · " : ""}{subline}
          </span>
        )}
      </span>
      {action && <span className="flex shrink-0 items-center gap-1.5" onClick={e => e.stopPropagation()}>{action}</span>}
    </div>
  );
}
