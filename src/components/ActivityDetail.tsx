import { useEffect } from "react";
import {
  S, useApp, L as getT, isRtl, closeDetail, go, toggleFavorite, activityStatusInfo, followedFavoritesFor, activityById
} from "@/lib/app";
import { kindLabel, factRowsFor, ctaForKind, priceCompact, displayNameOf, bidiIsolate, escHtml } from "@/lib/format";
import { Icon, PlateArt } from "@/components/shared/Svg";
import { UserAvatar } from "@/components/shared/UserAvatar";
import { DetailMap } from "@/components/detail/DetailMap";
import { ReviewsBlock } from "@/components/reviews/ReviewsBlock";
import { closeMapSheet } from "@/components/MapSheet";
import { cn } from "@/lib/utils";

const STATUS_CLS: Record<string, string> = {
  open: "bg-forest/15 text-forest",
  full: "bg-destructive/15 text-destructive",
  cancelled: "bg-destructive/15 text-destructive",
  postponed: "bg-gold/20 text-gold",
};

// A name under an activity opens that person's profile. Its back button returns to the screen underneath
// and (params.reopenDetail, honoured by the OtherProfile screen) reopens the activity on top again.
function openProfileFromDetail(userId: string, activityId: string) {
  closeMapSheet();
  closeDetail();
  go("otherProfile", { userId, reopenDetail: activityId });
}

/** Friends who saved it: real data only (people you follow, read from followedFavoritesByActivity), never an attendance count.
 *  One person: the whole row is the way in. Several: each face and the named link is its own. */
function DetailFriends({ activityId }: { activityId: string }) {
  const t = getT();
  const users = followedFavoritesFor(activityId);
  if (!users.length) return null;
  const nameOf = (u: any) => displayNameOf(u) || "?";
  const open = (id: string) => openProfileFromDetail(id, activityId);
  if (users.length === 1) {
    const u = users[0];
    return (
      <button type="button" onClick={() => open(u.id)}
        className="flex w-full items-center gap-3 rounded-2xl bg-secondary px-[15px] py-3.5 text-start hover:brightness-[0.97]">
        <UserAvatar u={u} size={30} />
        <span className="text-[13.5px] font-semibold leading-snug"
          dangerouslySetInnerHTML={{ __html: t.savedByLine([bidiIsolate(escHtml(nameOf(u)))], 1) }} />
        <Icon name={isRtl() ? "chevron" : "chevronBack"} size="sm" className="ms-auto text-ink-faint" />
      </button>
    );
  }
  const shown = users.slice(0, 4);
  const html = t.savedByLine(
    shown.slice(0, 2).map(u => `<button type="button" class="font-extrabold underline decoration-1 underline-offset-[3px]" data-open-user="${escHtml(u.id)}">${bidiIsolate(escHtml(nameOf(u)))}</button>`),
    users.length);
  return (
    <div className="flex items-center gap-3 rounded-2xl bg-secondary px-[15px] py-3.5">
      <span className="flex shrink-0">
        {shown.map((u, i) => (
          <button key={u.id} type="button" aria-label={nameOf(u)} onClick={() => open(u.id)}
            className={cn("rounded-full border-2 border-secondary", i > 0 && "-ms-2.5")}><UserAvatar u={u} size={30} /></button>))}
      </span>
      <span className="text-[13.5px] font-semibold leading-snug"
        onClick={e => { const b = (e.target as HTMLElement).closest("[data-open-user]") as HTMLElement | null; if (b) open(b.dataset.openUser!); }}
        dangerouslySetInnerHTML={{ __html: html }} />
    </div>
  );
}

/** Real full screen (not a modal): full-bleed plate, a sheet lifted over it, a docked CTA that cannot scroll out of reach. */
export default function ActivityDetail() {
  useApp();
  const id = S.detailId;
  const a = activityById(id);

  useEffect(() => {
    if (!id) return;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") closeDetail(); };
    document.addEventListener("keydown", onKey);
    return () => { document.body.style.overflow = ""; document.removeEventListener("keydown", onKey); };
  }, [id]);
  // The row vanished (cache replaced by a smaller live list): leave rather than show an empty screen.
  useEffect(() => { if (id && !a) closeDetail(); }, [id, a]);
  // A new activity opens at the top of its sheet.
  useEffect(() => { if (id) document.getElementById("detailScroll")?.scrollTo(0, 0); }, [id]);

  if (!a) return null;
  const t = getT();
  const status = activityStatusInfo(a);
  const cta = ctaForKind(a, t);
  const canSave = !S.isGuest && !!S.currentUserId && !!a.id;
  const isFav = !!a.id && S.favoriteIds.has(a.id);
  const rows = factRowsFor(a, S.lang);

  return (
    <div id="detailScroll" data-cat={a.category} className="fixed inset-0 z-[120] overflow-y-auto overscroll-contain bg-background">
      <div className="relative h-[46vh] max-h-[420px] min-h-[260px] w-full overflow-hidden">
        <PlateArt a={a} />
        <div className="absolute inset-0 bg-gradient-to-b from-black/50 to-transparent to-[34%]" />
      </div>
      <div className="pointer-events-none fixed inset-x-3.5 z-[4] mx-auto flex max-w-[430px] items-center justify-between"
        style={{ top: "calc(12px + env(safe-area-inset-top))" }}>
        <button type="button" aria-label={t.backLabel} onClick={closeDetail}
          className="pointer-events-auto grid size-11 place-items-center rounded-full bg-[hsl(50_100%_96%/0.93)] text-[#111] shadow-lg backdrop-blur transition-transform hover:bg-white active:scale-90">
          <Icon name={isRtl() ? "chevronBack" : "chevron"} size="lg" />
        </button>
        {canSave && (
          <button type="button" data-fav-id={a.id} aria-pressed={isFav} aria-label={isFav ? t.unfavoriteLabel : t.favoriteLabel}
            onClick={() => toggleFavorite(a.id)}
            className={cn("pointer-events-auto grid size-11 place-items-center rounded-full bg-[hsl(50_100%_96%/0.93)] shadow-lg backdrop-blur transition-transform hover:bg-white active:scale-90",
              isFav ? "text-[var(--stamp)]" : "text-[#111]")}>
            <Icon name="heart" size="lg" className={isFav ? "fill-[var(--stamp)] stroke-[var(--stamp)]" : ""} />
          </button>)}
      </div>

      <div className="relative z-[2] mx-auto -mt-[30px] flex max-w-[430px] flex-col gap-5 rounded-t-[30px] bg-background px-[18px] pb-[130px] pt-[26px]">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full py-[5px] pe-3 ps-2.5 font-display text-[11.5px] font-bold tracking-wide"
              style={{ background: "color-mix(in srgb, var(--cat, var(--accent)) 15%, transparent)", color: "var(--cat, var(--accent))" }}>
              <span className="size-[7px] rounded-[2px] bg-current" />{kindLabel(a, t)}
            </span>
            <span className={cn("inline-flex rounded-full bg-secondary px-[11px] py-[5px] text-[11.5px] font-bold text-ink-soft", STATUS_CLS[status.status])}>{status.label}</span>
            <span className="rounded-full border px-[13px] py-[7px] text-[12.5px] font-semibold text-ink-soft">{t.categories[a.category] || a.category}</span>
          </div>
          <h1 className="display display-xl mt-3.5">{a.title}</h1>
          {a.organization_name && <p className="mb-0 mt-1.5 text-[13.5px] text-ink-soft">{t.hostedBy} <b className="font-bold text-ink">{a.organization_name}</b></p>}
        </div>
        {a.description && a.description !== a.title && <p className="m-0 text-[15px] leading-[1.68] [text-wrap:pretty]">{a.description}</p>}
        {a.short_description && <p className="m-0 leading-relaxed text-ink-soft">{a.short_description}</p>}
        <div className="flex flex-col border-y">
          {rows.map(([ic, main, sub], i) => (
            <div key={i} className={cn("flex items-start gap-[13px] px-0.5 py-3.5", i > 0 && "border-t")}>
              <Icon name={ic} className="mt-0.5 stroke-[var(--cat,var(--accent))]" />
              <div className="flex min-w-0 flex-col gap-[3px]">
                <b className="text-[14.5px] font-bold tabular-nums">{main}</b>
                {sub && <span className="text-[13px] leading-normal text-ink-soft">{sub}</span>}
              </div>
            </div>))}
        </div>
        <DetailMap a={a} />
        {a.id && <DetailFriends activityId={a.id} />}
        {a.id && <ReviewsBlock activityId={a.id} />}
        {(a.topics || []).length > 0 && (
          <div className="flex flex-wrap gap-2">
            {a.topics.map((x: string) => <span key={x} className="rounded-full border px-[13px] py-[7px] text-[12.5px] font-semibold text-ink-soft">{x}</span>)}
          </div>)}
      </div>

      <div className="fixed inset-x-0 bottom-0 z-[5] flex items-center gap-3.5 border-t bg-background/90 px-[18px] pt-3 backdrop-blur-xl"
        style={{ paddingBottom: "calc(12px + env(safe-area-inset-bottom))" }}>
        <div className="mx-auto flex w-full max-w-[430px] items-center gap-3.5">
          <span className="flex shrink-0 flex-col gap-px">
            <span className="text-[11px] font-semibold text-ink-faint">{t.priceLabel}</span>
            <b className="font-display text-[19px] font-extrabold tracking-tight tabular-nums">{priceCompact(a, t)}</b>
          </span>
          {cta.disabled
            ? <span className="pointer-events-none flex min-h-[54px] min-w-0 flex-1 items-center justify-center whitespace-nowrap rounded-full bg-secondary px-5 py-3.5 font-display text-base font-bold text-ink-faint">{cta.label}</span>
            : <a href={cta.href!} target="_blank" rel="noopener"
                className="flex min-h-[54px] min-w-0 flex-1 items-center justify-center gap-[9px] whitespace-nowrap rounded-full bg-primary px-5 py-3.5 font-display text-base font-bold text-white no-underline transition hover:brightness-110 active:translate-y-0.5">
                {cta.icon && <Icon name={cta.icon} />}{cta.label}
              </a>}
        </div>
      </div>
    </div>
  );
}
