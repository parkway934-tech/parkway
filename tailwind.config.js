/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        serif: ['"Cormorant Garamond"', 'Georgia', 'serif'],
        sans: ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
      },
      colors: {
        sand: {
          50: '#FAF9F6',
          100: '#F2F0EA',
          200: '#E4E0D5',
          300: '#E5BE73',
          400: '#D4A24C',
          500: '#B88735',
        },
        obsidian: {
          900: '#102418',
          800: '#163322',
          700: '#244733',
        },
        sage: {
          600: '#1E4D2B',
          700: '#163A24',
        }
      },
    },
  },
  plugins: [],
}
