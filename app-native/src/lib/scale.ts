import { S } from "./app";
/** Text-size setting (small/medium/large = 0.9/1/1.2), the native counterpart of the web --text-scale variable. Read inside render after useApp(). */
export const textScale = () => ({ small: 0.9, medium: 1, large: 1.2 } as const)[S.textSize] ?? 1;
/** Scaled font size in px: fs(15) */
export const fs = (px: number) => Math.round(px * textScale() * 10) / 10;
