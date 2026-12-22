import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        ink: {
          black: "#111111",
          soft: "#4A4A46",
          muted: "#8E8C84",
          hairline: "#E5E2DA",
        },
        paper: {
          white: "#FFFFFF",
          canvas: "#F8F7F3",
          chip: "#EFECE4",
        },
        doodle: {
          yellow: "#FFF08A",
        },
      },
      fontFamily: {
        display: ["var(--font-fredoka)", "sans-serif"],
        body: ["var(--font-nunito)", "sans-serif"],
        doodle: ["var(--font-gaegu)", "cursive"],
      },
      boxShadow: {
        "ink-sm": "2px 2px 0px #111111",
        "ink-md": "3px 3px 0px #111111",
        "ink-lg": "5px 5px 0px #111111",
      },
    },
  },
  plugins: [],
};

export default config;
