import { S, useT, loadActivities, notify } from "@/lib/app";
import { fs } from "@/lib/home";

/** One card for "nothing to show at all": loading, server unreachable, or nothing published. */
export function DataNotice() {
  const t = useT();
  if (S.activitiesStatus === "loading") return <p style={fs(14)} className="m-0 py-10 text-center text-ink-faint">{t.activitiesLoading}</p>;
  const empty = S.activitiesStatus === "empty";
  return (
    <div className="flex flex-col items-start gap-3 rounded-[22px] border-[1.5px] bg-card px-[22px] py-6">
      <h2 className="display display-sm m-0">{empty ? t.activitiesEmptyTitle : t.activitiesUnavailableTitle}</h2>
      <p style={fs(14.5)} className="m-0 leading-[1.6] text-ink-soft [text-wrap:pretty]">{empty ? t.activitiesEmptyBody : t.activitiesUnavailableBody}</p>
      {!empty && (
        <button type="button" style={fs(14.5)} className="mt-1 min-h-[46px] rounded-2xl bg-ink px-[22px] font-display font-bold text-background"
          onClick={() => { S.activitiesStatus = "loading"; notify(); loadActivities(); }}>{t.retryBtn}</button>
      )}
    </div>
  );
}
