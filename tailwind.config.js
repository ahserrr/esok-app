/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        accent: { 50: "#eefbf4", 100: "#d6f5e3", 500: "#16a34a", 600: "#15803d", 700: "#166534", 900: "#0f3d22" },
        paper: "#f4efe6",
        ink: "#1b1b1f",
      },
      fontFamily: {
        sans: ["Atkinson Hyperlegible", "system-ui", "sans-serif"],
        display: ["Bricolage Grotesque Variable", "Bricolage Grotesque", "system-ui", "sans-serif"],
        mono: ["JetBrains Mono", "ui-monospace", "monospace"],
      },
    },
  },
  plugins: [],
}
