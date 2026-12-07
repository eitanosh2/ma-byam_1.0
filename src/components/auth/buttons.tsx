import * as React from "react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

/** The primary "plate" button: full-width cyan pill. */
export const PlateBtn = React.forwardRef<HTMLButtonElement, React.ComponentProps<"button">>(({ className, ...p }, ref) => (
  <Button ref={ref} {...p} className={cn("h-auto min-h-[54px] w-full rounded-full bg-[var(--plate)] px-[22px] py-3.5 font-display text-[calc(16px*var(--text-scale))] font-bold tracking-tight text-[var(--plate-ink)] hover:bg-[var(--plate)] hover:brightness-110 active:translate-y-0.5 disabled:opacity-40", className)} />
));
PlateBtn.displayName = "PlateBtn";

export function OutlineBtn({ className, ...p }: React.ComponentProps<"button">) {
  return <Button variant="outline" {...p} className={cn("h-auto min-h-[54px] w-full rounded-full border-[1.5px] border-[var(--line-strong)] bg-card px-[22px] py-3.5 font-display text-[calc(16px*var(--text-scale))] font-bold tracking-tight text-ink hover:bg-secondary", className)} />;
}

export function TextLink({ className, ...p }: React.ComponentProps<"button">) {
  return <button type="button" {...p} className={cn("cursor-pointer px-0.5 py-1 text-[calc(14px*var(--text-scale))] font-semibold text-ink-soft [&_b]:text-ink [&_b]:underline [&_b]:decoration-primary [&_b]:decoration-2 [&_b]:underline-offset-[3px] hover:[&_b]:text-primary", className)} />;
}

export const Mark = ({ className }: { className?: string }) => (
  <span className={className}>מה בי<i className="not-italic text-gold">״</i>ם</span>
);
