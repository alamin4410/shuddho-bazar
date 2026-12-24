import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        paper: "#EDF7F3",
        surface: "#F3FAF7",
        sage: {
          DEFAULT: "#C1E1D6",
          ink: "#0D3326",
        },
        forest: {
          DEFAULT: "#0D3326",
          light: "#19523E",
          dark: "#082219",
        },
        ochre: {
          DEFAULT: "#B45309",
          light: "#D97706",
        },
        stone: {
          border: "#CBE2DA",
          subtle: "#DCECE7",
        },
        ink: {
          DEFAULT: "#0D3326",
          muted: "#3D5E52",
        },
      },
      fontFamily: {
        display: ['"Bornomala"', '"Hind Siliguri"', '"Anek Bangla"', "sans-serif"],
        sans: ['"Bornomala"', '"Hind Siliguri"', '"Anek Bangla"', "sans-serif"],
      },
      borderRadius: {
        lg: "0.75rem",
        md: "0.5rem",
        sm: "0.375rem",
      },
    },
  },
  plugins: [],
};

export default config;
