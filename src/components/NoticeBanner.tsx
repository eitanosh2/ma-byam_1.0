import { S, useApp, dismissNotice, ACH_BY_KEY } from "@/lib/app";
import { Icon } from "@/components/shared/Svg";

/** The top notice: a black banner sliding down from the top (both themes), one at a time, tap to dismiss. Also the toast. */
export default function NoticeBanner() {
  useApp();
  const n = S.notices[0];
  const def = n?.achKey ? ACH_BY_KEY[n.achKey] : null;
  return (
    <>
      {n && (
        <button type="button" onClick={dismissNotice} key={n.title + (n.body || "")}
          className="fixed inset-x-3 top-3 z-[200] mx-auto flex max-w-[406px] animate-in slide-in-from-top-4 items-center gap-3 rounded-2xl bg-black px-4 py-3 text-start text-[#FFF4C7] shadow-xl">
          {def && <span className="grid size-9 shrink-0 place-items-center rounded-lg" style={{ background: `var(${def.ink})` }}><Icon name={def.icon} /></span>}
          <span className="flex flex-col"><b className="text-[15px]">{n.title}</b>{n.body && <span className="text-[13px] opacity-80">{n.body}</span>}</span>
        </button>
      )}
      {S.toastMsg && (
        <div role="status" className="fixed inset-x-0 bottom-24 z-[210] mx-auto w-fit max-w-[90vw] rounded-full bg-ink px-4 py-2 text-sm text-background">{S.toastMsg}</div>
      )}
    </>
  );
}
