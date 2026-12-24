import { useEffect, useRef, useState } from "react";
import { ScrollView, View, type NativeScrollEvent, type NativeSyntheticEvent, type ScrollViewInstance } from "react-native";
import { Pressable } from "@/components/ui/pressable";
import { isRtl, useT } from "@/lib/app";
import { isoDay, dayText, monthTitle } from "@/lib/crews";
import { usePal } from "@/components/social/useInk";
import { Icon } from "@/components/shared/Svg";
import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";

const pad = (n: number) => String(n).padStart(2, "0");
const isoOf = (y: number, m: number, d: number) => `${y}-${pad(m + 1)}-${pad(d)}`;

/** The tappable field the pickers open from: looks like an input, shows the current value. */
export function PickerField({ icon, value, open, onPress, label, trackAs }: { icon: string; value: string; open: boolean; onPress: () => void; label: string; trackAs: string }) {
  const pal = usePal();
  return (
    <Pressable trackFrom="MeetPickers" accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ expanded: open }} trackAs={trackAs} noTrack onPress={onPress}
      className={"min-h-[52px] flex-row items-center gap-2.5 rounded-md border bg-card px-4 " + (open ? "border-primary" : "border-input")}>
      <Icon name={icon} size={18} color={open ? pal.accent : pal.ink} />
      <Text weight="700" className="flex-1">{value}</Text>
      <Icon name="chevronDown" size={16} color={pal["ink-faint"]} />
    </Pressable>
  );
}

/** A month at a time, Sunday first; days before today are greyed out, no upper limit. Picking a day commits it. */
export function CalendarCard({ value, onPick }: { value: string; onPick: (iso: string) => void }) {
  const t = useT(); const pal = usePal();
  const today = isoDay(0);
  const start = new Date((value >= today ? value : today) + "T12:00");
  const [ym, setYm] = useState({ y: start.getFullYear(), m: start.getMonth() });
  const now = new Date();
  const atFirst = ym.y === now.getFullYear() && ym.m === now.getMonth();
  const shift = (k: number) => setYm(({ y, m }) => { const d = new Date(y, m + k, 1); return { y: d.getFullYear(), m: d.getMonth() }; });
  const lead = new Date(ym.y, ym.m, 1).getDay();
  const days = new Date(ym.y, ym.m + 1, 0).getDate();
  const cells: (number | null)[] = [...Array(lead).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)];
  while (cells.length % 7) cells.push(null);
  const weeks = Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7));
  const title = monthTitle(new Date(ym.y, ym.m, 1));
  return (
    <View className="gap-2 rounded-2xl border border-border bg-card p-3">
      <View className="flex-row items-center">
        <Pressable trackFrom="MeetPickers" accessibilityRole="button" accessibilityLabel={t.crPrevMonth} disabled={atFirst} trackAs="cal_prev" noTrack onPress={() => shift(-1)} hitSlop={8} className="size-9 items-center justify-center rounded-full" style={{ opacity: atFirst ? 0.3 : 1 }}>
          <Icon name={isRtl() ? "chevron" : "chevronBack"} size={18} color={pal.ink} />
        </Pressable>
        <Text display weight="800" size={15} className="flex-1 text-center">{title}</Text>
        <Pressable trackFrom="MeetPickers" accessibilityRole="button" accessibilityLabel={t.crNextMonth} trackAs="cal_next" noTrack onPress={() => shift(1)} hitSlop={8} className="size-9 items-center justify-center rounded-full">
          <Icon name={isRtl() ? "chevronBack" : "chevron"} size={18} color={pal.ink} />
        </Pressable>
      </View>
      <View className="flex-row">
        {t.daysShort.map((d: string) => <Text key={d} size={12} weight="700" className="flex-1 text-center text-ink-faint">{d}</Text>)}
      </View>
      {weeks.map((w, wi) => (
        <View key={wi} className="flex-row">
          {w.map((d, i) => {
            if (d == null) return <View key={i} className="h-10 flex-1" />;
            const iso = isoOf(ym.y, ym.m, d);
            const past = iso < today, on = iso === value, isToday = iso === today;
            return (
              <View key={i} className="h-10 flex-1 items-center justify-center">
                <Pressable trackFrom="MeetPickers" accessibilityRole="button" accessibilityLabel={dayText(iso)} accessibilityState={{ selected: on, disabled: past }} disabled={past} trackAs="cal_day" noTrack onPress={() => onPick(iso)}
                  className={"size-9 items-center justify-center rounded-full " + (on ? "bg-primary" : isToday ? "border border-primary" : "")}>
                  <Text weight={on || isToday ? "700" : "400"} className={on ? "text-primary-foreground" : past ? "text-ink-faint" : "text-foreground"} style={past ? { opacity: 0.45 } : undefined}>{d}</Text>
                </Pressable>
              </View>
            );
          })}
        </View>
      ))}
    </View>
  );
}

const ROW = 40, SHOWN = 5;

/** One scroll wheel: snaps to the nearest row when the scroll settles (by timer, so it works on web too). */
function Wheel({ values, value, onChange, label }: { values: string[]; value: string; onChange: (v: string) => void; label: string }) {
  const ref = useRef<ScrollViewInstance>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [cur, setCur] = useState(Math.max(0, values.indexOf(value)));
  const clamp = (i: number) => Math.min(values.length - 1, Math.max(0, i));
  useEffect(() => {
    const t = setTimeout(() => ref.current?.scrollTo({ y: cur * ROW, animated: false }), 0);
    return () => { clearTimeout(t); if (timer.current) clearTimeout(timer.current); };
  }, []);
  const settle = (y: number) => {
    const i = clamp(Math.round(y / ROW));
    if (Math.abs(y - i * ROW) > 0.5) ref.current?.scrollTo({ y: i * ROW, animated: true });
    setCur(i); onChange(values[i]);
  };
  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const y = e.nativeEvent.contentOffset.y;
    setCur(clamp(Math.round(y / ROW)));
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => settle(y), 140);
  };
  return (
    <View accessibilityLabel={label} style={{ width: 72, height: ROW * SHOWN }}>
      <ScrollView ref={ref} showsVerticalScrollIndicator={false} onScroll={onScroll} scrollEventThrottle={16} snapToInterval={ROW} decelerationRate="fast"
        contentContainerStyle={{ paddingVertical: ROW * Math.floor(SHOWN / 2) }}>
        {values.map((v, i) => {
          const dist = Math.abs(i - cur);
          return (
            <Pressable trackFrom="MeetPickers" key={v} accessibilityRole="button" accessibilityLabel={`${label} ${v}`} trackAs="wheel_item" noTrack
              onPress={() => { ref.current?.scrollTo({ y: i * ROW, animated: true }); setCur(i); onChange(v); }}
              style={{ height: ROW, alignItems: "center", justifyContent: "center", opacity: dist === 0 ? 1 : dist === 1 ? 0.55 : 0.25 }}>
              <Text display weight={dist === 0 ? "800" : "600"} size={dist === 0 ? 24 : 19} style={{ fontVariant: ["tabular-nums"] }}>{v}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

const HOURS = Array.from({ length: 24 }, (_, i) => pad(i));
const MINUTES = Array.from({ length: 60 }, (_, i) => pad(i));

/** Hours and minutes wheels in 24-hour time, like an alarm clock; "אישור" commits. Always laid out HH:MM, even in RTL. */
export function TimeWheelCard({ value, onPick }: { value: string; onPick: (hhmm: string) => void }) {
  const t = useT(); const pal = usePal();
  const [h0, m0] = (value || "19:00").split(":");
  const [h, setH] = useState(HOURS.includes(h0) ? h0 : "19");
  const [m, setM] = useState(MINUTES.includes(m0) ? m0 : "00");
  return (
    <View className="items-center gap-3 rounded-2xl border border-border bg-card p-3">
      <View style={{ height: ROW * SHOWN, direction: "ltr" }} className="flex-row items-center justify-center">
        <View pointerEvents="none" className="absolute inset-x-0 rounded-xl" style={{ top: ROW * Math.floor(SHOWN / 2), height: ROW, backgroundColor: pal["chip-bg"] }} />
        <Wheel values={HOURS} value={h} onChange={setH} label={t.crHours} />
        <Text display weight="800" size={24}>:</Text>
        <Wheel values={MINUTES} value={m} onChange={setM} label={t.crMinutes} />
      </View>
      <Button trackFrom="MeetPickers" size="sm" label={`${t.crOk} · ${h}:${m}`} trackAs="time_ok" onPress={() => onPick(`${h}:${m}`)}>
        <Icon name="check" size={15} color={pal["accent-ink"]} />
      </Button>
    </View>
  );
}
