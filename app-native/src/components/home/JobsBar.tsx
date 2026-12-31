import { View } from "react-native";
import { S, useT } from "@/lib/app";
import { openUrl } from "@/lib/detail";
import { LINKS } from "@/lib/tasks";
import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";

export const onJobsPage = () => S.screen === "archive" && S.params?.mode === "group:jobs";

/** Stays at the top of the jobs page, and only there: the section is in development, rights at work, and who to ask. */
export function JobsBar() {
  const t = useT();
  return (
    <View className="gap-2.5 border-b border-border bg-accent px-3.5 py-3">
      <Text weight="600" size={13}>{t.jbDev}</Text>
      <View className="flex-row gap-2">
        <Button trackFrom="JobsBar" size="sm" className="flex-1" label={t.jbRights} trackAs="rights_work" onPress={() => openUrl(LINKS.work)} />
        <Button trackFrom="JobsBar" size="sm" variant="outline" className="flex-1" label={t.jbLawyer} trackAs="rights_work_advice" onPress={() => openUrl(LINKS.workAdvice)} />
      </View>
    </View>
  );
}
