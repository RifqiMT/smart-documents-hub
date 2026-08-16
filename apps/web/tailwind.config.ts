import type { Config } from "tailwindcss";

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
      },
      fontFamily: {
        serif: ["Fraunces", "Georgia", "serif"],
        sans: ["Public Sans", "ui-sans-serif", "system-ui", "sans-serif"],
      },
      boxShadow: {
        none: "none",
      },
    },
  },
  plugins: [],
};

export default config;
