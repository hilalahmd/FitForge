/** @type {import('tailwindcss').Config} */
export default {
  darkMode: ['class', '[data-theme="dark"]'],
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
        glass: {
          border: 'var(--glass-border)',
          line: 'var(--glass-line)',
        },
      },
      fontFamily: {
        sans: ['"Inter Tight"', 'Inter', 'system-ui', 'sans-serif'],
        editorial: ['"Inter Tight"', 'sans-serif'],
        syne: ['Syne', 'sans-serif'],
      },
      fontSize: {
        'display-xl': ['clamp(38px, 5.5vw, 76px)', { lineHeight: '0.92', letterSpacing: '-0.04em' }],
        'display-l': ['clamp(28px, 4vw, 52px)', { lineHeight: '0.96', letterSpacing: '-0.035em' }],
        'display-m': ['clamp(22px, 2.8vw, 36px)', { lineHeight: '1.05', letterSpacing: '-0.03em' }],
        'display-s': ['clamp(18px, 2vw, 24px)', { lineHeight: '1.15', letterSpacing: '-0.02em' }],
        'eyebrow': ['11px', { letterSpacing: '0.16em', lineHeight: '1' }],
      },
      borderRadius: {
        label: 'var(--radius-label)',
        sm: 'var(--radius-sm)',
        control: 'var(--radius-control)',
        input: 'var(--radius-input)',
        tile: 'var(--radius-tile)',
        panel: 'var(--radius-panel)',
      },
      boxShadow: {
        subtle: 'var(--shadow-subtle)',
        card: 'var(--shadow-card)',
        hover: 'var(--shadow-hover)',
        elevated: 'var(--shadow-elevated)',
        hero: 'var(--shadow-hero)',
      },
      backdropBlur: {
        xs: '4px',
        l1: 'var(--glass-l1-blur)',
        l2: 'var(--glass-l2-blur)',
        l3: 'var(--glass-l3-blur)',
        dark: '28px',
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
        smooth: 'cubic-bezier(0.25, 0.1, 0.25, 1)',
      },
      transitionDuration: {
        micro: 'var(--duration-micro)',
        fast: 'var(--duration-fast)',
        normal: 'var(--duration-normal)',
        reveal: 'var(--duration-reveal)',
      },
    },
  },
  plugins: [],
}
