import { useT } from "@/lib/app";
import { kindLabel } from "@/lib/format";
import { fs } from "@/lib/home";

/** The small coloured kind label (חוג / אירוע / פעילות); takes its ink from the nearest [data-cat]. */
export function KindLabel({ a }: { a: any }) {
  const t = useT();
  return (
    <span style={fs(10.5)} className="inline-flex items-center gap-[5px] self-start font-display font-bold tracking-[0.05em] text-[var(--cat,var(--accent))]">
      <span className="size-[7px] rounded-[2px] bg-[var(--cat,var(--accent))]" />{kindLabel(a, t)}
    </span>
  );
}
