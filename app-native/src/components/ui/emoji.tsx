import { useEffect, useRef, useState } from "react";
import { Image } from "react-native";
import { reduceMotion } from "@/components/ui/motion";
import { STRINGS } from "@/lib/strings";

// 3D Fluent Emoji (Microsoft, MIT; see assets/emoji/LICENSE-NOTICE.md). The still picture sits in every chip; a tap or hover plays the animated GIF for a second.
const PNG = {
  "sport-basketball": require("../../../assets/emoji/sport-basketball.png"),
  "sport-tennis": require("../../../assets/emoji/sport-tennis.png"),
  "science-microscope": require("../../../assets/emoji/science-microscope.png"),
  "art-palette": require("../../../assets/emoji/art-palette.png"),
  "music-guitar": require("../../../assets/emoji/music-guitar.png"),
  "theatre-masks": require("../../../assets/emoji/theatre-masks.png"),
  "nature-camping": require("../../../assets/emoji/nature-camping.png"),
  "volunteering-handshake": require("../../../assets/emoji/volunteering-handshake.png"),
  "youth-megaphone": require("../../../assets/emoji/youth-megaphone.png"),
  "learning-books": require("../../../assets/emoji/learning-books.png"),
  "gaming-controller": require("../../../assets/emoji/gaming-controller.png"),
  "welfare-heart-hands": require("../../../assets/emoji/welfare-heart-hands.png"),
  "jobs-briefcase": require("../../../assets/emoji/jobs-briefcase.png"),
} as const;
const GIF = {
  "sport-basketball": require("../../../assets/emoji/sport-basketball.gif"),
  "sport-tennis": require("../../../assets/emoji/sport-tennis.gif"),
  "science-microscope": require("../../../assets/emoji/science-microscope.gif"),
  "art-palette": require("../../../assets/emoji/art-palette.gif"),
  "music-guitar": require("../../../assets/emoji/music-guitar.gif"),
  "theatre-masks": require("../../../assets/emoji/theatre-masks.gif"),
  "nature-camping": require("../../../assets/emoji/nature-camping.gif"),
  "volunteering-handshake": require("../../../assets/emoji/volunteering-handshake.gif"),
  "youth-megaphone": require("../../../assets/emoji/youth-megaphone.gif"),
  "learning-books": require("../../../assets/emoji/learning-books.gif"),
  "gaming-controller": require("../../../assets/emoji/gaming-controller.gif"),
  "welfare-heart-hands": require("../../../assets/emoji/welfare-heart-hands.gif"),
  "jobs-briefcase": require("../../../assets/emoji/jobs-briefcase.gif"),
} as const;

export type EmojiName = keyof typeof PNG;

/** The twelve interest categories. */
export const CATEGORY_EMOJI: Record<string, EmojiName> = {
  sport: "sport-basketball", tech: "science-microscope", art: "art-palette", music: "music-guitar", stage: "theatre-masks", nature: "nature-camping",
  volunteer: "volunteering-handshake", leadership: "youth-megaphone", learning: "learning-books", gaming: "gaming-controller", wellbeing: "welfare-heart-hands", jobs: "jobs-briefcase",
};
/** The type groups on Home ("all" has none). */
export const GROUP_EMOJI: Record<string, EmojiName> = {
  clubs: "sport-tennis", jobs: "jobs-briefcase", volunteer: "volunteering-handshake", shows: "theatre-masks", events: "youth-megaphone", workshops: "learning-books", camps: "nature-camping",
};
/** Activity types (the filter's "type" chips). The library has thirteen pictures, so a few types share one. */
export const KIND_EMOJI: Record<string, EmojiName> = {
  club: "sport-tennis", course: "learning-books", workshop: "art-palette", lecture: "youth-megaphone", event: "music-guitar", show: "theatre-masks",
  camp: "nature-camping", tour: "nature-camping", competition: "sport-basketball", other: "gaming-controller", job: "jobs-briefcase", volunteer: "volunteering-handshake",
};
/** The questionnaire's topics, by position (every language lists them in the same order; cooking has no picture). */
export const TOPIC_EMOJI: (EmojiName | null)[] = ["sport-basketball", "art-palette", "science-microscope", "music-guitar", null, "science-microscope", "theatre-masks", "jobs-briefcase", "volunteering-handshake"];

/** The picture for an interest's label in any language (a topic or a category name), or null for a custom one. */
export function emojiForLabel(label: string): EmojiName | null {
  for (const lang of Object.keys(STRINGS) as (keyof typeof STRINGS)[]) {
    const s: any = STRINGS[lang];
    const i = (s.topicOptions || []).indexOf(label);
    if (i >= 0) return TOPIC_EMOJI[i] || null;
    const c = Object.keys(s.categories || {}).find(k => s.categories[k] === label);
    if (c) return CATEGORY_EMOJI[c] || null;
  }
  return null;
}

/** Plays its animation for a second each time `play` changes (a counter the chip bumps on press or hover). */
export function useEmojiPlay() {
  const [play, setPlay] = useState(0);
  return { play, bump: () => setPlay(p => p + 1) };
}

export function Emoji({ name, size = 32, play = 0 }: { name: EmojiName; size?: number; play?: number }) {
  const [on, setOn] = useState(false);
  const timer = useRef<any>(null);
  useEffect(() => {
    if (!play || reduceMotion()) return;
    setOn(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setOn(false), 1100);
    return () => clearTimeout(timer.current);
  }, [play]);
  // A new key restarts the GIF from its first frame each time.
  return <Image key={on ? "g" + play : "p"} source={on ? GIF[name] : PNG[name]} resizeMode="contain" accessibilityIgnoresInvertColors accessible={false}
    style={{ width: size, height: size }} />;
}
