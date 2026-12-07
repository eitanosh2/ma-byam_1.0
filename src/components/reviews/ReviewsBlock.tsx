import { useEffect, useRef, useState } from "react";
import { sb, withTimeout, isNetworkFailure } from "@/lib/supabase";
import { S, useApp, L as getT, toast } from "@/lib/app";
import { fmtDate } from "@/lib/format";
import { Icon } from "@/components/shared/Svg";
import { cn } from "@/lib/utils";

export const REVIEW_MAX = 100;

// The draft starts blank rather than null so the form can paint before the network answers.
// A review posts under the writer's name unless they tick "anonymously". The DB column still
// DEFAULTS to anonymous on purpose (a row that reaches the table without the field hides a name
// nobody meant to hide), so the UI default lives only here.
const emptyReviewDraft = () => ({ rating: 0, body: "", anonymous: false });
type Draft = ReturnType<typeof emptyReviewDraft>;

function Stars({ value, size = 17 }: { value: number; size?: number }) {
  const filled = Math.round(value);
  return (
    <span className="flex shrink-0 gap-0.5">
      {[1, 2, 3, 4, 5].map(n => (
        <Icon key={n} name="star" className={cn(size === 14 ? "size-[14px]" : "size-[17px]", n <= filled ? "fill-gold stroke-gold" : "stroke-ink opacity-30")} />
      ))}
    </span>
  );
}

/** Star rating + optional 100-char note. Read by anyone; written only by an account. The list comes from the
 *  activity_reviews_public() RPC, so anonymous rows have no author on the client at all. */
export function ReviewsBlock({ activityId }: { activityId: string }) {
  useApp();
  const t = getT();
  const [reviews, setReviews] = useState<any[]>([]);
  const [mine, setMine] = useState<any>(null);
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<Draft>(emptyReviewDraft);
  const [saving, setSaving] = useState(false);
  const draftRef = useRef<Draft>(draft);
  draftRef.current = draft;
  const uid = S.currentUserId;
  const canWrite = !!uid && !S.isGuest;

  async function load(opts: { forceDraft?: boolean } = {}) {
    // An unreachable server means "no reviews yet", never a broken sheet.
    let list: any[] = [];
    try {
      const { data, error } = await withTimeout(sb.rpc("activity_reviews_public", { p_activity_id: activityId })) as any;
      if (error) throw error;
      list = data || [];
    } catch (err: any) { console.warn("reviews unavailable:", err.message); }
    let my: any = null;
    if (uid) {
      try {
        const { data } = await withTimeout(sb.from("activity_reviews").select("id, rating, body, is_anonymous")
          .eq("activity_id", activityId).eq("user_id", uid).maybeSingle()) as any;
        my = data || null;
      } catch (err: any) { console.warn("own review unavailable:", err.message); }
    }
    setReviews(list); setMine(my);
    // A slow backend must not overwrite words already typed. Compared against the blank draft, not a literal,
    // so flipping the default cannot silently invert this check.
    const blank = emptyReviewDraft(), d = draftRef.current;
    const touched = d.rating || d.body || d.anonymous !== blank.anonymous;
    if (opts.forceDraft || !touched) setDraft(my ? { rating: my.rating, body: my.body || "", anonymous: my.is_anonymous } : emptyReviewDraft());
    return my;
  }

  useEffect(() => { setDraft(emptyReviewDraft()); setOpen(false); load(); /* eslint-disable-next-line */ }, [activityId, uid]);

  const count = reviews.length;
  const avg = count ? reviews.reduce((s, r) => s + r.rating, 0) / count : 0;

  async function submit() {
    if (!uid || !draft.rating) return;
    setSaving(true);
    const body = draft.body.trim().slice(0, REVIEW_MAX);
    try {
      const { error } = await withTimeout(sb.from("activity_reviews").upsert({
        activity_id: activityId, user_id: uid, rating: draft.rating, body: body || null, is_anonymous: draft.anonymous
      }, { onConflict: "activity_id,user_id" })) as any;
      if (error) throw error;
      // Show what was stored, not what was typed (the body is trimmed and capped on the way out).
      await load({ forceDraft: true });
      setOpen(true);
      toast(t.reviewSaved);
    } catch (err) {
      console.error(err);
      toast(isNetworkFailure(err) ? t.errServerDown : t.reviewFailed);
    }
    setSaving(false);
  }

  async function remove() {
    if (!uid || !mine) return;
    if (!confirm(t.deleteReviewPrompt)) return;
    try {
      const { error } = await withTimeout(sb.from("activity_reviews").delete().eq("id", mine.id)) as any;
      if (error) throw error;
      await load({ forceDraft: true });
      setDraft(emptyReviewDraft()); // the draft IS what was just thrown away: back to blank
      toast(t.reviewDeleted);
    } catch (err) {
      console.error(err);
      toast(isNetworkFailure(err) ? t.errServerDown : t.reviewFailed);
    }
  }

  return (
    <div className="border-y py-1">
      {/* The whole summary row is the control: a real <button>, since nothing interactive is nested inside. */}
      <button type="button" aria-expanded={open} aria-controls="revBodyWrap" onClick={() => setOpen(o => !o)}
        className="-mx-2.5 flex w-[calc(100%+20px)] flex-wrap items-center justify-between gap-3 rounded-2xl px-2.5 py-3.5 text-start hover:bg-secondary active:bg-secondary">
        <span className="flex min-w-0 items-center gap-[9px]">
          <Stars value={avg} />
          {count
            ? <><span className="font-display text-[15px] font-extrabold tabular-nums">{avg.toFixed(1)}</span><span className="text-[12.5px] font-semibold text-ink-soft">{t.outOfFive}</span></>
            : <span className="text-[12.5px] font-semibold text-ink-soft">{t.noRatingsYet}</span>}
        </span>
        <span className="flex shrink-0 items-center gap-1 font-display text-[13px] font-bold text-ink-soft">
          {t.reviewsLabel} {count}
          <Icon name="caretDown" size="sm" className={cn("transition-transform", open && "rotate-180")} />
        </span>
      </button>
      <div id="revBodyWrap" hidden={!open} className="flex flex-col gap-3.5 pb-4 pt-0.5">
        {count ? (
          <div className="flex flex-col">
            {reviews.map((r, i) => {
              const named = !r.is_anonymous && r.display_name;
              return (
                <div key={i} className={cn("flex flex-col gap-1.5 py-[13px]", i > 0 && "border-t")}>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={cn("font-display text-[13.5px]", named ? "font-bold" : "font-semibold text-ink-soft")}>{named ? r.display_name : t.anonymousName}</span>
                    <Stars value={r.rating} size={14} />
                    <span className="ms-auto text-[11.5px] text-ink-faint">{fmtDate(String(r.created_at).slice(0, 10), S.lang)}</span>
                  </div>
                  {r.body && <p className="m-0 [overflow-wrap:anywhere] text-sm leading-relaxed">{r.body}</p>}
                </div>
              );
            })}
          </div>
        ) : <p className="m-0 text-[13px] leading-relaxed text-ink-soft">{t.noReviewsYet}</p>}

        {!canWrite ? <p className="m-0 text-[13px] leading-relaxed text-ink-soft">{t.reviewGuestNote}</p> : (
          <div className="flex flex-col gap-[11px]">
            <p className="m-0 text-[13.5px] font-bold">{mine ? t.yourReviewTitle : t.writeReviewTitle}</p>
            <div role="group" aria-label={t.ratingLabel} className="flex gap-1">
              {[1, 2, 3, 4, 5].map(n => (
                <button key={n} type="button" aria-pressed={n <= draft.rating} aria-label={t.starsAria(n)}
                  onClick={() => setDraft(d => ({ ...d, rating: n }))} className="-m-[3px] p-[3px] active:scale-90">
                  <Icon name="star" className={cn("size-[27px]", n <= draft.rating ? "fill-gold stroke-gold" : "stroke-ink opacity-30")} />
                </button>))}
            </div>
            <textarea maxLength={REVIEW_MAX} placeholder={t.reviewPlaceholder} aria-label={t.reviewBodyLabel} value={draft.body}
              onChange={e => setDraft(d => ({ ...d, body: e.target.value }))}
              className="min-h-[74px] resize-none rounded-2xl border-[1.5px] border-input bg-card px-4 py-3 leading-relaxed outline-none focus-visible:border-primary" />
            <div className="flex items-center justify-between gap-3">
              <label className="flex cursor-pointer items-center gap-2 text-[13px] text-ink-soft">
                <input type="checkbox" checked={draft.anonymous} onChange={e => setDraft(d => ({ ...d, anonymous: e.target.checked }))} className="size-[18px] accent-[var(--accent)]" />
                {t.postAnonymously}
              </label>
              <span className="text-xs tabular-nums text-ink-faint">{draft.body.length}/{REVIEW_MAX}</span>
            </div>
            <div className="flex gap-2.5">
              <button type="button" disabled={!draft.rating || saving} onClick={submit}
                className="min-h-[46px] flex-1 rounded-2xl bg-ink font-display text-[14.5px] font-bold text-background disabled:cursor-not-allowed disabled:opacity-40">
                {saving ? t.savingBtn : mine ? t.updateReview : t.submitReview}
              </button>
              {mine && <button type="button" onClick={remove}
                className="min-h-[46px] shrink-0 rounded-2xl border-[1.5px] px-4 font-display text-[13.5px] font-bold text-destructive">{t.deleteReview}</button>}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
