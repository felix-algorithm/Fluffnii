import type { Config } from "tailwindcss";
import plugin from "tailwindcss/plugin";

const config: Config = {
  darkMode: ["selector", '[data-theme="dark"]'],
  content: [
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/lib/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        cream: "#f7f3e9",
        butter: "#ffeda6",
        taupe: "#f0eadc",
        espresso: "#c6003c",
        ink: "#1f130b",
        night: "#110e08",
        "night-surface": "#1a1710",
        "night-elevated": "#242018",
        "night-hover": "#302b21",
        coral: "#fa7381",
        "coral-soft": "#ffd3d4",
        "sticker-sky": "#c9e2f6",
        canvas: "rgb(var(--color-canvas) / <alpha-value>)",
        surface: "rgb(var(--color-surface) / <alpha-value>)",
        "surface-alt": "rgb(var(--color-surface-alt) / <alpha-value>)",
        "surface-hover": "rgb(var(--color-surface-hover) / <alpha-value>)",
        fg: "rgb(var(--color-fg) / <alpha-value>)",
        accent: "rgb(var(--color-accent) / <alpha-value>)",
        hairline: "rgb(var(--color-hairline) / <alpha-value>)",
      },
      fontFamily: {
        display: ["var(--font-display)", "'Coiny'", "sans-serif"],
        sans: ["var(--font-dm-sans)", "'Quicksand'", "sans-serif"],
        mono: ["var(--font-space-mono)", "'Space Mono'", "monospace"],
      },
      screens: {
        desktop: "1200px",
        wide: "1400px",
      },
      maxWidth: {
        site: "1440px",
      },
      borderRadius: {
        "card-sm": "18px",
        card: "20px",
        "card-lg": "28px",
        sheet: "32px",
      },
      letterSpacing: {
        eyebrow: "0.06em",
      },
      transitionTimingFunction: {
        studio: "cubic-bezier(0.22, 1, 0.36, 1)",
      },
      boxShadow: {
        card: "0 10px 30px -15px rgba(31, 19, 11, 0.14)",
        "card-hover": "0 20px 40px -15px rgba(31, 19, 11, 0.22)",
        float: "0 18px 42px -12px rgba(31, 19, 11, 0.28)",
        modal: "0 28px 70px -16px rgba(9, 8, 6, 0.55)",
        "curtain-dark": "0 -28px 90px -24px rgba(255, 237, 166, 0.22)",
      },
    },
  },
  plugins: [
    plugin(({ addVariant }) => {
      addVariant("butter", ".theme-butter-card &");
      addVariant("vi", 'html[data-lang="vi"] &');
    }),
  ],
};
export default config;
