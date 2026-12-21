import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        uch: {
          green: "#004D29",
          "green-dark": "#003319",
          "green-mid": "#176B46",
          "green-light": "#D5E8DA",
          sage: "#BFD5C0",
          cream: "#F3EEDC",
          gold: "#C49A2C",
          "gold-light": "#E4C76A",
          "gold-dark": "#8B6914",
        },
      },
      fontFamily: {
        display: ["Georgia", "Times New Roman", "serif"],
      },
    },
  },
  plugins: [],
};

export default config;
