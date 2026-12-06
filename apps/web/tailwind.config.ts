import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        spiritual: {
          earth: "#231812",       // Rich deep teak/umber
          forest: "#1D2F24",      // Deep temple cedar green
          gold: "#C5A15A",        // Antique gold
          goldLight: "#E5CCA0",   // Warm champagne gold
          goldDark: "#947228",    // Burnished bronze gold
          ivory: "#FBF8F3",       // Pure warm ivory
          sand: "#DFD3C3",        // Sand beige
          saffron: "#B86624",     // Elegant deep saffron
          saffronLight: "#D98643",// Warm morning saffron
          charcoal: "#15100C",    // Deep sanctuary black-brown
          stone: "#2E241D",       // Muted temple granite
          mist: "#F2ECE1",        // Subtle parchment
        },
      },
      fontFamily: {
        serif: ["var(--font-serif)", "Cormorant Garamond", "Georgia", "serif"],
        sans: ["var(--font-sans)", "Plus Jakarta Sans", "Inter", "sans-serif"],
        telugu: ["'Noto Sans Telugu'", "sans-serif"],
      },
      boxShadow: {
        'sacred': '0 20px 45px -15px rgba(35, 24, 18, 0.08)',
        'sacred-lg': '0 30px 60px -15px rgba(21, 16, 12, 0.25)',
        'gold-glow': '0 0 35px rgba(197, 161, 90, 0.22)',
      },
      letterSpacing: {
        'widest-xl': '0.25em',
        'widest-2xl': '0.35em',
      }
    },
  },
  plugins: [],
};
export default config;
