// Small style helpers shared by the Home / Archive / Favorites port.
import type { CSSProperties } from "react";

/** font-size that follows the user's text-size setting (--text-scale) */
export const fs = (px: number): CSSProperties => ({ fontSize: `calc(${px}px * var(--text-scale))` });
export const display = "font-display";
