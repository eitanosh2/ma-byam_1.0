import { View } from "react-native";
import { Pressable } from "@/components/ui/pressable";
import { back, isRtl, useT } from "@/lib/app";
import { openUrl } from "@/lib/detail";
import { LINKS } from "@/lib/tasks";
import { useCol } from "@/lib/home";
import { Icon } from "@/components/shared/Svg";
import { Text } from "@/components/ui/text";
import { ScreenTitle } from "@/components/ui/headings";

/** The back link both text pages open with. */
export function BackLink({ label }: { label: string }) {
  const pal = useCol();
  return (
    <Pressable trackFrom="Rights" accessibilityRole="button" trackAs="back" onPress={() => back("home")} className="flex-row items-center gap-1.5 self-start py-1.5">
      <Icon name={isRtl() ? "chevronBack" : "chevron"} size={16} color={pal["ink-soft"]} strokeWidth={2.1} />
      <Text weight="700" size={14} className="text-ink-soft">{label}</Text>
    </Pressable>
  );
}

/** Rights: links to pages that already explain them. The app writes no legal text of its own. */
export default function Rights() {
  const t = useT(); const pal = useCol();
  // The page about violence is opened without a record, like the help sheet.
  const rows: { icon: string; title: string; sub: string; url: string; as: string | null }[] = [
    { icon: "clipboard", title: t.rtGeneral, sub: t.rtGeneralSub, url: LINKS.rights, as: "rights_general" },
    { icon: "coin", title: t.rtWork, sub: t.rtWorkSub, url: LINKS.work, as: "rights_work" },
    { icon: "bell", title: t.rtLawyer, sub: t.rtLawyerSub, url: LINKS.workAdvice, as: "rights_work_advice" },
    { icon: "lock", title: t.rtFam, sub: t.rtFamSub, url: LINKS.familyGuide, as: null },
  ];
  return (
    <View className="gap-5">
      <BackLink label={t.backBtn} />
      <ScreenTitle sub={t.rtSub}>{t.rtTitle}</ScreenTitle>
      <View className="gap-2.5">
        {rows.map(r => (
          <Pressable key={r.title} trackFrom="Rights" noTrack={!r.as} trackAs={r.as || undefined} accessibilityRole="link" onPress={() => openUrl(r.url)}
            className="flex-row items-center gap-3 rounded-2xl border border-border bg-card p-4 active:opacity-80">
            <View className="size-11 items-center justify-center rounded-full bg-accent"><Icon name={r.icon} size={21} color={pal.accent} /></View>
            <View className="min-w-0 flex-1 gap-0.5">
              <Text weight="700" size={15.5}>{r.title}</Text>
              <Text size={13} className="text-ink-soft">{r.sub}</Text>
            </View>
            <Icon name={isRtl() ? "chevronBack" : "chevron"} size={17} color={pal["ink-faint"]} />
          </Pressable>))}
      </View>
    </View>
  );
}
