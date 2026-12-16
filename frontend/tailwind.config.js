/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#18211f',
        muted: '#68736f',
        accent: '#e65f3f',
        paper: '#f7f8f6',
        line: '#e8ebe8',
      },
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        display: ['Georgia', 'serif'],
      },
      boxShadow: { card: '0 12px 35px rgba(28, 45, 37, .06)' },
    },
  },
  plugins: [],
};
