/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        cs: {
          bg: '#F8FAF8',
          surface: '#FFFFFF',
          surfaceAlt: '#F0F5F0',
          lavender: '#EFF6F0',
          softGreen: '#DDECE1',
          lightGreen: '#EFF6F0',
          border: '#E3E9E3',
          ink: '#202A24',
          inkMuted: '#68736C',
          cobalt: '#477B60',
          cobaltHover: '#3A664F',
          teal: '#31845B',
          coral: '#D65C5C',
          green: '#477B60',
          greenHover: '#3A664F',
          success: '#31845B',
          warning: '#C58A35',
          danger: '#D65C5C',
          info: '#477B9E',
        },
        primary: {
          DEFAULT: '#477B60',
          dark: '#3A664F',
          light: '#DDECE1',
          hover: '#3A664F',
        },
      },
      fontFamily: {
        display: ['"Manrope"', '"Inter"', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
        sans: ['"Inter"', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      boxShadow: {
        'cs-sm': '0 1px 2px rgba(32, 42, 36, 0.04), 0 2px 6px rgba(32, 42, 36, 0.03)',
        'cs-md': '0 8px 24px -4px rgba(32, 42, 36, 0.08), 0 2px 6px rgba(32, 42, 36, 0.04)',
        'cs-tactile': '0 1px 2px rgba(32, 42, 36, 0.08)',
      },
    },
  },
  plugins: [],
};
