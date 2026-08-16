/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./src/**/*.{js,jsx,ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        gray: {
          50: '#F5F5F5',
          100: '#ECECEC',
          200: '#E0E0E0',
          300: '#D6D6D6',
          400: '#B0B0B0',
          500: '#7A7A7A',
          600: '#5A5A5A',
          700: '#3F3F3F',
          800: '#2E2E2E',
          900: '#222222',
        },
        primary: {
          50: '#FBF5E4',
          100: '#F6EBC4',
          200: '#EED68A',
          300: '#E2C253',
          400: '#D5B337',
          500: '#C9A227',
          600: '#B89220',
          700: '#9A7A1A',
          800: '#7D6415',
          900: '#614D10',
        },
        secondary: {
          50: '#F2F2F2',
          100: '#E4E4E4',
          200: '#CFCFCF',
          300: '#B4B4B4',
          400: '#8C8C8C',
          500: '#4A4A4A',
          600: '#2E2E2E',
          700: '#1C1C1C',
          800: '#161616',
          900: '#101010',
        },
        success: {
          50: '#FBF5E4',
          100: '#F6EBC4',
          200: '#EED68A',
          300: '#E2C253',
          400: '#D5B337',
          500: '#C9A227',
          600: '#B89220',
          700: '#9A7A1A',
          800: '#7D6415',
          900: '#614D10',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
}
