/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        // Semantic surfaces — resolved from CSS variables in index.css.
        bg: 'rgb(var(--bg) / <alpha-value>)',
        'bg-subtle': 'rgb(var(--bg-subtle) / <alpha-value>)',
        surface: {
          DEFAULT: 'rgb(var(--surface) / <alpha-value>)',
          muted: 'rgb(var(--surface-muted) / <alpha-value>)',
          elevated: 'rgb(var(--surface-elevated) / <alpha-value>)',
        },
        line: {
          DEFAULT: 'rgb(var(--line) / <alpha-value>)',
          strong: 'rgb(var(--line-strong) / <alpha-value>)',
        },
        fg: {
          DEFAULT: 'rgb(var(--fg) / <alpha-value>)',
          muted: 'rgb(var(--fg-muted) / <alpha-value>)',
          subtle: 'rgb(var(--fg-subtle) / <alpha-value>)',
        },
        primary: {
          DEFAULT: 'rgb(var(--primary) / <alpha-value>)',
          hover: 'rgb(var(--primary-hover) / <alpha-value>)',
          solid: 'rgb(var(--primary-solid) / <alpha-value>)',
          soft: 'rgb(var(--primary-soft) / <alpha-value>)',
        },
        accent: {
          DEFAULT: 'rgb(var(--accent) / <alpha-value>)',
          soft: 'rgb(var(--accent-soft) / <alpha-value>)',
        },
        success: {
          DEFAULT: 'rgb(var(--success) / <alpha-value>)',
          soft: 'rgb(var(--success-soft) / <alpha-value>)',
        },
        warning: {
          DEFAULT: 'rgb(var(--warning) / <alpha-value>)',
          soft: 'rgb(var(--warning-soft) / <alpha-value>)',
        },
        danger: {
          DEFAULT: 'rgb(var(--danger) / <alpha-value>)',
          soft: 'rgb(var(--danger-soft) / <alpha-value>)',
        },
        info: {
          DEFAULT: 'rgb(var(--info) / <alpha-value>)',
          soft: 'rgb(var(--info-soft) / <alpha-value>)',
        },
        disabled: 'rgb(var(--disabled) / <alpha-value>)',
        chart: {
          1: 'rgb(var(--chart-1) / <alpha-value>)',
          2: 'rgb(var(--chart-2) / <alpha-value>)',
          3: 'rgb(var(--chart-3) / <alpha-value>)',
          4: 'rgb(var(--chart-4) / <alpha-value>)',
          5: 'rgb(var(--chart-5) / <alpha-value>)',
          6: 'rgb(var(--chart-6) / <alpha-value>)',
        },

        // BidQuiver static scales — graphite (#101210 → #292F26) and electric lime (#BEF264).
        ink: {
          50: '#F7FEE7',
          100: '#ECFCCB',
          200: '#D9F99D',
          300: '#BEF264',
          400: '#A3E635',
          500: '#84CC16',
          600: '#65A30D',
          700: '#4D7C0F',
          800: '#292F26',
          900: '#171A16',
          950: '#101210',
        },
        quiver: {
          50: '#F7FEE7',
          100: '#ECFCCB',
          200: '#D9F99D',
          300: '#BEF264',
          400: '#A3E635',
          500: '#84CC16',
          600: '#65A30D',
          700: '#4D7C0F',
          800: '#3F6212',
          900: '#365314',
        },
        graphite: {
          950: '#101210',
          900: '#171A16',
          800: '#20251E',
          700: '#292F26',
          600: '#343C30',
          500: '#48533F',
        },
        electric: {
          200: '#ECFCCB',
          300: '#D9F99D',
          400: '#BEF264',
          500: '#A3E635',
          600: '#84CC16',
          700: '#65A30D',
        },
        mint: {
          200: '#ECFCCB',
          300: '#D9F99D',
          400: '#BEF264',
          500: '#A3E635',
        },

        // Compatibility aliases so existing components inherit BidQuiver tokens cleanly.
        cobalt: {
          50: '#F7FEE7',
          100: '#ECFCCB',
          200: '#D9F99D',
          300: '#BEF264',
          400: '#A3E635',
          500: '#84CC16',
          600: '#65A30D',
          700: '#4D7C0F',
          800: '#3F6212',
          900: '#365314',
        },
        aurum: {
          200: '#FDE68A',
          300: '#FCD34D',
          400: '#FBBF24',
          500: '#D97706',
          600: '#A16207',
          700: '#854D0E',
        },
        navy: {
          900: '#101210',
          800: '#171A16',
          700: '#20251E',
        },
        teal: {
          600: '#65A30D',
          500: '#A3E635',
          100: '#ECFCCB',
        },
      },
      fontFamily: {
        sans: ['Geist', 'GeistVariable', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
        display: ['Space Grotesk', 'Geist', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
        mono: ['Geist Mono', 'ui-monospace', 'SF Mono', 'Menlo', 'Consolas', 'monospace'],
      },
      fontSize: {
        hero: [
          'clamp(2.25rem, 5.6vw, 4.5rem)',
          { lineHeight: '1.04', letterSpacing: '-0.035em', fontWeight: '500' },
        ],
        display: [
          'clamp(2rem, 4.2vw, 3.25rem)',
          { lineHeight: '1.08', letterSpacing: '-0.03em', fontWeight: '500' },
        ],
        h1: ['1.75rem', { lineHeight: '1.18', letterSpacing: '-0.025em', fontWeight: '600' }],
        h2: ['1.375rem', { lineHeight: '1.25', letterSpacing: '-0.018em', fontWeight: '600' }],
        h3: ['1.0625rem', { lineHeight: '1.35', letterSpacing: '-0.012em', fontWeight: '600' }],
        body: ['0.9375rem', { lineHeight: '1.62' }],
        label: ['0.8125rem', { lineHeight: '1.4', fontWeight: '500' }],
        caption: ['0.75rem', { lineHeight: '1.45' }],
        eyebrow: ['0.75rem', { lineHeight: '1.35', letterSpacing: '0.01em', fontWeight: '500' }],
      },
      borderRadius: {
        DEFAULT: '6px',
        sm: '6px',
        md: '8px',
        lg: '10px',
        xl: '12px',
        '2xl': '16px',
        '3xl': '20px',
      },
      boxShadow: {
        xs: '0 1px 2px 0 rgb(0 0 0 / 0.22)',
        md: '0 4px 14px -2px rgb(0 0 0 / 0.38), 0 2px 4px -2px rgb(0 0 0 / 0.22)',
        lg: '0 18px 44px -12px rgb(0 0 0 / 0.52), 0 4px 12px -4px rgb(0 0 0 / 0.26)',
        xl: '0 32px 80px -24px rgb(0 0 0 / 0.72)',
        glow: '0 0 90px -18px rgb(190 242 100 / 0.45)',
        'glow-sm': '0 0 28px -8px rgb(190 242 100 / 0.4)',
        panel:
          '0 44px 110px -32px rgb(0 0 0 / 0.86), 0 0 0 1px rgb(190 242 100 / 0.06), inset 0 1px 0 rgb(247 254 231 / 0.05)',
      },
      spacing: {
        18: '4.5rem',
        68: '17rem',
        76: '19rem',
      },
      maxWidth: {
        content: '1440px',
        prose: '68ch',
      },
      transitionDuration: {
        DEFAULT: '180ms',
      },
      keyframes: {
        'fade-in': {
          from: { opacity: '0' },
          to: { opacity: '1' },
        },
        'slide-up': {
          from: { opacity: '0', transform: 'translateY(6px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
        'slide-in-right': {
          from: { opacity: '0', transform: 'translateX(12px)' },
          to: { opacity: '1', transform: 'translateX(0)' },
        },
        'scale-in': {
          from: { opacity: '0', transform: 'scale(0.98)' },
          to: { opacity: '1', transform: 'scale(1)' },
        },
        shimmer: {
          '100%': { transform: 'translateX(100%)' },
        },
      },
      animation: {
        'fade-in': 'fade-in 180ms cubic-bezier(0.2, 0.8, 0.2, 1) both',
        'slide-up': 'slide-up 180ms cubic-bezier(0.2, 0.8, 0.2, 1) both',
        'slide-in-right': 'slide-in-right 240ms cubic-bezier(0.2, 0.8, 0.2, 1) both',
        'scale-in': 'scale-in 140ms cubic-bezier(0.2, 0.8, 0.2, 1) both',
        shimmer: 'shimmer 1.6s infinite',
      },
      transitionTimingFunction: {
        entrance: 'cubic-bezier(0.2, 0.8, 0.2, 1)',
      },
    },
  },
  plugins: [],
};
