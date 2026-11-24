/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        "navy-900": "#0B1F3A",
        "navy-700": "#17325C",
        "navy-100": "#E6EBF3",
        ink: "#14202E",
        "ink-muted": "#566274",
        "ink-faint": "#7A8596",
        bg: "#F3F4F6",
        surface: "#FFFFFF",
        border: "#D5DAE1",
        "border-strong": "#AEB7C4",
        "action-orange": "#C2410C",
        success: "#1B6E3C",
        warning: "#A15C07",
        critical: "#B42318",
        info: "#1D4F91",
      },
      fontFamily: {
        sans: ["'IBM Plex Sans'", "'Noto Sans Bengali'", "sans-serif"],
        mono: ["'IBM Plex Mono'", "monospace"],
      },
      borderRadius: {
        DEFAULT: "4px",
        panel: "6px",
        none: "0px",
      },
      transitionDuration: {
        DEFAULT: "120ms",
      },
      lineHeight: {
        bangla: "1.7",
      },
    },
  },
  plugins: [],
};
