import { useState } from "react";
import { S, useT, goRoot } from "@/lib/app";
import { AGE_VALUES } from "@/lib/strings";
import { isleArtSvg, QUIZ_ISLES } from "@/art/art";
import { Icon, Svg } from "@/components/shared/Svg";
import { TextField, SelectField, Chips, CustomChips, AddTopic } from "@/components/fields/Fields";
import { saveQuizProgress, type QuizState } from "@/lib/profile";
import { cn } from "@/lib/utils";
import "@/components/profile/profile.css";

const TOTAL_QUIZ_STEPS = 3; // name, demographics (with school), topics (intro + outro aren't counted)

// Every screen has the same three parts: the question at the top, an island of
// trees in whatever room is left, and the buttons at the bottom with the skip link under them.
export default function QuizScreen() {
  const t = useT();
  const [q, setQ] = useState<QuizState>(() => ({
    userId: S.quizUserId || S.currentUserId || "", step: 0, firstName: "", lastName: "", school: "", ageRange: null,
    grade: null, gradeLabel: "", area: null, interestTopics: [], interestOther: ""
  }));
  const [busy, setBusy] = useState(false);
  const set = (patch: Partial<QuizState>) => setQ(prev => ({ ...prev, ...patch }));
  const s = q.step;

  const persist = async () => { setBusy(true); try { await saveQuizProgress(q); } finally { setBusy(false); } };
  const goStep = async (n: number, save = true) => { if (save) await persist(); set({ step: n }); };
  const enter = () => goRoot("home");
  const skip = async () => { await persist(); enter(); };

  const Skip = () => <button type="button" className="quiz-skip" onClick={skip}>{t.skipLink}</button>;
  const Nav = ({ next, onNext }: { next: string; onNext: () => void }) => (
    <>
      <div className="quiz-nav">
        <button type="button" className="outline-btn" onClick={() => set({ step: s - 1 })}>{t.backBtn}</button>
        <button type="button" className="plate-btn" disabled={busy} onClick={onNext}>{next}</button>
      </div>
      <Skip />
    </>
  );
  const Progress = ({ n }: { n: number }) => (
    <div className="quiz-progress">{Array.from({ length: TOTAL_QUIZ_STEPS }, (_, i) => <span key={i} className={i + 1 <= n ? "done" : ""} />)}</div>
  );
  const Mark = () => <h1 className="welcome-mark">מה בי<i>״</i>ם</h1>;

  let main: React.ReactNode = null, foot: React.ReactNode = null;
  if (s === 0) {
    main = (
      <div className="qz-hero">
        <Mark />
        <h2 className="display display-lg qz-hello">{t.quizIntroTitle}</h2>
        <p className="qz-lede">{t.quizIntroBody}</p>
        <p className="qz-note">{t.quizIntroSkipNote}</p>
      </div>
    );
    foot = <><button type="button" className="plate-btn" onClick={() => set({ step: 1 })}>{t.startBtn}</button><Skip /></>;
  } else if (s === 1) {
    main = (
      <>
        <Progress n={1} />
        <h1 className="quiz-title">{t.nameTitle}</h1>
        <div className="quiz-body">
          <TextField id="qFirstName" label={t.firstNameLabel} value={q.firstName} onChange={v => set({ firstName: v })} />
          <TextField id="qLastName" label={t.lastNameLabel} value={q.lastName} onChange={v => set({ lastName: v })} />
        </div>
      </>
    );
    foot = <Nav next={t.nextBtn} onNext={() => goStep(2)} />;
  } else if (s === 2) {
    main = (
      <>
        <Progress n={2} />
        <h1 className="quiz-title">{t.demoTitle}</h1>
        <p className="quiz-subtitle">{t.demoSubtitle}</p>
        <div className="quiz-body">
          <SelectField label={t.ageQLabel} options={AGE_VALUES} value={q.ageRange} onChange={v => set({ ageRange: v || null })} />
          <TextField id="qSchool" label={t.schoolQLabel} value={q.school} onChange={v => set({ school: v })} />
          <SelectField label={t.gradeQLabel} options={t.gradeOptions.map((g: any) => g[1])} value={q.gradeLabel}
            onChange={v => { const m = t.gradeOptions.find((g: any) => g[1] === v); set({ gradeLabel: v, grade: m ? m[0] : null }); }} />
          <SelectField label={t.areaQLabel} options={t.areaOptions} value={q.area} onChange={v => set({ area: v || null })} />
        </div>
      </>
    );
    foot = <Nav next={t.nextBtn} onNext={() => goStep(3)} />;
  } else if (s === 3) {
    const toggle = (v: string) => set({ interestTopics: q.interestTopics.includes(v) ? q.interestTopics.filter(x => x !== v) : [...q.interestTopics, v] });
    main = (
      <>
        <Progress n={3} />
        <h1 className="quiz-title">{t.topicsTitle}</h1>
        <p className="quiz-subtitle">{t.topicsSubtitle}</p>
        <div className="quiz-body">
          <Chips options={t.topicOptions} selected={q.interestTopics} onToggle={toggle} />
          <CustomChips presetOptions={t.topicOptions} selected={q.interestTopics} onRemove={toggle} />
          <AddTopic topics={q.interestTopics} inputId="qAddTopic" onAdd={v => set({ interestTopics: [...q.interestTopics, v] })} />
        </div>
      </>
    );
    foot = <Nav next={t.finishBtn} onNext={() => goStep(5)} />;
  } else if (s === 5) {
    main = (
      <div className="qz-hero">
        <Mark />
        <h2 className="display display-lg qz-hello">{t.outroTitle}</h2>
        <p className="qz-lede">{t.outroSubtitle}</p>
      </div>
    );
    foot = <button type="button" className="plate-btn" onClick={enter}>{t.enterAppBtn}</button>;
  }

  return (
    <div className={cn("quiz-screen quiz-flow", (s === 0 || s === 5) && "is-hero")} dir={undefined}>
      <div className="qz-main">{main}</div>
      <Svg className="qz-scene" html={isleArtSvg(QUIZ_ISLES[s])} />
      <div className="qz-foot">{foot}</div>
    </div>
  );
}
