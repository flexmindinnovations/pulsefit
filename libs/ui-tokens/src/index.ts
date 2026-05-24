/**
 * PulseFit design tokens
 * Single source of truth for the premium dark-mode palette.
 * Used in Tailwind config (web) and NativeWind / StyleSheet (mobile).
 */

export const colors = {
  // ── Backgrounds ─────────────────────────────────────────────────────────────
  bgPrimary:   '#0B0F19',  // deepest background
  bgSecondary: '#121824',  // page background
  bgElevated:  '#1E2640',  // cards, modals, elevated surfaces

  // ── Accents ──────────────────────────────────────────────────────────────────
  neonVolt:     '#CCFF00',  // primary CTA, progress rings, active states
  electricCyan: '#00E5FF',  // secondary accent, links, info states

  // ── Text ─────────────────────────────────────────────────────────────────────
  textPrimary:   '#F0F2F8',
  textSecondary: '#8B93A8',
  textMuted:     '#4A5268',

  // ── Semantic ──────────────────────────────────────────────────────────────────
  success: '#22C55E',
  warning: '#F59E0B',
  danger:  '#EF4444',
  info:    '#3B82F6',

  // ── Borders ───────────────────────────────────────────────────────────────────
  borderSubtle:  'rgba(240,242,248,0.06)',
  borderDefault: 'rgba(240,242,248,0.12)',
  borderStrong:  'rgba(240,242,248,0.22)',
} as const;

export const spacing = {
  xs:  4,
  sm:  8,
  md:  16,
  lg:  24,
  xl:  32,
  xxl: 48,
} as const;

export const radius = {
  sm:   6,
  md:   10,
  lg:   16,
  xl:   24,
  full: 9999,
} as const;

export const typography = {
  fontFamily: {
    sans: ['Inter', 'system-ui', 'sans-serif'],
    mono: ['JetBrains Mono', 'Fira Code', 'monospace'],
  },
  fontSize: {
    xs:   12,
    sm:   13,
    base: 15,
    lg:   18,
    xl:   22,
    '2xl': 28,
    '3xl': 36,
  },
  fontWeight: {
    regular: '400',
    medium:  '500',
    semibold: '600',
    bold:    '700',
  },
} as const;

/** Tailwind CSS v4 theme extension — imported in tailwind.config.ts */
export const tailwindTheme = {
  extend: {
    colors: {
      'bg-primary':   colors.bgPrimary,
      'bg-secondary': colors.bgSecondary,
      'bg-elevated':  colors.bgElevated,
      'volt':         colors.neonVolt,
      'cyan-electric': colors.electricCyan,
      'text-primary':   colors.textPrimary,
      'text-secondary': colors.textSecondary,
      'text-muted':     colors.textMuted,
    },
    borderColor: {
      subtle:  colors.borderSubtle,
      default: colors.borderDefault,
      strong:  colors.borderStrong,
    },
    fontFamily: {
      sans: typography.fontFamily.sans,
      mono: typography.fontFamily.mono,
    },
  },
} as const;
