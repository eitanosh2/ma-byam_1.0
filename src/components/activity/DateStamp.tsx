import { S, useT } from "@/lib/app";
import { LOCALE_TAG } from "@/lib/format";
import { fs } from "@/lib/home";

/** Pressed into the corner of a plate: a one-off carries its day, a weekly club its weekday (none if unknown). */
export function DateStamp({ a }: { a: any }) {
  const t = useT();
  let big: string, small: string, rec = false;
  if (a.schedule_type === "recurring") {
    const day = a.recurrence_days?.length ? t.daysShort[a.recurrence_days[0]] : null;
    if (!day) return null;
    big = day; small = t.stampWeekly; rec = true;
  } else {
    const d = new Date(a.start_date + "T00:00:00");
    if (Number.isNaN(d.getTime())) return null;
    big = String(d.getDate());
    small = new Intl.DateTimeFormat(LOCALE_TAG[S.lang] || "he-IL", { month: "short" }).format(d);
  }
  return (
    <div className="absolute start-[13px] top-[13px] z-[3] flex min-w-[46px] flex-col items-center rounded-xl bg-[hsl(50_100%_96%/0.94)] px-[9px] pb-2 pt-[7px] leading-none text-[#111]">
      <b style={fs(rec ? 14 : 19)} className="font-display font-extrabold tabular-nums tracking-[-0.04em]">{big}</b>
      <span style={fs(10)} className="mt-[3px] font-display font-bold tracking-[0.04em]">{small}</span>
    </div>
  );
}
