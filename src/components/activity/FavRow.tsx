import { S, useApp, openDetail, activityStatusInfo, distSuffix } from "@/lib/app";
import { whenText } from "@/lib/format";
import { Icon, PlateArt } from "@/components/shared/Svg";
import { SaveButton } from "./SaveButton";
import { FriendsMeta } from "./FriendsMeta";
import { KindLabel } from "./KindLabel";
import { fs } from "@/lib/home";
import { cn } from "@/lib/utils";

const STATUS_CLS: Record<string, string> = {
  open: "hidden",
  full: "bg-destructive/15 text-destructive",
  cancelled: "bg-destructive/15 text-destructive",
  postponed: "bg-[#B07908]/20 text-[#8A5F06] dark:text-[#E0B341]",
  ended: "bg-secondary text-ink-faint",
};

/** One activity as a list row (role=button div: it holds a nested save button). Opens the detail. */
export function FavRow({ a, readOnly }: { a: any; readOnly?: boolean }) {
  useApp();
  const when = whenText(a, S.lang);
  const st = activityStatusInfo(a);
  const open = () => openDetail(a.id);
  return (
    <div role="button" tabIndex={0} data-open-id={a.id} data-cat={a.category} onClick={open}
      onKeyDown={e => { if ((e.key === "Enter" || e.key === " ") && e.target === e.currentTarget) { e.preventDefault(); open(); } }}
      className="flex w-full cursor-pointer items-stretch gap-[13px] rounded-2xl border-[1.5px] bg-card p-[11px] transition-[border-color,transform] hover:border-ink-faint active:translate-y-0.5">
      <div className="relative min-h-[86px] w-[86px] flex-none self-stretch overflow-hidden rounded-xl bg-[var(--cat,var(--accent))]"><PlateArt a={a} /></div>
      <div className="flex min-w-0 flex-1 flex-col justify-center gap-[5px] py-0.5">
        <div className="flex flex-wrap items-center gap-2">
          <KindLabel a={a} />
          <span style={fs(11)} className={cn("rounded-full px-2.5 py-1 font-bold", STATUS_CLS[st.status] || "bg-secondary text-ink-soft")}>{st.label}</span>
        </div>
        <h3 style={fs(15.5)} className="m-0 mt-px line-clamp-2 font-display font-bold leading-tight tracking-[-0.025em] text-ink">{a.title}</h3>
        <p style={fs(12.5)} className="m-0 flex min-w-0 items-center gap-1.5 font-medium text-ink-soft"><Icon name="calendar" className="size-[13.5px] stroke-ink-faint" /><span className="truncate">{when.main}</span></p>
        <p style={fs(12.5)} className="m-0 flex min-w-0 items-center gap-1.5 font-medium text-ink-soft"><Icon name="pin" className="size-[13.5px] stroke-ink-faint" /><span className="truncate">{(a.neighborhood || a.location_name) + distSuffix(a)}</span></p>
        <FriendsMeta id={a.id} />
      </div>
      {!readOnly && <SaveButton a={a} />}
    </div>
  );
}
