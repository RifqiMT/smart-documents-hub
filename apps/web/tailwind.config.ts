import type { Config } from "tailwindcss";
import defaultTheme from "tailwindcss/defaultTheme";

/** Documentary theme tokens. Canonical palette: docs/DESIGN_GUIDELINES.md. */
const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        paper: "#EFE7D9",
        ink: "#1A1714",
        stamp: "#9B2C2C",
        forest: "#1F4D3A",
        rule: "#D6CBB8",
        slateink: "#2C3338",
        rail: "#221E1A",
        muted: "#5C564E",
        sepia: "#7C5A2B",
      },
      /* Opacity steps used in @apply (globals.css) and JSX. @apply only resolves utilities
         registered on the theme — ad-hoc values like ink/12 break production builds. */
      opacity: {
        ...defaultTheme.opacity,
        6: "0.06",
        12: "0.12",
        15: "0.15",
        35: "0.35",
        45: "0.45",
        55: "0.55",
        65: "0.65",
        85: "0.85",
      },
      fontFamily: {
        sans: ["var(--font-ui)", "Manrope", "ui-sans-serif", "system-ui", "sans-serif"],
        serif: ["var(--font-ui)", "Manrope", "ui-sans-serif", "system-ui", "sans-serif"],
        display: ["var(--font-ui)", "Manrope", "ui-sans-serif", "system-ui", "sans-serif"],
      },
      borderRadius: {
        sm: "0.45rem",
        DEFAULT: "0.65rem",
        lg: "0.65rem",
        xl: "1rem",
        "2xl": "1.25rem",
      },
      maxWidth: {
        desk: "1440px",
      },
      boxShadow: {
        none: "none",
        lift: "0 1px 0 rgba(26, 23, 20, 0.04), 0 14px 36px rgba(26, 23, 20, 0.08)",
        soft: "0 1px 0 rgba(26, 23, 20, 0.03), 0 8px 20px rgba(26, 23, 20, 0.06)",
      },
      transitionTimingFunction: {
        out: "cubic-bezier(0.22, 1, 0.36, 1)",
      },
      keyframes: {
        rise: {
          from: { opacity: "0", transform: "translateY(12px)" },
          to: { opacity: "1", transform: "translateY(0)" },
        },
      },
      animation: {
        rise: "rise 560ms cubic-bezier(0.22, 1, 0.36, 1) both",
      },
    },
  },
  plugins: [],
};

export default config;
