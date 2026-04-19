/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./app/**/*.{js,jsx,ts,tsx}", "./components/**/*.{js,jsx,ts,tsx}"],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      colors:{
        primary: "#534AB7",
        "primary-light": "#EEEDFE",
        "primary-dark": "#3C3489"
      }
    },
  },
  plugins: [],
}

