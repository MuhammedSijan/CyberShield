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
        primary: {
          DEFAULT: '#4F8CFF',
          dark: '#2563EB',
          light: '#76B4FF',
          hover: '#3B7AFA',
        },
        cyber: {
          // Dark Theme (Security Operations Refined Palette)
          bg: '#0B1020',
          surface: '#111A2E',
          surfaceSecondary: '#172238',
          border: '#27354D',
          text: '#F5F7FC',
          textSecondary: '#A7B3C8',

          // Light Theme
          bgLight: '#F8FAFC',
          surfaceLight: '#FFFFFF',
          surfaceSecondaryLight: '#F1F5F9',
          borderLight: '#E2E8F0',
          textLight: '#0F172A',
          textSecondaryLight: '#475569',

          // Status Tokens
          success: '#34D399',
          warning: '#FBBF24',
          danger: '#F87171',
        }
      },
      fontFamily: {
        sans: ['Inter', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif'],
        mono: ['JetBrains Mono', 'Fira Code', 'Courier New', 'monospace'],
      },
      animation: {
        'pulse-slow': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
      }
    },
  },
  plugins: [],
}
