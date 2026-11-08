// Tailwind configuration – placeholder that will be extended with Figma tokens later
module.exports = {
  content: [
    "./apps/**/*.{js,ts,jsx,tsx}",
    "./packages/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        primary: "#1E7F20", // placeholder WardSignal green
        secondary: "#FFFFFF",
        accent: "#F5A623",
        danger: "#D93025",
        warning: "#F9AB00",
        success: "#0F9D58",
        muted: "#F2F2F2",
        textPrimary: "#212121",
        textSecondary: "#757575",
      },
      spacing: {
        xs: "0.25rem",
        sm: "0.5rem",
        md: "1rem",
        lg: "1.5rem",
        xl: "2rem",
      },
      borderRadius: {
        DEFAULT: "0.5rem",
      },
      fontFamily: {
        sans: ["'Inter'", "sans-serif"],
      },
    },
  },
  plugins: [],
};
