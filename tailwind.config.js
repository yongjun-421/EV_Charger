/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./App.{js,ts,tsx}',
            "./app/**/*.{js,jsx,ts,tsx}", // if using expo-router
            "./src/**/*.{js,jsx,ts,tsx}",
            './components/**/*.{js,ts,jsx,tsx}',],

  presets: [require('nativewind/preset')],
  theme: {
    extend: {},
  },
  plugins: [],
};
