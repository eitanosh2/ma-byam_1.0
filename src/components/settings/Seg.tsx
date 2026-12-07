import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { isRtl } from "@/lib/app";

/** Segmented control: the selected option is an ink plate. */
export function Seg<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: { value: T; label: React.ReactNode }[] }) {
  return (
    <ToggleGroup type="single" dir={isRtl() ? "rtl" : "ltr"} value={value} onValueChange={(v: string) => v && onChange(v as T)}
      className="grid w-full gap-[5px] rounded-[14px] bg-secondary p-[5px]" style={{ gridTemplateColumns: `repeat(${options.length}, 1fr)` }}>
      {options.map(o => (
        <ToggleGroupItem key={o.value} value={o.value}
          className="flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-[10px] border-0 bg-transparent px-2 font-display text-[calc(13.5px*var(--text-scale))] font-bold text-ink-soft shadow-none data-[state=on]:bg-ink data-[state=on]:text-background">
          {o.label}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}
