/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./src/**/*.{html,js}"],
  theme: {
    extend: {
      colors: {
        customHoverBlue: '#704dd9',
        customBlue: '#673de6',
        customLightBlue: '#F3EFFD',
        customGray: '#f2f3f6',
      }
    },
  },
  plugins: [],
}

