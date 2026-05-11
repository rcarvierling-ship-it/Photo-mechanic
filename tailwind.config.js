/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        pm: {
          bg:       '#1a1a1a',
          surface:  '#252525',
          panel:    '#2c2c2c',
          border:   '#3a3a3a',
          hover:    '#333333',
          selected: '#1d4ed8',
          accent:   '#3b82f6',
          text:     '#e2e2e2',
          muted:    '#888888',
          subtle:   '#555555',
        },
        label: {
          red:    '#ef4444',
          yellow: '#eab308',
          green:  '#22c55e',
          blue:   '#3b82f6',
          purple: '#a855f7',
          cyan:   '#06b6d4',
          orange: '#f97316',
          pink:   '#ec4899',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'Fira Code', 'monospace'],
      },
      fontSize: {
        '2xs': ['10px', '14px'],
        xs:    ['11px', '15px'],
        sm:    ['12px', '16px'],
      },
    },
  },
  plugins: [],
};

