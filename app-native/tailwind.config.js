/** shadcn-style theme, mapped onto the owner's palette tokens (see global.css). */
const v = (n) => `var(--${n})`;
module.exports = {
  content: ["./app/**/*.{ts,tsx}", "./src/**/*.{ts,tsx}"],
  presets: [require("nativewind/preset")],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        background: v("bg"), foreground: v("ink"),
        card: v("surface"), "card-foreground": v("ink"),
        popover: v("surface-raised"), "popover-foreground": v("ink"),
        primary: v("accent"), "primary-foreground": v("accent-ink"),
        secondary: v("chip-bg"), "secondary-foreground": v("ink"),
        muted: v("chip-bg"), "muted-foreground": v("ink-soft"),
        accent: v("accent-wash"), "accent-foreground": v("ink"),
        destructive: v("danger"), border: v("line"), input: v("line-strong"), ring: v("accent"),
        ink: v("ink"), "ink-soft": v("ink-soft"), "ink-faint": v("ink-faint"),
        forest: v("forest"), gold: v("gold"), stone: v("stone"), bark: v("bark"), sky: v("sky"),
      },
      borderRadius: { sm: "10px", md: "16px", lg: "22px", xl: "30px" },
      fontFamily: { display: ["Rubik_700Bold"], sans: ["Assistant_400Regular"] },
    },
  },
};
