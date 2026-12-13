/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        cs: {
          bg: 'var(--cs-bg)',
          surface: 'var(--cs-surface)',
          surfaceAlt: 'var(--cs-surface-alt)',
          lavender: 'var(--cs-lavender)',
          border: 'var(--cs-border)',
          ink: 'var(--cs-ink)',
          inkMuted: 'var(--cs-ink-muted)',
          cobalt: 'var(--cs-cobalt)',
          cobaltHover: 'var(--cs-cobalt-hover)',
          teal: 'var(--cs-teal)',
          coral: 'var(--cs-coral)',
        },
        primary: {
          DEFAULT: '#356AE6',
          dark: '#2754C5',
          light: '#5A87F2',
          hover: '#2B5DD4',
        },
      },
      fontFamily: {
        display: ['"Plus Jakarta Sans"', 'Inter', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
        sans: ['"Plus Jakarta Sans"', 'Inter', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'Fira Code', 'monospace'],
      },
      boxShadow: {
        'cs-sm': '0 1px 2px rgba(32, 39, 53, 0.05), 0 4px 12px rgba(32, 39, 53, 0.03)',
        'cs-md': '0 6px 24px -4px rgba(32, 39, 53, 0.08), 0 2px 6px rgba(32, 39, 53, 0.04)',
        'cs-tactile': '0 2px 0 rgba(32, 39, 53, 0.06)',
      },
    },
  },
  plugins: [],
};
