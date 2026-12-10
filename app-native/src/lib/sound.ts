// The achievement chime (2026-12-11, "sparkle"): four quick high bell notes and a glint, under half a second.
// On the web it is synthesised with Web Audio; on a phone it plays assets/sounds/achievement.wav,
// rendered from the same notes by scripts/make-ach-sound.mjs. Nothing recorded, nothing licensed.
import { Platform } from "react-native";

let ctx: any = null;
function webSparkle() {
  const AC = typeof window !== "undefined" ? ((window as any).AudioContext || (window as any).webkitAudioContext) : null;
  if (!AC) return;
  ctx = ctx || new AC();
  if (ctx.state === "suspended") ctx.resume?.();
  const bell = (f: number, t: number, dur: number, vol: number) => {
    ([[1, 1], [2.01, 0.28], [3.02, 0.1]] as const).forEach(([m, g]) => {
      const o = ctx.createOscillator(), v = ctx.createGain();
      o.type = "sine"; o.frequency.value = f * m;
      v.gain.setValueAtTime(0, t);
      v.gain.linearRampToValueAtTime(vol * g, t + 0.008);
      v.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(v).connect(ctx.destination); o.start(t); o.stop(t + dur + 0.02);
    });
  };
  const t = ctx.currentTime + 0.02;
  [1318.5, 1568, 1975.5, 2637].forEach((f, i) => bell(f, t + i * 0.05, 0.3, 0.16));
  bell(3136, t + 0.22, 0.25, 0.06);
}

let player: any = null;
export function playAchievementSound() {
  try {
    if (Platform.OS === "web") return webSparkle();
    if (!player) {
      const { createAudioPlayer } = require("expo-audio");
      player = createAudioPlayer(require("../../assets/sounds/achievement.wav"));
    }
    player.seekTo(0);
    player.play();
  } catch (err) { console.warn("chime unavailable:", err); }
}
