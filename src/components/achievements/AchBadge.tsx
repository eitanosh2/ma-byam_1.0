import { Icon } from "@/components/shared/Svg";
import { cn } from "@/lib/utils";
import "@/components/profile/profile.css";

/** A rounded hexagon in the achievement's ink with its mark in the page colour; locked = faint ink + a lock (legacy achBadgeHtml). */
export function AchBadge({ def, earned, size }: { def: { key: string; icon: string; ink: string }; earned: boolean; size?: "sm" }) {
  return (
    <span className={cn("ach-badge", !earned && "is-locked", size && "ach-badge--" + size)}
      style={{ ["--ach" as any]: `var(${def.ink})` }} aria-hidden="true">
      <svg className="ach-hex" viewBox="0 0 48 52"><path d="M24 5 41.3 15v22L24 47 6.7 37V15z" /></svg>
      <Icon name={earned ? def.icon : "lock"} className="ach-ic" />
    </span>
  );
}
