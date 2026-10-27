/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: [
    "./index.html",
    "./src/**/*.{js,jsx}",
  ],
  theme: {
    extend: {
      colors: {
        ink: {
          950: 'var(--ink-950)',
          700: 'var(--ink-700)',
          500: 'var(--ink-500)',
          300: 'var(--ink-300)',
          100: 'var(--ink-100)',
        },
        headline: 'var(--headline)',
        label: 'var(--label-bg)',
        canvas: {
          top: 'var(--bg-top)',
          mid: 'var(--bg-mid)',
          bottom: 'var(--bg-bottom)',
        },
        dense: {
          top: 'var(--bg-dense-top)',
          bottom: 'var(--bg-dense-bottom)',
        },
        status: {
          success: 'var(--status-success)',
          'success-bg': 'var(--status-success-bg)',
          warning: 'var(--status-warning)',
          'warning-bg': 'var(--status-warning-bg)',
          danger: 'var(--status-danger)',
          'danger-bg': 'var(--status-danger-bg)',
        },
      },
      fontFamily: {
        sans: ['"Inter Tight"', 'Inter', 'system-ui', 'sans-serif'],
        editorial: ['"Inter Tight"', 'sans-serif'],
        syne: ['Syne', 'sans-serif'],
        unbounded: ['"Unbounded"', 'sans-serif'],
        syncopate: ['"Syncopate"', 'sans-serif'],
      },
      borderRadius: {
        label: 'var(--radius-label)',
        control: 'var(--radius-control)',
        input: 'var(--radius-input)',
        tile: 'var(--radius-tile)',
        panel: 'var(--radius-panel)',
      },
      zIndex: {
        bg: '0',
        headline: '10',
        cutout: '20',
        panels: '30',
        nav: '100',
        fab: '110',
        dropdown: '120',
        modal: '200',
        toast: '300',
      },
      transitionTimingFunction: {
        editorial: 'cubic-bezier(0.22, 1, 0.36, 1)',
      },
    },
  },
  plugins: [],
}
