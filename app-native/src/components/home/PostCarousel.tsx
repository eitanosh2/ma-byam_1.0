import { ScrollView, useWindowDimensions } from "react-native";
import { useT } from "@/lib/app";
import { PostCard } from "@/components/activity/PostCard";
import { Text } from "@/components/ui/text";

/**
 * A row of cards that scrolls sideways, a little over two on screen so the next one shows there is more.
 * The row runs from the reading side: the root view carries the language direction, so in Hebrew the first card is on the right.
 */
export function PostCarousel({ list }: { list: any[] }) {
  const t = useT();
  const { width } = useWindowDimensions();
  if (!list.length) return <Text size={13.5} className="px-0.5 py-5 text-ink-faint">{t.emptyStateMsg}</Text>;
  // two and a third cards visible: the page padding (14) and two gaps (12) come off the width first
  const cardW = Math.round((Math.min(430, width) - 14 - 24) / (7 / 3));
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} decelerationRate="fast" snapToInterval={cardW + 12}
      style={{ marginHorizontal: -14, flexGrow: 0 }} contentContainerStyle={{ gap: 12, paddingHorizontal: 14 }}>
      {list.map(a => <PostCard key={a.id} a={a} width={cardW} />)}
    </ScrollView>
  );
}
