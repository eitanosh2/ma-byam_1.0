import { useEffect, useRef, useState } from "react";
import { openSendSheet } from "@/components/activity/SendButton";
import { Animated, BackHandler, Platform, ScrollView, View, useWindowDimensions } from "react-native";
import { Pressable } from "@/components/ui/pressable";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  S, useApp, L as getT, isRtl, closeDetail, go, toggleFavorite, activityStatusInfo, followedFavoritesFor, activityById
  , goRoot, logAction, canMarkWent, hasWent, toggleWent
} from "@/lib/app";
import { kindLabel, factRowsFor, ctaForKind, priceCompact, displayNameOf, bidiIsolate } from "@/lib/format";
import { useColors, openUrl, splitSavedBy, shareActivity } from "@/lib/detail";
import { trackActivity } from "@/lib/track";
import { Icon } from "@/components/shared/Svg";
import { UserRowAvatars } from "@/components/detail/friends";
import { DetailMap } from "@/components/detail/DetailMap";
import { ActivityImage, FillIcon, RoundBtn, dirStyle } from "@/components/detail/parts";
import { ReviewsBlock } from "@/components/reviews/ReviewsBlock";
import { closeMapSheet } from "@/components/MapSheet";
import { Text } from "@/components/ui/text";
import { cn } from "@/lib/utils";
import { useSheetPresence } from "@/components/ui/motion";

// A name under an activity opens that person's profile. Its back button returns to the screen underneath
// and (params.reopenDetail, honoured by the OtherProfile screen) reopens the activity on top again.
function openProfileFromDetail(userId: string, activityId: string) {
  closeMapSheet();
  closeDetail();
  go("otherProfile", { userId, reopenDetail: activityId });
}

/** Friends who saved it: real data only (people you follow, from followedFavoritesByActivity), never an attendance count.
 *  One person: the whole row is the way in. Several: each face and each named link is its own. */
function DetailFriends({ activityId }: { activityId: string }) {
  const t = getT();
  const pal = useColors();
  const users = followedFavoritesFor(activityId);
  if (!users.length) return null;
  const nameOf = (u: any) => displayNameOf(u) || "?";
  const open = (id: string) => openProfileFromDetail(id, activityId);
  const shown = users.slice(0, 4);
  const named = shown.slice(0, users.length === 1 ? 1 : 2);
  const parts = splitSavedBy(t.savedByLine, named.map(nameOf), users.length);
  const sentence = (
    <Text weight="600" size={13.5} className="flex-1">
      {parts.map((p, i) => "text" in p
        ? <Text key={i} weight="600" size={13.5}>{p.text}</Text>
        : users.length === 1
          ? <Text key={i} weight="800" size={13.5}>{bidiIsolate(nameOf(named[p.nameIndex]))}</Text>
          : <Text key={i} weight="800" size={13.5} style={{ textDecorationLine: "underline" }} onPress={() => open(named[p.nameIndex].id)}>{bidiIsolate(nameOf(named[p.nameIndex]))}</Text>)}
    </Text>
  );
  if (users.length === 1) {
    return (
      <Pressable trackFrom="ActivityDetail" accessibilityRole="button" trackAs="friend_profile" onPress={() => open(users[0].id)} className="flex-row items-center gap-3 rounded-xl border border-border px-[15px] py-3.5 active:opacity-80">
        <UserRowAvatars users={users} />
        {sentence}
        <Icon name={isRtl() ? "chevron" : "chevronBack"} size={16} color={pal["ink-faint"]} />
      </Pressable>
    );
  }
  return (
    <View className="flex-row items-center gap-3 rounded-xl border border-border px-[15px] py-3.5">
      <UserRowAvatars users={shown} onOpen={open} />
      {sentence}
    </View>
  );
}

/** Real full screen (not a modal): full-bleed plate, a sheet lifted over it, a docked CTA that cannot scroll out of reach. */
export default function ActivityDetail() {
  useApp();
  const id = S.detailId;
  // The sheet stays on screen while it slides away, so it renders the last id until the exit ends.
  const { id: shownId, style: sheetStyle } = useSheetPresence(id);
  const a = activityById(shownId);
  const scroll = useRef<any>(null);
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const pal = useColors();
  const [moreOpen, setMoreOpen] = useState(false);
  const [descLong, setDescLong] = useState(false);

  // Android back / Escape on web closes the activity.
  useEffect(() => {
    if (!id) return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => { closeDetail(); return true; });
    let onKey: any;
    if (Platform.OS === "web" && typeof document !== "undefined") {
      onKey = (e: KeyboardEvent) => { if (e.key === "Escape") closeDetail(); };
      document.addEventListener("keydown", onKey);
    }
    return () => { sub.remove(); if (onKey) document.removeEventListener("keydown", onKey); };
  }, [id]);
  // The row vanished (cache replaced by a smaller live list): leave rather than show an empty screen.
  useEffect(() => { if (id && !activityById(id)) closeDetail(); }, [id, a]);
  // A new activity opens at the top of its sheet.
  useEffect(() => { if (id) { scroll.current?.scrollTo({ y: 0, animated: false }); setMoreOpen(false); setDescLong(false); } }, [id]);

  if (!a) return null;
  const t = getT();
  const status = activityStatusInfo(a);
  const cta = ctaForKind(a, t);
  const canSave = !!a.id;
  const isFav = !!a.id && S.favoriteIds.has(a.id);
  const price = priceCompact(a, t);
  // Every fact appears once: the price lives in the docked bar, the area and the host above.
  const rows = factRowsFor(a, S.lang)
    .filter(r => !(r[0] === "coin" && price))
    .map(r => r[0] === "pin"
      ? [r[0], r[1], String(r[2] || "").split(" · ").filter(x => x && x !== a.neighborhood && x !== a.organization_name).join(" · ")] as typeof r
      : r);
  const plateH = Math.min(420, Math.max(260, height * 0.46));
  const statusText: Record<string, string> = { full: "text-destructive", cancelled: "text-destructive", postponed: "text-gold" };

  return (
    <Animated.View accessibilityViewIsModal pointerEvents={id ? "auto" : "none"} style={[{ position: "absolute", top: 0, bottom: 0, start: 0, end: 0, zIndex: 100, elevation: 100, backgroundColor: pal.bg }, sheetStyle]} className="bg-background">
      <ScrollView ref={scroll} contentContainerStyle={{ paddingBottom: 130 + insets.bottom }} showsVerticalScrollIndicator={false}>
        <View style={{ height: plateH, overflow: "hidden" }}>
          <ActivityImage a={a} />

        </View>
        <View className="-mt-6 w-full self-center rounded-t-3xl bg-background px-5 pt-7">
          {/* Title in the middle, what it is under it, then three facts side by side in one outlined box. */}
          <View className="items-center">
            <Text display weight="700" size={27} className="text-center">{a.title}</Text>
            <Text size={14} className="mt-2 text-center text-ink-soft">
              {[...new Set([kindLabel(a, t), t.categories[a.category] || a.category, a.neighborhood])].filter(Boolean).join(" · ")}
            </Text>
          </View>
          {status.status !== "open" ? (
            <Text display weight="700" size={14.5} className={cn("mt-4 text-center text-ink", statusText[status.status])}>{status.label}</Text>) : null}

          {a.organization_name ? (
            <View className="mt-6 flex-row items-center gap-3.5 border-b border-border pb-6">
              <View className="size-11 items-center justify-center rounded-full bg-accent">
                <Text display weight="700" size={17} className="text-primary">{String(a.organization_name).trim().charAt(0)}</Text>
              </View>
              <View className="min-w-0 flex-1">
                <Text size={13} className="text-ink-soft" style={dirStyle()}>{t.hostedBy}</Text>
                <Text weight="700" size={15} numberOfLines={2} style={dirStyle()}>{a.organization_name}</Text>
              </View>
            </View>
          ) : <View className="mt-6 border-b border-border" />}

          <View className="gap-5 border-b border-border py-6">
            {rows.map(([ic, main, sub], i) => (
              <View key={i} className="flex-row items-start gap-4">
                <View className="mt-0.5"><Icon name={ic} size={24} color={pal.ink} strokeWidth={1.6} /></View>
                <View className="min-w-0 flex-1 gap-0.5">
                  <Text weight="700" size={15} style={dirStyle()}>{main}</Text>
                  {sub ? <Text size={13.5} className="text-ink-soft" style={dirStyle()}>{sub}</Text> : null}
                </View>
              </View>))}
          </View>

          {(a.description && a.description !== a.title) || a.short_description ? (
            <View className="gap-4 border-b border-border py-6">
              {a.description && a.description !== a.title ? <View>
                <Text size={15} numberOfLines={moreOpen ? undefined : 5} style={[{ lineHeight: 24 }, dirStyle()]}>{a.description}</Text>
                {/* the same text, untruncated and invisible, measured to know whether "show more" is needed */}
                <Text size={15} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
                  style={[{ lineHeight: 24, position: "absolute", opacity: 0, top: 0, start: 0, end: 0 }, dirStyle()]}
                  onTextLayout={(e: any) => { const long = e.nativeEvent.lines.length > 5; if (long !== descLong) setDescLong(long); }}>{a.description}</Text>
              </View> : null}
              {a.short_description ? <Text className="text-ink-soft" style={dirStyle()}>{a.short_description}</Text> : null}
              {a.description && (descLong || moreOpen || a.description.length > 220) ? (
                <Pressable trackFrom="ActivityDetail" accessibilityRole="button" trackAs="more" onPress={() => setMoreOpen(v => !v)} className="items-center rounded-md bg-accent py-3 active:opacity-80">
                  <Text weight="700" size={14} className="text-primary">{moreOpen ? t.showLess : t.showMore}</Text>
                </Pressable>) : null}
            </View>) : null}

          <View className="gap-6 py-6">
            {canMarkWent(a) ? <WentPill id={a.id} /> : null}
            <DetailMap a={a} />
            {a.id ? <DetailFriends activityId={a.id} /> : null}
            {a.id ? <ReviewsBlock activityId={a.id} /> : null}
            {(a.topics || []).length > 0 && (
              <View className="flex-row flex-wrap gap-2">
                {a.topics.map((x: string) => <View key={x} className="rounded-full border border-input px-[13px] py-[7px]"><Text weight="600" size={12.5}>{x}</Text></View>)}
              </View>)}
          </View>
        </View>
      </ScrollView>

      <View pointerEvents="box-none" style={{ position: "absolute", top: 12 + insets.top, start: 14, end: 14, flexDirection: "row", justifyContent: "space-between" }}>
        <RoundBtn trackAs="back" onPress={closeDetail} label={t.backLabel}><Icon name={isRtl() ? "chevronBack" : "chevron"} size={24} color="#111111" strokeWidth={1.8} /></RoundBtn>
        <View pointerEvents="box-none" style={{ flexDirection: "row", gap: 10 }}>
          {a.id ? <RoundBtn trackAs="send" onPress={() => openSendSheet(a.id)} label={t.sendLabel}>
            <FillIcon name="send" size={22} stroke="#111111" strokeWidth={2} />
          </RoundBtn> : null}
          <RoundBtn trackAs="share" onPress={() => { shareActivity(a, t.shareMessage(a.title)); if (a.id) { logAction("share", a.id); trackActivity("share_external", a.id); } }} label={t.shareLabel}>
            <FillIcon name="share" size={22} stroke="#111111" fill="#111111" strokeWidth={2} />
          </RoundBtn>
          {canSave ? (
            <RoundBtn trackAs={isFav ? "unsave" : "save"} onPress={() => (S.isGuest ? goRoot("favorites") : toggleFavorite(a.id))} selected={isFav} label={isFav ? t.unfavoriteLabel : t.favoriteLabel}>
              <FillIcon name="heart" size={24} stroke={isFav ? pal.stamp : "#111111"} fill={isFav ? pal.stamp : undefined} strokeWidth={1.8} />
            </RoundBtn>) : null}
        </View>
      </View>

      {(priceCompact(a, t) || !cta.hidden) && <View className="absolute inset-x-0 bottom-0 flex-row border-t border-border bg-background px-[18px] pt-3" style={{ paddingBottom: 12 + insets.bottom }}>
        <View className="w-full flex-row items-center gap-3.5 self-center">
          <View className="min-w-0 flex-1 gap-px">
            {priceCompact(a, t) ? <><Text weight="700" size={17} numberOfLines={1}>{priceCompact(a, t)}</Text>
            <Text weight="600" size={12} numberOfLines={1} className="text-ink-soft">{t.priceLabel}</Text></> : null}
          </View>
          {cta.hidden ? null : cta.disabled
            ? <View className="min-h-[50px] items-center justify-center rounded-md bg-secondary px-6 py-3"><Text display weight="700" size={15} className="text-ink-faint">{cta.label}</Text></View>
            : <Pressable trackFrom="ActivityDetail" accessibilityRole="link" trackAs="register" onPress={() => { trackActivity("register", a.id); openUrl(cta.href!); }}
                className="min-h-[50px] flex-row items-center justify-center gap-2 rounded-md bg-primary px-6 py-3 active:opacity-85">
                {cta.icon ? <Icon name={cta.icon} color={pal["accent-ink"]} /> : null}
                <Text display weight="700" size={16} className="text-primary-foreground">{cta.label}</Text>
              </Pressable>}
        </View>
      </View>}
    </Animated.View>
  );
}

/** "I went" on trust (2026-12-11): shown on a saved activity once it has started; counts toward the real-life achievements. */
function WentPill({ id }: { id: string }) {
  const t = getT(); const pal = useColors();
  const on = hasWent(id);
  return (
    <Pressable trackFrom="ActivityDetail" accessibilityRole="button" accessibilityState={{ selected: on }} trackAs="went" onPress={() => toggleWent(id)}
      className="flex-row items-center gap-2 self-start rounded-full px-4 py-2.5 active:opacity-80"
      style={{ backgroundColor: on ? pal.forest : "transparent", borderWidth: 1.5, borderColor: pal.forest }}>
      <Icon name={on ? "check" : "pin"} size={16} color={on ? "#FFFFFF" : pal.forest} strokeWidth={2.2} />
      <Text weight="700" size={14} style={{ color: on ? "#FFFFFF" : pal.forest }}>{on ? t.wentYes : t.wentAsk}</Text>
    </Pressable>
  );
}
