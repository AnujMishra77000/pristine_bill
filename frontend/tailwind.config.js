/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        surface: {
          900: "#09111f",
          800: "#0e1b2f",
          700: "#132640"
        },
        accent: {
          gold: "#f59e0b",
          teal: "#14b8a6",
          aqua: "#22d3ee"
        }
      },
      fontFamily: {
        heading: ["'Space Grotesk'", "sans-serif"],
        body: ["'Manrope'", "sans-serif"]
      },
      boxShadow: {
        panel: "0 10px 30px rgba(2, 8, 23, 0.35)"
      }
    },
  },
  plugins: [],
};
