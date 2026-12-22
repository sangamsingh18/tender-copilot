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

        // BidQuiver static scales — dark forest (#03100D → #0D2620) and emerald (#10B981).
        ink: {
          50: '#F0FDF4',
          100: '#D1FAE5',
          200: '#A7F3D0',
          300: '#6EE7B7',
          400: '#34D399',
          500: '#10B981',
          600: '#059669',
          700: '#047857',
          800: '#0D3B2E',
          900: '#071C16',
          950: '#03100D',
        },
        quiver: {
          50: '#ECFDF5',
          100: '#D1FAE5',
          200: '#A7F3D0',
          300: '#6EE7B7',
          400: '#34D399',
          500: '#10B981',
          600: '#059669',
          700: '#047857',
          800: '#065F46',
          900: '#064E3B',
        },
        forest: {
          950: '#03100D',
          900: '#071C16',
          800: '#0D2620',
          700: '#123329',
          600: '#1B463A',
        },
        mint: {
          200: '#A7F3D0',
          300: '#6EE7B7',
          400: '#5EEAD4',
          500: '#34D399',
        },

        // Compatibility aliases so existing components inherit BidQuiver tokens cleanly.
        cobalt: {
          50: '#ECFDF5',
          100: '#D1FAE5',
          200: '#A7F3D0',
          300: '#6EE7B7',
          400: '#34D399',
          500: '#10B981',
          600: '#059669',
          700: '#047857',
          800: '#065F46',
          900: '#064E3B',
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
          900: '#03100D',
          800: '#071C16',
          700: '#0D2620',
        },
        teal: {
          600: '#059669',
          500: '#10B981',
          100: '#D1FAE5',
        },
      },
      fontFamily: {
        sans: [
          'Inter',
          'InterVariable',
          'system-ui',
          '-apple-system',
          'Segoe UI',
          'Roboto',
          'sans-serif',
        ],
        display: ['Sora', 'Inter', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
        mono: ['ui-monospace', 'SF Mono', 'Menlo', 'Consolas', 'monospace'],
      },
      fontSize: {
        hero: [
          'clamp(2.65rem, 6.2vw, 5rem)',
          { lineHeight: '1.02', letterSpacing: '-0.04em', fontWeight: '600' },
        ],
        display: [
          'clamp(2.35rem, 4.6vw, 3.35rem)',
          { lineHeight: '1.06', letterSpacing: '-0.03em', fontWeight: '600' },
        ],
        h1: ['1.875rem', { lineHeight: '1.16', letterSpacing: '-0.025em', fontWeight: '600' }],
        h2: ['1.5rem', { lineHeight: '1.24', letterSpacing: '-0.02em', fontWeight: '600' }],
        h3: ['1.125rem', { lineHeight: '1.35', letterSpacing: '-0.012em', fontWeight: '600' }],
        body: ['0.9375rem', { lineHeight: '1.6' }],
        label: ['0.8125rem', { lineHeight: '1.4', fontWeight: '500' }],
        caption: ['0.75rem', { lineHeight: '1.45' }],
        eyebrow: ['0.6875rem', { lineHeight: '1.3', letterSpacing: '0.16em', fontWeight: '600' }],
      },
      borderRadius: {
        DEFAULT: '6px',
        sm: '6px',
        md: '8px',
        lg: '10px',
        xl: '12px',
        '2xl': '16px',
        '3xl': '24px',
      },
      boxShadow: {
        xs: '0 1px 2px 0 rgb(0 0 0 / 0.18)',
        md: '0 4px 14px -2px rgb(0 0 0 / 0.35), 0 2px 4px -2px rgb(0 0 0 / 0.2)',
        lg: '0 18px 44px -12px rgb(0 0 0 / 0.5), 0 4px 12px -4px rgb(0 0 0 / 0.25)',
        xl: '0 32px 80px -24px rgb(0 0 0 / 0.7)',
        glow: '0 0 90px -14px rgb(16 185 129 / 0.55)',
        'glow-sm': '0 0 32px -8px rgb(16 185 129 / 0.5)',
        panel:
          '0 48px 120px -32px rgb(0 0 0 / 0.8), 0 0 0 1px rgb(52 211 153 / 0.08), inset 0 1px 0 rgb(240 253 244 / 0.06)',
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
