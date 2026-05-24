import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        bgPrimary:   '#0B0F19',  // deepest background
        bgSecondary: '#121824',  // page background
        bgElevated:  '#1E2640',  // cards, elevated surfaces
        volt:         '#CCFF00',  // high-energy cyber lime primary CTA
        electricCyan: '#00E5FF',  // info, active indicator, sub-accent
        textPrimary:   '#F0F2F8',
        textSecondary: '#8B93A8',
        textMuted:     '#4A5268',
        success:       '#22C55E',
        warning:       '#F59E0B',
        danger:        '#EF4444',
      },
      borderColor: {
        subtle:  'rgba(240,242,248,0.06)',
        default: 'rgba(240,242,248,0.12)',
        strong:  'rgba(240,242,248,0.22)',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
      borderRadius: {
        sm:   '6px',
        md:   '10px',
        lg:   '16px',
        xl:   '24px',
      }
    },
  },
  plugins: [],
};

export default config;
