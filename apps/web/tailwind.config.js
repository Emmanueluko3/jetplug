/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./src/**/*.{js,jsx,ts,tsx}", "./pages/**/*.{js,jsx,ts,tsx}"],
  theme: {
    extend: {
      colors: {
        primary: {
          50: "#E6FBF3",
          100: "#CCF7E7",
          200: "#99EFCE",
          300: "#66E7B6",
          400: "#33DF9D",
          500: "#00D285", // Electric Teal (Primary Brand Color)
          600: "#00BD77",
          700: "#009E64",
          800: "#007F50",
          900: "#00603D",
          950: "#003622",
          DEFAULT: "#00D285",
        },
        brand: {
          teal: "#00D285", // Electric Teal
          charcoal: "#0F172A", // Deep Charcoal
          offwhite: "#F8FAFC", // Crisp Off-White
          amber: "#F59E0B", // Warm Amber
        },
        alert: {
          50: "#FFFBEB",
          100: "#FEF3C7",
          200: "#FDE68A",
          300: "#FCD34D",
          400: "#FBBF24",
          500: "#F59E0B", // Warm Amber
          600: "#D97706",
          700: "#B45309",
          800: "#92400E",
          900: "#78350F",
          DEFAULT: "#F59E0B",
        },
        grey: {
          50: "#F8FAFC", // Crisp Off-White
          100: "#F1F5F9",
          200: "#E2E8F0",
          300: "#CBD5E1",
          400: "#94A3B8",
          500: "#64748B",
          600: "#475569",
          700: "#334155",
          900: "#0F172A", // Deep Charcoal
          950: "#090D16",
        },
        customPurple: "#0F172A",
      },
      fontFamily: {
        archivo: ["Archivo", "sans-serif"],
      },
    },
  },
  plugins: [],
};
