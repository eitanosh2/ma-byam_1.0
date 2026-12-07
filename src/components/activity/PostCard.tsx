import { S, useApp, openDetail, distSuffix } from "@/lib/app";
import { whenText } from "@/lib/format";
import { Icon, PlateArt } from "@/components/shared/Svg";
import { SaveButton } from "./SaveButton";
import { KindLabel } from "./KindLabel";
import { fs } from "@/lib/home";

/** One post: the activity's picture, what it is, when and where. */
export function PostCard({ a }: { a: any }) {
  useApp();
  const when = whenText(a, S.lang);
  const open = () => openDetail(a.id);
  return (
    <div role="button" tabIndex={0} data-open-id={a.id} data-cat={a.category} onClick={open}
      onKeyDown={e => { if ((e.key === "Enter" || e.key === " ") && e.target === e.currentTarget) { e.preventDefault(); open(); } }}
      className="box-border flex min-h-[88px] flex-[0_0_100%] cursor-pointer snap-center items-center gap-3 rounded-[22px] border bg-card p-[7px] [scroll-snap-stop:always]">
      <div className="relative size-[74px] flex-none overflow-hidden rounded-2xl bg-[var(--cat,var(--accent))]"><PlateArt a={a} /></div>
      <div className="flex min-w-0 flex-1 flex-col gap-[3px]">
        <KindLabel a={a} />
        <h3 style={fs(15)} className="m-0 line-clamp-2 font-display font-extrabold leading-[1.2] tracking-[-0.02em] text-ink">{a.title}</h3>
        <p style={fs(12)} className="m-0 flex min-w-0 items-center gap-[5px] text-ink-soft"><Icon name="clock" className="size-[13px]" /><span className="truncate">{[when.main, when.sub].filter(Boolean).join(" · ")}</span></p>
        <p style={fs(12)} className="m-0 flex min-w-0 items-center gap-[5px] text-ink-soft"><Icon name="pin" className="size-[13px]" /><span className="truncate">{(a.neighborhood || a.location_name) + distSuffix(a)}</span></p>
      </div>
      <SaveButton a={a} variant="post" />
    </div>
  );
}
