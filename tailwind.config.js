/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        space: {
          void: '#101114',
          deep: '#17191D',
          panel: '#1D2025',
          elevated: '#24272D',
          text: '#F2F2F3',
          secondary: '#A3A6AD',
          muted: '#747982',
          border: '#343840',
          violet: '#A8A0C8',
          slateBlue: '#8B9DB4',
          success: '#78B69A',
          warning: '#D9B16F',
          danger: '#D97878',
        },
        primary: {
          DEFAULT: '#A8A0C8',
          dark: '#8C83B0',
          light: '#C5BFE0',
          hover: '#958CB8',
        },
      },
      fontFamily: {
        display: ['"Manrope"', '"Inter"', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
        sans: ['"Inter"', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
        mono: ['"IBM Plex Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      boxShadow: {
        'space-panel': '0 1px 0 rgba(242, 242, 243, 0.04), 0 12px 32px rgba(0, 0, 0, 0.45)',
        'space-elevated': '0 16px 44px rgba(0, 0, 0, 0.65), 0 0 0 1px rgba(52, 56, 64, 0.9)',
        'space-glow': '0 0 36px rgba(168, 160, 200, 0.14)',
      },
    },
  },
  plugins: [],
};
