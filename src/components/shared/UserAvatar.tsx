import { cn } from "@/lib/utils";
import { displayNameOf } from "@/lib/format";

/** Avatar circle. A private account never shows its picture (the gate: !is_private && avatar_url). Falls back to the initial. */
export function UserAvatar({ u, size = 40, className, force }: { u: any; size?: number; className?: string; force?: boolean }) {
  const show = (force || !u?.is_private) && u?.avatar_url;
  const initial = (displayNameOf(u) || "?").trim().charAt(0).toUpperCase();
  return (
    <span className={cn("grid shrink-0 place-items-center overflow-hidden rounded-full bg-accent font-display font-bold text-ink", className)}
      style={{ width: size, height: size, fontSize: size * 0.42, backgroundImage: show ? `url('${u.avatar_url}')` : undefined, backgroundSize: "cover", backgroundPosition: "center" }}>
      {show ? null : initial}
    </span>
  );
}
