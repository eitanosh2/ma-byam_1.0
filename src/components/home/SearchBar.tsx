import { fs } from "@/lib/home";

export function SearchBar({ value, onChange, placeholder, label }: { value: string; onChange: (v: string) => void; placeholder: string; label?: string }) {
  return (
    <div className="group flex min-h-[54px] w-full min-w-0 flex-1 items-center gap-2.5 rounded-2xl border-[1.5px] bg-card px-[18px] focus-within:border-primary">
      <svg className="size-5 shrink-0 fill-none stroke-ink-faint group-focus-within:stroke-primary" viewBox="0 0 24 24" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="11" cy="11" r="7.2" /><path d="m20.5 20.5-4.1-4.1" />
      </svg>
      <input type="search" value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder} aria-label={label || placeholder}
        style={fs(15.5)} className="min-w-0 flex-1 border-none bg-transparent py-[15px] font-medium text-ink outline-none placeholder:text-ink-faint [&::-webkit-search-cancel-button]:appearance-none" />
    </div>
  );
}
