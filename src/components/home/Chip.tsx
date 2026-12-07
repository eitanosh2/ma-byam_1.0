import type { CSSProperties } from "react";
import { cn } from "@/lib/utils";
import { fs } from "@/lib/home";

export function Chip({ on, label, color, onClick, small }: { on: boolean; label: string; color?: string; onClick: () => void; small?: boolean }) {
  return (
    <button type="button" aria-pressed={on} onClick={onClick}
      style={{ ...fs(small ? 12.5 : 13), ...(color ? { "--chip-color": color } as CSSProperties : {}) }}
      className={cn("inline-flex flex-none items-center whitespace-nowrap rounded-full border px-3.5 py-[7px] font-semibold transition-colors",
        small && "px-3 py-1.5 font-medium",
        on ? "border-[var(--chip-color,var(--accent))] bg-[var(--chip-color,var(--accent))] text-white" : "border-border bg-card text-ink-soft")}>
      {label}
    </button>
  );
}

export function ChipRow({ children, label }: { children: React.ReactNode; label?: string }) {
  return <div aria-label={label} className="flex w-full gap-2 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">{children}</div>;
}
