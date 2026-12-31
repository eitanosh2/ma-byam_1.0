import { useState } from "react";
import { pendingInvite } from "@/lib/crews";
import { View, useWindowDimensions } from "react-native";
import { Pressable } from "@/components/ui/pressable";
import { S, useT, goRoot } from "@/lib/app";
import { ageLabel, ageOptions, ageValue } from "@/lib/strings";
import { isleArtSvg, QUIZ_ISLES } from "@/art/art";
import { sceneSvg } from "@/art/scenes";
import { Svg } from "@/components/shared/Svg";
import { Text } from "@/components/ui/text";
import { Button } from "@/components/ui/button";
import { TextField, SelectField, Chips, CustomChips, AddTopic } from "@/components/fields/Fields";
import { saveQuizProgress, type QuizState } from "@/lib/profile";
import { cn } from "@/lib/utils";
import { useCol } from "@/lib/home";
import { Confetti } from "@/components/ui/motion";

const TOTAL_QUIZ_STEPS = 2; // details (with school), topics; the intro and outro are not counted.
// There is no name step (2026-12-20, owner's call): the app does not ask for first or last names, only the username.

function Mark() {
  return (
    <Text display weight="800" size={64} className="text-primary" style={{ letterSpacing: -3, lineHeight: 62 }}>
      מה בי<Text display weight="800" size={64} className="text-gold" style={{ letterSpacing: -3, lineHeight: 62 }}>״</Text>ם
    </Text>
  );
}

// Every step has the same three parts: the question at the top, an island of trees in the room left over,
// and the buttons at the bottom with the skip link under them. On a tall step the island simply takes no room.
export default function QuizScreen() {
  const t = useT(); const pal = useCol();
  const { height } = useWindowDimensions();
  // Reopened from a reminder, the questionnaire starts from the answers already given, so saving a step cannot wipe them.
  const [q, setQ] = useState<QuizState>(() => {
    const p: any = S.myPrefs || {};
    const g = t.gradeOptions.find((o: any) => o[0] === p.grade);
    return {
      userId: S.quizUserId || S.currentUserId || "", step: 0, school: p.school || "", ageRange: p.age_range || null,
      grade: p.grade || null, gradeLabel: g ? g[1] : (p.grade || ""), area: p.area || null,
      interestTopics: p.interest_topics || [], interestOther: p.interest_other || ""
    };
  });
  const [busy, setBusy] = useState(false);
  const set = (patch: Partial<QuizState>) => setQ(prev => ({ ...prev, ...patch }));
  const s = q.step;
  const hero = s === 0 || s === 5;

  const persist = async () => { setBusy(true); try { await saveQuizProgress(q); } finally { setBusy(false); } };
  const goStep = async (n: number) => { await persist(); set({ step: n }); };
  const enter = () => goRoot(pendingInvite() ? "social" : "home"); // whoever came by a crew link goes on to it
  const skip = async () => { await persist(); enter(); };

  const Skip = () => (
    <Pressable trackFrom="Quiz" accessibilityRole="button" trackAs="skip" onPress={skip} className="items-center py-2">
      <Text size={14} weight="600" className="text-ink-soft underline">{t.skipLink}</Text>
    </Pressable>
  );
  const Nav = ({ next, onNext }: { next: string; onNext: () => void }) => (
    <>
      <View className="flex-row gap-3">
        <Button trackFrom="Quiz" variant="outline" className="min-h-[54px] flex-1" label={t.backBtn} trackAs="back" onPress={() => set({ step: s === 2 ? 0 : s - 1 })} />
        <Button trackFrom="Quiz" variant="plate" className="flex-[2]" disabled={busy} label={next} trackAs="next" onPress={onNext} />
      </View>
      <Skip />
    </>
  );
  const Progress = ({ n }: { n: number }) => (
    <View className="flex-row gap-1.5">
      {Array.from({ length: TOTAL_QUIZ_STEPS }, (_, i) => <View key={i} className={cn("h-1.5 flex-1 rounded-full", i + 1 <= n ? "bg-primary" : "bg-border")} />)}
    </View>
  );

  let main: React.ReactNode = null, foot: React.ReactNode = null;
  if (s === 0) {
    main = (
      <View className="gap-3.5 pt-6">
        <Mark />
        <Text display weight="800" size={29}>{t.quizIntroTitle}</Text>
        <Text className="text-ink-soft">{t.quizIntroBody}</Text>
        <Text size={13} className="text-ink-faint">{t.quizIntroSkipNote}</Text>
      </View>
    );
    foot = <><Button trackFrom="Quiz" variant="plate" label={t.startBtn} trackAs="start" onPress={() => set({ step: 2 })} /><Skip /></>;
  } else if (s === 2) {
    main = (
      <View className="gap-4">
        <Progress n={1} />
        <Text display weight="800" size={26}>{t.demoTitle}</Text>
        <Text className="text-ink-soft">{t.demoSubtitle}</Text>
        <View className="gap-3.5">
          <SelectField trackAs="age" noTrack className="flex-none" label={t.ageQLabel} options={ageOptions(t).map(o => o[1])} value={ageLabel(q.ageRange, t)} onChange={v => set({ ageRange: ageValue(v, t) })} />
          <TextField className="flex-none" label={t.schoolQLabel} value={q.school} maxLength={60} onChange={v => set({ school: v })} />
          <SelectField trackAs="grade" noTrack className="flex-none" label={t.gradeQLabel} options={t.gradeOptions.map((g: any) => g[1])} value={q.gradeLabel}
            onChange={v => { const m = t.gradeOptions.find((g: any) => g[1] === v); set({ gradeLabel: v, grade: m ? m[0] : null }); }} />
          <SelectField trackAs="area" noTrack className="flex-none" label={t.areaQLabel} options={t.areaOptions} value={q.area} onChange={v => set({ area: v || null })} />
        </View>
      </View>
    );
    foot = <Nav next={t.nextBtn} onNext={() => goStep(3)} />;
  } else if (s === 3) {
    const toggle = (v: string) => set({ interestTopics: q.interestTopics.includes(v) ? q.interestTopics.filter(x => x !== v) : [...q.interestTopics, v] });
    main = (
      <View className="gap-4">
        <Progress n={2} />
        <Text display weight="800" size={26}>{t.topicsTitle}</Text>
        <Text className="text-ink-soft">{t.topicsSubtitle}</Text>
        <View className="gap-3.5">
          <Chips trackAs="interest" topics options={t.topicOptions} selected={q.interestTopics} onToggle={toggle} />
          <CustomChips trackAs="custom_interest" presetOptions={t.topicOptions} selected={q.interestTopics} onRemove={toggle} />
          <AddTopic trackAs="custom_interest" topics={q.interestTopics} onAdd={v => set({ interestTopics: [...q.interestTopics, v] })} />
        </View>
      </View>
    );
    foot = <Nav next={t.finishBtn} onNext={() => goStep(5)} />;
  } else if (s === 5) {
    main = (
      <View className="gap-3.5 pt-6">
        <Confetti colors={[pal.accent, pal.gold, pal.forest, pal["cat-stage"], pal["cat-jobs"]]} height={700} />
        <Mark />
        <Text display weight="800" size={34}>{t.outroTitle}</Text>
        <Text className="text-ink-soft">{t.outroSubtitle}</Text>
      </View>
    );
    foot = <Button trackFrom="Quiz" variant="plate" label={t.enterAppBtn} trackAs="enter_app" onPress={enter} />;
  }

  return (
    <View className="gap-4 px-1" style={{ minHeight: Math.max(480, height - 90) }}>
      <View>{main}</View>
      {/* the island takes whatever room is left; it is hidden on tall steps */}
      <View style={{ flex: 1, minHeight: hero || s === 3 ? 0 : 110 }} className="justify-end">
        {(hero || s !== 3) ? <Svg xml={s === 5 ? sceneSvg("quizDone") : isleArtSvg(QUIZ_ISLES[s])} height={hero ? 190 : 120} preserve="xMidYMax meet" /> : null}
      </View>
      <View className="gap-2">{foot}</View>
    </View>
  );
}
