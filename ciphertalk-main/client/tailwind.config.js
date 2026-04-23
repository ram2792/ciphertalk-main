/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./src/**/*.{js,jsx,ts,tsx}"],
  theme: {
    extend: {
      colors: {
        navy: { 900: '#0a0f1e', 800: '#0f172a', 700: '#1e293b', 600: '#2d3f55' },
        cipher: { 500: '#06b6d4', 400: '#22d3ee', 300: '#67e8f9' },
        green: { 500: '#22c55e', 400: '#34d399', 300: '#6ee7b7' },
        yellow: { 500: '#f59e0b', 400: '#fbbf24', 300: '#fde68a' },
        red: { 500: '#ef4444', 400: '#f87171', 300: '#fca5a5' },
        muted: { 500: '#94a3b8', 400: '#a3b0c2', 300: '#cbd5e1' },
        cyan: { 800: '#164e63', 700: '#155e75', 600: '#0e7490' }
      },
      fontFamily: {
        mono: ['"JetBrains Mono"', 'monospace'],
        sans: ['"DM Sans"', 'sans-serif']
      }
    }
  },
  plugins: []
};
