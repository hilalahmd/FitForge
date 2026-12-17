/** @type {import('tailwindcss').Config} */
export default {
  darkMode: ['class', '[data-theme="dark"]'],
  content: [
    "./index.html",
    "./src/**/*.{js,jsx}",
  ],
  theme: {
    extend: {
      // Colours that pages use with `/opacity` modifiers are declared as
      // rgb(var(--x-rgb) / <alpha-value>) so Tailwind can generate them.
      colors: {
        ink: {
          950: 'rgb(var(--ink-950-rgb) / <alpha-value>)',
          700: 'rgb(var(--ink-700-rgb) / <alpha-value>)',
          500: 'rgb(var(--ink-500-rgb) / <alpha-value>)',
          400: 'rgb(var(--ink-400-rgb) / <alpha-value>)',
          300: 'rgb(var(--ink-300-rgb) / <alpha-value>)',
          100: 'rgb(var(--ink-100-rgb) / <alpha-value>)',
        },
        headline: 'rgb(var(--headline-rgb) / <alpha-value>)',
        label: 'var(--label-bg)',
        // Hairline divider / border token (border-line, bg-line, divide-line)
        line: 'var(--glass-line)',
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
          success: 'rgb(var(--status-success-rgb) / <alpha-value>)',
          'success-bg': 'var(--status-success-bg)',
          warning: 'rgb(var(--status-warning-rgb) / <alpha-value>)',
          'warning-bg': 'var(--status-warning-bg)',
          danger: 'rgb(var(--status-danger-rgb) / <alpha-value>)',
          'danger-bg': 'var(--status-danger-bg)',
        },
        // Short aliases used by pages (text-danger, border-success/20, ...)
        success: 'rgb(var(--status-success-rgb) / <alpha-value>)',
        warning: 'rgb(var(--status-warning-rgb) / <alpha-value>)',
        danger: 'rgb(var(--status-danger-rgb) / <alpha-value>)',
        glass: {
          border: 'var(--glass-border)',
          line: 'var(--glass-line)',
        },
      },
      // Gradient surfaces: bg-canvas / bg-canvas-gradient (studio canvas), bg-dense
      backgroundImage: {
        canvas: 'var(--bg-canvas)',
        'canvas-gradient': 'var(--bg-canvas)',
        dense: 'var(--bg-dense)',
      },
      fontFamily: {
        sans: ['"Inter Tight"', 'Inter', 'system-ui', 'sans-serif'],
        editorial: ['"Inter Tight"', 'sans-serif'],
        syne: ['Syne', 'sans-serif'],
        // Display numerals / wordmark voice (DESIGN_SYSTEM.md section 2)
        display: ['Syne', '"Inter Tight"', 'sans-serif'],
      },
      fontSize: {
        'display-xl': ['clamp(38px, 5.5vw, 76px)', { lineHeight: '0.92', letterSpacing: '-0.04em' }],
        'display-l': ['clamp(28px, 4vw, 52px)', { lineHeight: '0.96', letterSpacing: '-0.035em' }],
        'display-m': ['clamp(22px, 2.8vw, 36px)', { lineHeight: '1.05', letterSpacing: '-0.03em' }],
        'display-s': ['clamp(18px, 2vw, 24px)', { lineHeight: '1.15', letterSpacing: '-0.02em' }],
        'eyebrow': ['12px', { letterSpacing: '0.16em', lineHeight: '1' }],
      },
      borderRadius: {
        xs: '2px',
        label: 'var(--radius-label)',
        sm: 'var(--radius-sm)',
        control: 'var(--radius-control)',
        input: 'var(--radius-input)',
        tile: 'var(--radius-tile)',
        panel: 'var(--radius-panel)',
      },
      boxShadow: {
        '2xs': '0 1px 0 rgba(11, 11, 12, 0.05)',
        xs: '0 1px 2px 0 rgba(11, 11, 12, 0.06)',
        subtle: 'var(--shadow-subtle)',
        card: 'var(--shadow-card)',
        hover: 'var(--shadow-hover)',
        elevated: 'var(--shadow-elevated)',
        hero: 'var(--shadow-hero)',
      },
      blur: {
        xs: '4px',
      },
      borderWidth: {
        3: '3px',
      },
      contrast: {
        105: '1.05',
        110: '1.1',
        115: '1.15',
      },
      spacing: {
        '0.2': '0.05rem',
        '4.5': '1.125rem',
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
