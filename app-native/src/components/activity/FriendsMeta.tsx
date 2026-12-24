import { View } from "react-native";
import { S, useApp, followedFavoritesFor, L } from "@/lib/app";
import { displayNameOf, bidiIsolate } from "@/lib/format";
import { Text } from "@/components/ui/text";
import { MiniAvatar } from "./MiniAvatar";
import { cn } from "@/lib/utils";

/** The strings carry b-tag markup around names (web used innerHTML); here it becomes nested bold Text. */
export function BoldMarkup({ html, size = 12.5, className }: { html: string; size?: number; className?: string }) {
  const parts = html.split(/(<b>.*?<\/b>)/g).filter(Boolean);
  return (
    <Text size={size} weight="600" numberOfLines={1} className={cn("min-w-0 flex-1 text-ink-soft", className)}>
      {parts.map((p, i) => /^<b>/.test(p)
        ? <Text key={i} size={size} weight="700" className="text-ink">{p.replace(/<\/?b>/g, "")}</Text>
        : <Text key={i} size={size} weight="600" className="text-ink-soft">{p}</Text>)}
    </Text>
  );
}

/** Friends who are going, or else friends who saved this: names (bidi-isolated) + overlapping mini avatars. Independent of whether the viewer saved it too. */
export function FriendsMeta({ id, className }: { id: string; className?: string }) {
  useApp();
  const going = S.friendMarks.get(id)?.going || [];
  const users = going.length ? going : followedFavoritesFor(id);
  if (!users.length) return null;
  const shown = users.slice(0, 3);
  const names = shown.map(u => bidiIsolate(displayNameOf(u) || "?"));
  return (
    <View className={cn("min-w-0 flex-row items-center gap-1.5", className)}>
      <View className="flex-row">
        {shown.map((u, i) => <View key={u.id} style={i > 0 ? { marginStart: -8 } : undefined}><MiniAvatar u={u} size={19} ring /></View>)}
      </View>
      <BoldMarkup html={(going.length ? L().goingLine : L().savedByLine)(names, users.length)} />
    </View>
  );
}
