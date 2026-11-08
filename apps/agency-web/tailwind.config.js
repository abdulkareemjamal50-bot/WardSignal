/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    '../../packages/design-system/src/**/*.{js,ts,jsx,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        primary: '#008751',
        'primary-dark': '#00663C',
        'primary-light': '#00A859',
        'primary-vibrant': '#00C853',
        'soft-green': '#EAF8EF',
        'civic-surface': '#F8FCF9',
        charcoal: '#0F172A',
        accent: '#F59E0B',
        danger: '#DC2626',
      },
      fontFamily: {
        sans: ['Inter', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
