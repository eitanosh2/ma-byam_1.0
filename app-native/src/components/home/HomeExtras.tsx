import { View } from "react-native";
import { Pressable } from "@/components/ui/pressable";
import { S, goRoot, isRtl, useT } from "@/lib/app";
import { answerSignup, inviteFriends, signupQuestion } from "@/lib/tasks";
import { bidiIsolate } from "@/lib/format";
import { useCol } from "@/lib/home";
import { Icon } from "@/components/shared/Svg";
import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";

/** Inviting friends to the app, straight from Home. A guest is sent to the Social tab, which asks for an account. */
export function InviteCard() {
  const t = useT(); const pal = useCol();
  return (
    <Pressable trackFrom="HomeExtras" accessibilityRole="button" trackAs="invite" onPress={() => (S.isGuest || !S.userProfile?.username ? goRoot("social") : inviteFriends())}
      className="flex-row items-center gap-3 rounded-2xl bg-accent px-4 py-3.5 active:opacity-80">
      <View className="size-10 items-center justify-center rounded-full bg-primary"><Icon name="userPlus" size={19} color={pal["accent-ink"]} strokeWidth={2.1} /></View>
      <View className="min-w-0 flex-1">
        <Text display weight="700" size={16}>{t.inviteBtn}</Text>
        <Text size={13} className="text-ink-soft">{t.inviteHint}</Text>
      </View>
      <Icon name={isRtl() ? "chevronBack" : "chevron"} size={18} color={pal.accent} strokeWidth={2.2} />
    </Pressable>
  );
}

/** "Did you sign up?", two days after an activity this person was interested in. One at a time. */
export function SignupAsk() {
  const t = useT();
  const q = signupQuestion();
  if (!q || S.isGuest) return null;
  return (
    <View className="gap-3 rounded-2xl border border-primary bg-card p-4">
      <Text display weight="700" size={16}>{t.suAsk(bidiIsolate(q.title))}</Text>
      <View className="flex-row gap-2">
        <Button trackFrom="HomeExtras" className="flex-1" label={t.suYes} trackAs="signed_up_yes" onPress={() => answerSignup(q.activity_id, true)} />
        <Button trackFrom="HomeExtras" variant="outline" className="flex-1" label={t.suNo} trackAs="signed_up_no" onPress={() => answerSignup(q.activity_id, false)} />
      </View>
    </View>
  );
}
