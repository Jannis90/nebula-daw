import type { Config } from 'tailwindcss';

export default {
  content: [
    './index.html',
    './**/*.{js,ts,jsx,tsx}',
    './components/**/*.{js,ts,jsx,tsx}',
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'sans-serif'],
        mono: ['JetBrains Mono', 'monospace'],
      },
      colors: {
        // Logic Pro inspired color palette
        daw: {
          bg: '#1a1a1a',           // Deep charcoal
          panel: '#242424',        // Slightly lighter panel
          surface: '#2d2d2d',      // Control surfaces
          'surface-light': '#383838', // Hover states
          accent: '#0a84ff',       // Logic blue
          'accent-hover': '#409cff',
          'accent-dim': '#064a8f',
          text: '#f5f5f5',         // Off-white
          'text-secondary': '#b8b8b8',
          muted: '#8e8e93',        // Mid gray
          border: '#3a3a3a',       // Subtle borders
          'border-light': '#4a4a4a',
          success: '#30d158',      // Green
          warning: '#ffd60a',      // Yellow
          danger: '#ff453a',       // Red
          purple: '#bf5af2',       // Purple accent
          cyan: '#64d2ff',         // Cyan accent
          orange: '#ff9f0a',       // Orange accent
        }
      }
    }
  },
  plugins: [],
} satisfies Config;
