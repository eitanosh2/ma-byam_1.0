import { useEffect, useRef, useState } from "react";
import { TextInput, View } from "react-native";
import { Pressable } from "@/components/ui/pressable";
import { sb, withTimeout, isNetworkFailure } from "@/lib/supabase";
import { S, useApp, L as getT, toast, awardAchievements, checkAchievements } from "@/lib/app";
import { fmtDate } from "@/lib/format";
import { confirmAsync, useColors } from "@/lib/detail";
import { FillIcon, dirStyle } from "@/components/detail/parts";
import { Icon } from "@/components/shared/Svg";
import { Text, bodyFamily } from "@/components/ui/text";
import { EmptyState, Scene } from "@/components/ui/empty-state";
import { cn } from "@/lib/utils";
import { FlagButton } from "@/components/safety/SafetySheet";
import { textScale } from "@/lib/scale";

export const REVIEW_MAX = 100;

// The draft starts blank rather than null so the form can paint before the network answers.
// A review posts under the writer's name unless they tick "anonymously". The DB column still DEFAULTS to
// anonymous on purpose (a row that reaches the table without the field hides a name nobody meant to hide),
// so the UI default lives only here.
const emptyReviewDraft = () => ({ rating: 0, body: "", anonymous: false });
type Draft = ReturnType<typeof emptyReviewDraft>;

function Stars({ value, size = 17 }: { value: number; size?: number }) {
  const pal = useColors();
  const filled = Math.round(value);
  return (
    <View className="flex-row gap-0.5">
      {[1, 2, 3, 4, 5].map(n => <FillIcon key={n} name="star" size={size} stroke={pal.gold} fill={n <= filled ? pal.gold : undefined} strokeWidth={1.8} />)}
    </View>
  );
}

/** Star rating + optional 100-char note. Read by anyone; written only by an account. The list comes from the
 *  activity_reviews_public() RPC, so anonymous rows have no author on the client at all. */
export function ReviewsBlock({ activityId }: { activityId: string }) {
  useApp();
  const t = getT();
  const pal = useColors();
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
    // A slow backend must not overwrite words already typed. Compared against the blank draft, not a literal.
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
    const firstOnIt = !mine && count === 0;
    try {
      const { error } = await withTimeout(sb.from("activity_reviews").upsert({
        activity_id: activityId, user_id: uid, rating: draft.rating, body: body || null, is_anonymous: draft.anonymous
      }, { onConflict: "activity_id,user_id" })) as any;
      if (error) throw error;
      S.socialFactsCache = null; checkAchievements();
      if (firstOnIt) awardAchievements(["first_voice"]);
      await load({ forceDraft: true });   // show what was stored, not what was typed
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
    if (!(await confirmAsync(t.deleteReviewPrompt, t.deleteReview))) return;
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
    <View className="border-y border-border py-1">
      {/* The whole summary row is the control: one Pressable, nothing interactive nested inside. */}
      <Pressable trackFrom="ReviewsBlock" accessibilityRole="button" accessibilityState={{ expanded: open }} trackAs="reviews_toggle" onPress={() => setOpen(o => !o)}
        className="flex-row flex-wrap items-center justify-between gap-3 rounded-2xl py-3.5 active:bg-secondary">
        <View className="flex-row items-center gap-[9px]">
          <Stars value={avg} />
          {count
            ? <><Text display weight="800" size={15}>{avg.toFixed(1)}</Text><Text weight="600" size={12.5} className="text-ink-soft">{t.outOfFive}</Text></>
            : <Text weight="600" size={12.5} className="text-ink-soft">{t.noRatingsYet}</Text>}
        </View>
        <View className="flex-row items-center gap-1">
          <Text display weight="700" size={13} className="text-ink-soft">{t.reviewsLabel} {count}</Text>
          <View style={{ transform: [{ rotate: open ? "180deg" : "0deg" }] }}><Icon name="caretDown" size={16} color={pal["ink-soft"]} strokeWidth={2.1} /></View>
        </View>
      </Pressable>
      {open && (
        <View className="gap-3.5 pb-4 pt-0.5">
          {count ? (
            <View>
              {reviews.map((r, i) => {
                const named = !r.is_anonymous && r.display_name;
                return (
                  <View key={i} className={cn("gap-1.5 py-[13px]", i > 0 && "border-t border-border")}>
                    <View className="flex-row flex-wrap items-center gap-2">
                      <Text display weight={named ? "700" : "400"} size={13.5} className={named ? "" : "text-ink-soft"}>{named ? r.display_name : t.anonymousName}</Text>
                      <Stars value={r.rating} size={14} />
                      <Text size={11.5} className="ms-auto text-ink-faint">{fmtDate(String(r.created_at).slice(0, 10), S.lang)}</Text>
                      {r.id !== mine?.id ? <FlagButton target={{ kind: "review", ref: r.id, name: named ? r.display_name : t.anonymousName }} /> : null}
                    </View>
                    {r.body ? <Text size={14} style={dirStyle()}>{r.body}</Text> : null}
                  </View>
                );
              })}
            </View>
          ) : <EmptyState scene="reviews" height={70} body={t.noReviewsYet} />}

          {!canWrite ? <Text size={13} className="text-ink-soft">{t.reviewGuestNote}</Text> : (
            <View className="gap-[11px]">
              <Text weight="700" size={13.5}>{mine ? t.yourReviewTitle : t.writeReviewTitle}</Text>
              <View accessibilityLabel={t.ratingLabel} className="flex-row gap-1">
                {[1, 2, 3, 4, 5].map(n => (
                  <Pressable trackFrom="ReviewsBlock" key={n} accessibilityRole="button" accessibilityState={{ selected: n <= draft.rating }} accessibilityLabel={t.starsAria(n)}
                    trackAs={"review_stars_" + n} noTrack onPress={() => setDraft(d => ({ ...d, rating: n }))} hitSlop={4} className="active:scale-90">
                    <FillIcon name="star" size={27} stroke={pal.gold} fill={n <= draft.rating ? pal.gold : undefined} strokeWidth={1.8} />
                  </Pressable>))}
              </View>
              <TextInput multiline maxLength={REVIEW_MAX} placeholder={t.reviewPlaceholder} placeholderTextColor={pal["ink-faint"]} accessibilityLabel={t.reviewBodyLabel}
                value={draft.body} onChangeText={v => setDraft(d => ({ ...d, body: v }))}
                className="min-h-[74px] rounded-2xl border border-input bg-card px-4 py-3 text-foreground"
                style={{ fontFamily: bodyFamily(S.lang), fontSize: 15 * textScale(), ...dirStyle(), textAlignVertical: "top" }} />
              <View className="flex-row items-center justify-between gap-3">
                <Pressable trackFrom="ReviewsBlock" accessibilityRole="checkbox" accessibilityState={{ checked: draft.anonymous }} trackAs="review_anonymous" onPress={() => setDraft(d => ({ ...d, anonymous: !d.anonymous }))}
                  className="flex-row items-center gap-2">
                  <View className={cn("size-[18px] items-center justify-center rounded-[5px] border", draft.anonymous ? "border-primary bg-primary" : "border-input bg-card")}>
                    {draft.anonymous ? <Icon name="check" size={13} color={pal["accent-ink"]} strokeWidth={3} /> : null}
                  </View>
                  <Text size={13} className="text-ink-soft">{t.postAnonymously}</Text>
                </Pressable>
                <Text size={12} className="text-ink-faint">{draft.body.length}/{REVIEW_MAX}</Text>
              </View>
              <View className="flex-row gap-2.5">
                <Pressable trackFrom="ReviewsBlock" accessibilityRole="button" disabled={!draft.rating || saving} trackAs="review_publish" onPress={submit}
                  className={cn("min-h-[46px] flex-1 items-center justify-center rounded-md bg-primary", (!draft.rating || saving) && "opacity-40")}>
                  <Text display weight="700" size={14.5} className="text-primary-foreground">{saving ? t.savingBtn : mine ? t.updateReview : t.submitReview}</Text>
                </Pressable>
                {mine && (
                  <Pressable trackFrom="ReviewsBlock" accessibilityRole="button" trackAs="review_delete" onPress={remove} className="min-h-[46px] items-center justify-center rounded-2xl border border-border px-4">
                    <Text display weight="700" size={13.5} className="text-destructive">{t.deleteReview}</Text>
                  </Pressable>)}
              </View>
            </View>
          )}
        </View>
      )}
    </View>
  );
}
