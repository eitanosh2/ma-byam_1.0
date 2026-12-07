import { S, useApp, openDetail, distSuffix } from "@/lib/app";
import { whenText } from "@/lib/format";
import { Icon, PlateArt } from "@/components/shared/Svg";
import { SaveButton } from "./SaveButton";
import { FriendsMeta } from "./FriendsMeta";
import { DateStamp } from "./DateStamp";
import { KindLabel } from "./KindLabel";
import { fs } from "@/lib/home";

/** Large image-led card (plate with date stamp + save, then title and facts). Home uses posts and rows today; this is the big form for lists that want it. */
export function ActivityCard({ a }: { a: any }) {
  useApp();
  const when = whenText(a, S.lang);
  const open = () => openDetail(a.id);
  return (
    <div role="button" tabIndex={0} data-open-id={a.id} data-cat={a.category} onClick={open}
      onKeyDown={e => { if ((e.key === "Enter" || e.key === " ") && e.target === e.currentTarget) { e.preventDefault(); open(); } }}
      className="flex w-full cursor-pointer flex-col overflow-hidden rounded-[22px] border-[1.5px] bg-card">
      <div className="relative h-40 overflow-hidden bg-[var(--cat,var(--accent))]"><PlateArt a={a} /><DateStamp a={a} /><SaveButton a={a} variant="plate" /></div>
      <div className="flex flex-col gap-1.5 p-3.5">
        <KindLabel a={a} />
        <h3 style={fs(17)} className="m-0 font-display font-extrabold leading-tight tracking-[-0.02em]">{a.title}</h3>
        <p style={fs(12.5)} className="m-0 flex items-center gap-1.5 text-ink-soft"><Icon name="calendar" className="size-3.5" /><span>{when.main}</span></p>
        <p style={fs(12.5)} className="m-0 flex items-center gap-1.5 text-ink-soft"><Icon name="pin" className="size-3.5" /><span>{(a.neighborhood || a.location_name) + distSuffix(a)}</span></p>
        <FriendsMeta id={a.id} />
      </div>
    </div>
  );
}
