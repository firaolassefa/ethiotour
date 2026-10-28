import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/lib/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        // Ethiopian-inspired palette
        primary: {
          50: "#fef7ec",
          100: "#fdecd0",
          200: "#fbd49e",
          300: "#f8b85c",
          400: "#f59930",
          500: "#f37c10",
          600: "#e75f0b",
          700: "#c0440b",
          800: "#993610",
          900: "#7c2e11",
          950: "#431505",
        },
        secondary: {
          50: "#f0f9f4",
          100: "#dbf0e4",
          200: "#b9e1cb",
          300: "#8acaad",
          400: "#57af8c",
          500: "#349272",
          600: "#23765d",
          700: "#1d5f4c",
          800: "#194c3e",
          900: "#153f34",
          950: "#0b241e",
        },
      },
      fontFamily: {
        sans: ["var(--font-inter)", "system-ui", "sans-serif"],
      },
    },
  },
  plugins: [],
};

export default config;
