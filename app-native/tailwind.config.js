/** shadcn-style theme on the app tokens (global.css): white ground, blue primary, neutral greys. */
const v = (n) => `var(--${n})`;
module.exports = {
  content: ["./app/**/*.{ts,tsx}", "./src/**/*.{ts,tsx}"],
  presets: [require("nativewind/preset")],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        background: v("bg"), foreground: v("ink"),
        // The page ground at 60%: for controls that sit on a picture (the profile banner's cog).
        glass: v("bg-glass"),
        card: v("surface"), "card-foreground": v("ink"),
        popover: v("surface-raised"), "popover-foreground": v("ink"),
        primary: v("accent"), "primary-foreground": v("accent-ink"),
        secondary: v("chip-bg"), "secondary-foreground": v("ink"),
        muted: v("chip-bg"), "muted-foreground": v("ink-soft"),
        accent: v("accent-wash"), "accent-foreground": v("ink"),
        destructive: v("danger"), border: v("line"), input: v("field"), ring: v("accent"),
        ink: v("ink"), "ink-soft": v("ink-soft"), "ink-faint": v("ink-faint"),
        forest: v("forest"), gold: v("gold"), stone: v("stone"), bark: v("bark"), sky: v("sky"),
      },
      borderRadius: { sm: "8px", md: "12px", lg: "16px", xl: "24px" },
      fontFamily: { display: ["Rubik_700Bold"], sans: ["Assistant_400Regular"] },
    },
  },
};
