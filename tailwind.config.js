/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        /* Premium dark theme palette — near-black accents, restrained neutrals */
        surface: {
          50: '#f8f9fa',
          100: '#f1f2f3',
          200: '#e9ebec',
          300: '#dadcdd',
          400: '#b8b9bb',
          500: '#97989b',
          600: '#76777a',
          700: '#555658',
          800: '#333435',
          850: '#202122',
          900: '#0f0f10',
          950: '#050505',
        },
        accent: {
          DEFAULT: '#eaeaea',
          secondary: '#a7a7a7',
          tertiary: '#7a7a7a',
        },
        heatmap: {
          low: '#0d1117',
          mid: '#23272f',
          high: '#383c44',
          peak: '#5847a8',
        },
        data: {
          primary: '#2563eb',
          secondary: '#7c3aed',
          warning: '#d97706',
          danger: '#dc2626',
          success: '#16a34a',
          info: '#0891b2',
        },
        border: {
          DEFAULT: '#2b2b2b',
          hover: '#404040',
          focus: '#5a5a5a',
        },
      },
      fontFamily: {
        mono: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'Monaco', 'Consolas', 'monospace'],
        sans: ['-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'Oswald', 'sans-serif'],
      },
      fontSize: {
        'xs': ['0.72rem', { lineHeight: '1rem' }],
        'sm': ['0.81rem', { lineHeight: '1.125rem' }],
        'base': ['0.89rem', { lineHeight: '1.25rem' }],
        'md': ['0.95rem', { lineHeight: '1.35rem' }],
        'lg': ['1.05rem', { lineHeight: '1.4rem' }],
        'xl': ['1.18rem', { lineHeight: '1.5rem' }],
        '2xl': ['1.4rem', { lineHeight: '1.6rem' }],
      },
      spacing: {
        '7': '1.75rem',
        '9': '2.25rem',
        '14': '3.5rem',
        '15': '3.75rem',
        '18': '4.5rem',
        '22': '5.5rem',
        '26': '6.5rem',
        '30': '7.5rem',
      },
      animation: {
        'fade-in': 'fadeIn 0.12s ease-out',
        'slide-in': 'slideIn 0.15s cubic-bezier(0.4, 0, 0.2, 1)',
        'pulse-subtle': 'pulseSubtle 1.5s ease-in-out infinite',
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        slideIn: {
          '0%': { opacity: '0', transform: 'translateY(-4px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        pulseSubtle: {
          '0%, 100%': { opacity: '1' },
          '50%': { opacity: '0.7' },
        },
      },
      boxShadow: {
        'cell': '0 1px 2px 0 rgba(0, 0, 0, 0.3)',
        'cell-hover': '0 0 0 2px rgba(168, 168, 168, 0.3)',
        'panel': '0 8px 24px 0 rgba(0, 0, 0, 0.6)',
        'panel-border': '0 0 0 1px rgba(255, 255, 255, 0.05) inset',
      },
    },
  },
  plugins: [],
};
