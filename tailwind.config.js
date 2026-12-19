/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        kanit: ['Kanit', 'sans-serif'],
      },
      colors: {
        obsidian: '#0C0C0C',
        ice: '#D7E2EA',
      },
    },
  },
  plugins: [],
};
