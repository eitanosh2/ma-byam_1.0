import { ICONS, categoryArtSvg, bannerArtSvg } from "@/art/art";
import { cn } from "@/lib/utils";

/** Renders one of our own generated SVG strings (art.ts). Never pass user text through here unescaped. */
export function Svg({ html, className }: { html: string; className?: string }) {
  return <span className={className} dangerouslySetInnerHTML={{ __html: html }} />;
}

/** A drawn icon from the ICONS registry (never emoji). `size`: sm 16px, default 20px, lg 24px. */
export function Icon({ name, size, className }: { name: string; size?: "sm" | "lg"; className?: string }) {
  const px = size === "sm" ? 16 : size === "lg" ? 24 : 20;
  const sw = size === "sm" ? 2.1 : size === "lg" ? 1.8 : 1.9;
  return (
    <svg className={cn("shrink-0 stroke-current fill-none", className)} width={px} height={px} viewBox="0 0 24 24"
      strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: (ICONS as any)[name] || "" }} />
  );
}

/** Generated poster for an activity; a real photo (only when the organizer's page shows it) sits on top and removes itself on error. */
export function PlateArt({ a, className }: { a: any; className?: string }) {
  return (
    <div className={cn("plate-art absolute inset-0 overflow-hidden [&>svg]:absolute [&>svg]:inset-0 [&>svg]:size-full", className)} data-cat={a.category}>
      <span className="contents" dangerouslySetInnerHTML={{ __html: categoryArtSvg(a) }} />
      {a.image_url && <img src={a.image_url} alt="" loading="lazy" className="absolute inset-0 size-full object-cover"
        onError={e => (e.currentTarget as HTMLImageElement).remove()} />}
    </div>
  );
}

/** Profile banner: the user's own, else a generated per-user one (the designed default). */
export function Banner({ seed, url, className }: { seed: string; url?: string | null; className?: string }) {
  return url
    ? <img src={url} alt="" className={cn("size-full object-cover", className)} />
    : <Svg html={bannerArtSvg(seed)} className={cn("block size-full [&>svg]:size-full", className)} />;
}
