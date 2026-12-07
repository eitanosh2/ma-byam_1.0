import { useEffect, useRef, useState } from "react";
import { useT } from "@/lib/app";
import { PostCard } from "@/components/activity/PostCard";
import { fs } from "@/lib/home";

/**
 * One post per view. A swipe moves exactly one (scroll-snap-stop), a mouse drag moves one,
 * and the dots pick a post (the current one is cyan). scrollLeft runs negative in RTL, so
 * positions are read off its magnitude and written with the direction's sign.
 */
export function PostCarousel({ list }: { list: any[] }) {
  const t = useT();
  const track = useRef<HTMLDivElement>(null);
  const [idx, setIdx] = useState(0);
  const drag = useRef<{ x0: number | null; last: number }>({ x0: null, last: 0 });
  const dir = () => (track.current && getComputedStyle(track.current).direction === "rtl" ? -1 : 1);
  const current = () => { const el = track.current!; return Math.round(Math.abs(el.scrollLeft) / Math.max(1, el.clientWidth)); };

  // A new list starts at its first post.
  const key = list.map(a => a.id).join(",");
  useEffect(() => { if (track.current) track.current.scrollLeft = 0; setIdx(0); }, [key]);

  const goTo = (i: number) => {
    const el = track.current; if (!el) return;
    const to = Math.max(0, Math.min(list.length - 1, i));
    const smooth = !matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollTo({ left: dir() * to * el.clientWidth, behavior: smooth ? "smooth" : "auto" });
    setIdx(to);
  };

  if (!list.length) return <p style={fs(13.5)} className="m-0 px-0.5 py-5 text-ink-faint">{t.emptyStateMsg}</p>;
  return (
    <div className="w-full">
      <div ref={track} onScroll={() => setIdx(current())}
        onPointerDown={e => { if (e.pointerType === "mouse" && e.button === 0) drag.current.x0 = e.clientX; }}
        onPointerUp={e => {
          const { x0 } = drag.current; if (x0 === null) return;
          drag.current.x0 = null;
          const dx = e.clientX - x0;
          if (Math.abs(dx) < 30) return;
          drag.current.last = performance.now();
          // Dragging toward the inline end brings the next post in.
          goTo(current() + (dx * dir() < 0 ? 1 : -1));
        }}
        onClickCapture={e => { if (performance.now() - drag.current.last < 250) { e.stopPropagation(); e.preventDefault(); } }}
        onDragStart={e => e.preventDefault()}
        className="flex snap-x snap-mandatory overflow-x-auto overflow-y-hidden overscroll-x-contain rounded-[22px] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden [@media(hover:hover)_and_(pointer:fine)]:cursor-grab [@media(hover:hover)_and_(pointer:fine)]:select-none">
        {list.map(a => <PostCard key={a.id} a={a} />)}
      </div>
      <div className="mt-[7px] flex min-h-[7px] justify-center gap-1.5">
        {list.length > 1 && list.map((_, k) => (
          <button key={k} type="button" aria-label={`${k + 1} / ${list.length}`} aria-current={k === idx} onClick={() => goTo(k)}
            className={`h-[7px] rounded-full p-0 transition-[width,background] duration-200 ${k === idx ? "w-[18px] bg-primary" : "w-[7px] bg-ink/20"}`} />
        ))}
      </div>
    </div>
  );
}
