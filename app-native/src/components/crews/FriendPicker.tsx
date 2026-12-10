import { useEffect, useRef, useState } from "react";
import { Pressable, View } from "react-native";
import { searchUsers } from "@/lib/app";
import { recommendedUsers } from "@/lib/social";
import { displayNameOf } from "@/lib/format";
import { UserAvatar } from "@/components/social/UserAvatar";
import { FollowButton } from "@/components/social/FollowButton";
import { usePal } from "@/components/social/useInk";
import { Icon } from "@/components/shared/Svg";
import { Input } from "@/components/ui/input";
import { Text } from "@/components/ui/text";

/**
 * Who to add: mutual friends to tick, a search box, and two or three suggestions.
 * Only mutual friends can be ticked. Anyone else (found by search or suggested) gets a follow button instead,
 * and can be added once they follow back, so nobody is added to a crew or a chat without being a friend.
 */
export function FriendPicker({ friends, sel, toggle, exclude = [] }: {
  friends: any[] | null; sel: Set<string>; toggle: (id: string) => void; exclude?: string[];
}) {
  const pal = usePal();
  const [q, setQ] = useState("");
  const [found, setFound] = useState<any[]>([]);
  const [recs, setRecs] = useState<any[]>([]);
  const seq = useRef(0);
  const timer = useRef<any>(null);
  const loadRecs = () => recommendedUsers().then(r => setRecs((r as any[]).filter(u => !exclude.includes(u.id)).slice(0, 3))).catch(() => {});
  useEffect(() => { loadRecs(); return () => clearTimeout(timer.current); }, []);

  const term = q.trim().toLowerCase();
  const search = (text: string) => {
    const mine = ++seq.current;
    searchUsers(text).then(r => { if (mine === seq.current) setFound(r.filter((u: any) => !exclude.includes(u.id))); }).catch(() => {});
  };
  const onType = (v: string) => {
    setQ(v); clearTimeout(timer.current);
    if (!v.trim()) { setFound([]); return; }
    timer.current = setTimeout(() => search(v.trim()), 250);
  };

  const friendIds = new Set((friends || []).map(u => u.id));
  const shown = (friends || []).filter(u => !term || displayNameOf(u).toLowerCase().includes(term) || (u.username || "").toLowerCase().includes(term));
  const others = (term ? found : recs).filter(u => !friendIds.has(u.id));

  const row = (u: any) => {
    const on = sel.has(u.id);
    return (
      <Pressable key={u.id} accessibilityRole="checkbox" accessibilityState={{ checked: on }} onPress={() => toggle(u.id)}
        className={"flex-row items-center gap-3 rounded-xl border px-3 py-2 " + (on ? "border-primary bg-accent" : "border-border bg-card")}>
        <UserAvatar u={u} size={36} />
        <View className="flex-1"><Text weight="700">{displayNameOf(u)}</Text><Text size={12.5} className="text-ink-soft">@{u.username}</Text></View>
        <View className={"size-6 items-center justify-center rounded-full border " + (on ? "border-primary bg-primary" : "border-input")}>
          {on ? <Icon name="check" size={14} color={pal["accent-ink"]} strokeWidth={2.6} /> : null}
        </View>
      </Pressable>
    );
  };
  const otherRow = (u: any) => (
    <View key={u.id} className="flex-row items-center gap-3 rounded-xl border border-border bg-card px-3 py-2">
      <UserAvatar u={u} size={36} />
      <View className="flex-1"><Text weight="700">{displayNameOf(u)}</Text><Text size={12.5} className="text-ink-soft">@{u.username}</Text></View>
      <FollowButton userId={u.id} isPrivate={!!u.is_private} relationship={u.relationship ?? null} fromSuggestions={!term}
        onChange={() => { loadRecs(); if (term) search(q.trim()); }} />
    </View>
  );

  return (
    <View className="gap-3">
      <View className="h-11 flex-row items-center gap-2 rounded-full border border-input bg-card px-4">
        <Icon name="search" color={pal["ink-faint"]} />
        <Input value={q} onChangeText={onType} placeholder="חיפוש לפי שם" autoCapitalize="none" className="h-full min-h-0 flex-1 border-0 bg-transparent px-0" />
      </View>

      {friends === null ? <Text className="text-ink-soft">טוענים חברים…</Text>
        : shown.length ? <View className="gap-1.5">
            {shown.map(row)}
          </View>
        : <Text size={13.5} className="text-ink-soft">{term ? "אין חבר בשם הזה." : "אין לך חברים עדיין. כדי להוסיף מישהו צריך לעקוב אחריו, והוא צריך לעקוב בחזרה."}</Text>}

      {others.length ? (
        <View className="gap-1.5">
          <Text display weight="700" size={15}>{term ? "אנשים נוספים" : "הצעות"}</Text>
          <Text size={13} className="text-ink-soft">אפשר להוסיף אותם אחרי שהם עוקבים בחזרה.</Text>
          {others.map(otherRow)}
        </View>
      ) : null}
    </View>
  );
}
