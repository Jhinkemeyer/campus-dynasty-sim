/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        bg: {
          main: '#09090b',      // Deep OLED-style background
          card: '#141418',      // Elevated card surface
          hover: '#1f1f26',     // Interactive row hover
        },
        accent: {
          purple: '#8b5cf6',    // Primary button/slider purple
          purpleLight: '#a78bfa',
          orange: '#f97316',    // Mid-tier rating badge (60s-70s)
          green: '#22c55e',     // Elite rating / high POT badge (80+)
          red: '#ef4444',       // Low rating badge (<60)
        }
      }
    },
  },
  plugins: [],
}