import { useEffect, useRef } from "react";
import { BackHandler, Platform, Pressable, ScrollView, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  S, useApp, L as getT, isRtl, closeDetail, go, toggleFavorite, activityStatusInfo, followedFavoritesFor, activityById
} from "@/lib/app";
import { kindLabel, factRowsFor, ctaForKind, priceCompact, displayNameOf, bidiIsolate } from "@/lib/format";
import { useColors, catInk, openUrl, splitSavedBy } from "@/lib/detail";
import { Icon } from "@/components/shared/Svg";
import { UserRowAvatars } from "@/components/detail/friends";
import { DetailMap } from "@/components/detail/DetailMap";
import { ActivityImage, FillIcon, RoundBtn, TopWash, dirStyle } from "@/components/detail/parts";
import { ReviewsBlock } from "@/components/reviews/ReviewsBlock";
import { closeMapSheet } from "@/components/MapSheet";
import { Text } from "@/components/ui/text";
import { cn } from "@/lib/utils";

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
      <Pressable accessibilityRole="button" onPress={() => open(users[0].id)} className="flex-row items-center gap-3 rounded-2xl bg-secondary px-[15px] py-3.5 active:opacity-80">
        <UserRowAvatars users={users} onOpen={() => open(users[0].id)} />
        {sentence}
        <Icon name={isRtl() ? "chevron" : "chevronBack"} size={16} color={pal["ink-faint"]} />
      </Pressable>
    );
  }
  return (
    <View className="flex-row items-center gap-3 rounded-2xl bg-secondary px-[15px] py-3.5">
      <UserRowAvatars users={shown} onOpen={open} />
      {sentence}
    </View>
  );
}

/** Real full screen (not a modal): full-bleed plate, a sheet lifted over it, a docked CTA that cannot scroll out of reach. */
export default function ActivityDetail() {
  useApp();
  const id = S.detailId;
  const a = activityById(id);
  const scroll = useRef<any>(null);
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const pal = useColors();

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
  useEffect(() => { if (id && !a) closeDetail(); }, [id, a]);
  // A new activity opens at the top of its sheet.
  useEffect(() => { if (id) scroll.current?.scrollTo({ y: 0, animated: false }); }, [id]);

  if (!a) return null;
  const t = getT();
  const status = activityStatusInfo(a);
  const cta = ctaForKind(a, t);
  const canSave = !S.isGuest && !!S.currentUserId && !!a.id;
  const isFav = !!a.id && S.favoriteIds.has(a.id);
  const rows = factRowsFor(a, S.lang);
  const ink = catInk(pal, a.category);
  const plateH = Math.min(420, Math.max(260, height * 0.46));
  const statusTone: Record<string, string> = { open: "bg-forest/15", full: "bg-destructive/15", cancelled: "bg-destructive/15", postponed: "bg-gold/20" };
  const statusText: Record<string, string> = { open: "text-forest", full: "text-destructive", cancelled: "text-destructive", postponed: "text-gold" };

  return (
    <View accessibilityViewIsModal style={{ position: "absolute", top: 0, bottom: 0, start: 0, end: 0, zIndex: 20 }} className="bg-background">
      <ScrollView ref={scroll} contentContainerStyle={{ paddingBottom: 130 + insets.bottom }} showsVerticalScrollIndicator={false}>
        <View style={{ height: plateH, overflow: "hidden" }}>
          <ActivityImage a={a} />
          <TopWash />
        </View>
        <View className="-mt-[30px] w-full max-w-[430px] gap-5 self-center rounded-t-[30px] bg-background px-[18px] pt-[26px]">
          <View>
            <View className="flex-row flex-wrap items-center gap-2">
              <View className="flex-row items-center gap-1.5 rounded-full py-[5px] pe-3 ps-2.5" style={{ backgroundColor: ink + "26" }}>
                <View style={{ width: 7, height: 7, borderRadius: 2, backgroundColor: ink }} />
                <Text display weight="700" size={11.5} style={{ color: ink }}>{kindLabel(a, t)}</Text>
              </View>
              <View className={cn("rounded-full bg-secondary px-[11px] py-[5px]", statusTone[status.status])}>
                <Text weight="700" size={11.5} className={cn("text-ink-soft", statusText[status.status])}>{status.label}</Text>
              </View>
              <View className="rounded-full border border-border px-[13px] py-[7px]"><Text weight="600" size={12.5} className="text-ink-soft">{t.categories[a.category] || a.category}</Text></View>
            </View>
            <Text display weight="800" size={38} className="mt-3.5" style={dirStyle()}>{a.title}</Text>
            {a.organization_name ? <Text size={13.5} className="mt-1.5 text-ink-soft">{t.hostedBy} <Text weight="700" size={13.5}>{a.organization_name}</Text></Text> : null}
          </View>
          {a.description && a.description !== a.title ? <Text size={15} style={[{ lineHeight: 25 }, dirStyle()]}>{a.description}</Text> : null}
          {a.short_description ? <Text className="text-ink-soft" style={dirStyle()}>{a.short_description}</Text> : null}
          <View className="border-y border-border">
            {rows.map(([ic, main, sub], i) => (
              <View key={i} className={cn("flex-row items-start gap-[13px] px-0.5 py-3.5", i > 0 && "border-t border-border")}>
                <View className="mt-0.5"><Icon name={ic} color={ink} /></View>
                <View className="min-w-0 flex-1 gap-[3px]">
                  <Text weight="700" size={14.5} style={dirStyle()}>{main}</Text>
                  {sub ? <Text size={13} className="text-ink-soft" style={dirStyle()}>{sub}</Text> : null}
                </View>
              </View>))}
          </View>
          <DetailMap a={a} />
          {a.id ? <DetailFriends activityId={a.id} /> : null}
          {a.id ? <ReviewsBlock activityId={a.id} /> : null}
          {(a.topics || []).length > 0 && (
            <View className="flex-row flex-wrap gap-2">
              {a.topics.map((x: string) => <View key={x} className="rounded-full border border-border px-[13px] py-[7px]"><Text weight="600" size={12.5} className="text-ink-soft">{x}</Text></View>)}
            </View>)}
        </View>
      </ScrollView>

      <View pointerEvents="box-none" style={{ position: "absolute", top: 12 + insets.top, start: 14, end: 14, flexDirection: "row", justifyContent: "space-between" }}>
        <RoundBtn onPress={closeDetail} label={t.backLabel}><Icon name={isRtl() ? "chevronBack" : "chevron"} size={24} color="#111111" strokeWidth={1.8} /></RoundBtn>
        {canSave ? (
          <RoundBtn onPress={() => toggleFavorite(a.id)} selected={isFav} label={isFav ? t.unfavoriteLabel : t.favoriteLabel}>
            <FillIcon name="heart" size={24} stroke={isFav ? pal.stamp : "#111111"} fill={isFav ? pal.stamp : undefined} strokeWidth={1.8} />
          </RoundBtn>) : null}
      </View>

      <View className="absolute inset-x-0 bottom-0 flex-row border-t border-border bg-background px-[18px] pt-3" style={{ paddingBottom: 12 + insets.bottom }}>
        <View className="w-full max-w-[430px] flex-row items-center gap-3.5 self-center">
          <View className="gap-px">
            <Text weight="600" size={11} className="text-ink-faint">{t.priceLabel}</Text>
            <Text display weight="800" size={19}>{priceCompact(a, t)}</Text>
          </View>
          {cta.disabled
            ? <View className="min-h-[54px] min-w-0 flex-1 items-center justify-center rounded-full bg-secondary px-5 py-3.5"><Text display weight="700" size={16} className="text-ink-faint">{cta.label}</Text></View>
            : <Pressable accessibilityRole="link" onPress={() => openUrl(cta.href!)}
                className="min-h-[54px] min-w-0 flex-1 flex-row items-center justify-center gap-[9px] rounded-full bg-primary px-5 py-3.5 active:opacity-85">
                {cta.icon ? <Icon name={cta.icon} color={pal["accent-ink"]} /> : null}
                <Text display weight="700" size={16} className="text-primary-foreground">{cta.label}</Text>
              </Pressable>}
        </View>
      </View>
    </View>
  );
}
