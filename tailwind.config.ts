import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      // the site's own craft, with its claws (app/globals.css)
      cursor: { grab: "var(--cursor-grab)", grabbing: "var(--cursor-grabbing)" },
      fontFamily: {
        display: ["var(--font-display)", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "SFMono-Regular", "Menlo", "monospace"],
      },
      animation: {
        second: "moveInCircle 10s reverse infinite",
        third: "moveInCircle 20s linear infinite",
        fourth: "moveHorizontal 20s ease infinite",
        fifth: "moveInCircle 10s ease infinite",
        // the scroll bar's shimmer by transform (components/ScrollProgress.tsx)
        "shimmer-slide": "shimmer-slide 1.5s linear infinite",
      },
      keyframes: {
        "shimmer-slide": {
          "0%": { transform: "translateX(-66.6667%)" },
          "100%": { transform: "translateX(0)" },
        },
        moveHorizontal: {
          "0%": {
            transform: "translateX(-50%) translateY(-10%)",
          },
          "50%": {
            transform: "translateX(50%) translateY(10%)",
          },
          "100%": {
            transform: "translateX(-50%) translateY(-10%)",
          },
        },
        moveInCircle: {
          "0%": {
            transform: "rotate(0deg)",
          },
          "50%": {
            transform: "rotate(180deg)",
          },
          "100%": {
            transform: "rotate(360deg)",
          },
        },
      },
    },
  },
  plugins: [],
};

export default config;
