import { useEffect, useState } from "react";
import { View } from "react-native";
import { SvgXml } from "react-native-svg";
import { S, useT } from "@/lib/app";
import { bidiIsolate } from "@/lib/format";
import { loadLeader, type Leader as Data } from "@/lib/tasks";
import { trophy } from "@/components/achievements/AchUI";
import { useCol } from "@/lib/home";
import { tint } from "@/lib/colors";
import { Text } from "@/components/ui/text";

/** Who is first in points, and my own place. Nothing at all while the database can't say. */
export function Leader() {
  const t = useT(); const pal = useCol();
  const [d, setD] = useState<Data | null>(null);
  useEffect(() => { let on = true; loadLeader().then(x => { if (on) setD(x); }).catch(() => {}); return () => { on = false; }; }, [S.earnedAchievements.size]);
  if (!d) return null;
  const f = d.first;
  return (
    <View className="gap-2 rounded-2xl border px-4 py-4" style={{ borderColor: pal.gold }}>
      <View className="flex-row items-center gap-3">
        <View className="size-11 items-center justify-center rounded-full" style={{ backgroundColor: tint(pal.gold, 0.15) }}><SvgXml xml={trophy(pal.gold)} width={24} height={24} /></View>
        <View className="min-w-0 flex-1">
          <Text size={13} className="text-ink-soft">{t.ldTitle}</Text>
          <Text display weight="800" size={18} numberOfLines={1}>{!f ? t.ldNone : f.me ? t.ldYou : bidiIsolate(f.name || "?")}</Text>
        </View>
        {f ? <Text display weight="800" size={17} style={{ color: pal.gold }}>{t.pointsShort(f.points)}</Text> : null}
      </View>
      {d.mine && !f?.me ? <Text size={13.5} weight="600">{t.ldMine(d.mine.place, d.mine.points)}</Text> : null}
      <Text size={13} className="text-ink-soft">{t.ldPrize}</Text>
    </View>
  );
}
