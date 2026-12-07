import { View } from "react-native";
import { S, useT } from "@/lib/app";
import { LOCALE_TAG } from "@/lib/format";
import { Text } from "@/components/ui/text";

/** Pressed into the corner of a plate: a one-off carries its day, a weekly club its weekday (none if unknown). */
export function DateStamp({ a }: { a: any }) {
  const t = useT();
  let big: string, small: string, rec = false;
  if (a.schedule_type === "recurring") {
    const day = a.recurrence_days?.length ? t.daysShort[a.recurrence_days[0]] : null;
    if (!day) return null;
    big = day; small = t.stampWeekly; rec = true;
  } else {
    const d = new Date(a.start_date + "T00:00:00");
    if (Number.isNaN(d.getTime())) return null;
    big = String(d.getDate());
    small = new Intl.DateTimeFormat(LOCALE_TAG[S.lang] || "he-IL", { month: "short" }).format(d);
  }
  return (
    <View style={{ position: "absolute", start: 13, top: 13, zIndex: 3, minWidth: 46, alignItems: "center", borderRadius: 12, backgroundColor: "rgba(255,251,234,0.94)", paddingHorizontal: 9, paddingTop: 7, paddingBottom: 8 }}>
      <Text display weight="800" size={rec ? 14 : 19} style={{ color: "#111" }}>{big}</Text>
      <Text display weight="700" size={10} style={{ color: "#111", marginTop: 3 }}>{small}</Text>
    </View>
  );
}
