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
  // On a phone two and a third cards show (page padding 14 and two gaps of 12 come off first); on a wider window
  // the cards stop growing at 260 and more of them fit across, so the row fills the window instead of stretching.
  const cardW = Math.min(260, Math.round((width - 14 - 24) / (7 / 3)));
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} decelerationRate="fast" snapToInterval={cardW + 12}
      // the vertical padding (taken back by the margin) leaves room for the cards' shadow, which the scroll view would clip
      style={{ marginHorizontal: -14, marginVertical: -10, flexGrow: 0 }} contentContainerStyle={{ gap: 12, paddingHorizontal: 14, paddingVertical: 10 }}>
      {list.map(a => <PostCard key={a.id} a={a} width={cardW} />)}
    </ScrollView>
  );
}
