// Writes assets/sounds/achievement.wav: the "sparkle" chime (four quick high bell notes and a glint),
// the same notes src/lib/sound.ts plays through Web Audio on the web. Made from scratch, no samples.
// Run: node scripts/make-ach-sound.mjs
import { writeFileSync } from "node:fs";
const RATE = 44100, LEN = 0.5;
const out = new Float32Array(Math.ceil(RATE * LEN));
function bell(f, t0, dur, vol) {
  for (const [m, g] of [[1, 1], [2.01, 0.28], [3.02, 0.1]]) {
    const peak = vol * g, a = 0.008;
    for (let i = Math.floor(t0 * RATE); i < Math.min(out.length, (t0 + dur) * RATE); i++) {
      const t = i / RATE - t0;
      const env = t < a ? peak * (t / a) : peak * Math.pow(0.0001 / peak, (t - a) / (dur - a));
      out[i] += Math.sin(2 * Math.PI * f * m * t) * env;
    }
  }
}
[1318.5, 1568, 1975.5, 2637].forEach((f, i) => bell(f, 0.02 + i * 0.05, 0.3, 0.16));
bell(3136, 0.24, 0.25, 0.06);
const data = Buffer.alloc(out.length * 2);
out.forEach((v, i) => data.writeInt16LE(Math.max(-1, Math.min(1, v)) * 32767 | 0, i * 2));
const h = Buffer.alloc(44);
h.write("RIFF", 0); h.writeUInt32LE(36 + data.length, 4); h.write("WAVE", 8); h.write("fmt ", 12);
h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(RATE, 24);
h.writeUInt32LE(RATE * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write("data", 36); h.writeUInt32LE(data.length, 40);
writeFileSync(new URL("../assets/sounds/achievement.wav", import.meta.url), Buffer.concat([h, data]));
console.log("wrote", 44 + data.length, "bytes");
