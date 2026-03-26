/**
 * Small, maintainable design token object for consistent UX.
 * Uses Tailwind color names already configured in `tailwind.config.ts`.
 */

export const designSystem = {
  colors: {
    primary: {
      bg: 'bg-red-primary',
      border: 'border-red-primary/40',
      text: 'text-black',
      glow: 'shadow-[0_0_22px_rgba(255,45,45,0.45)]',
    },
    secondary: {
      bg: 'bg-white/5',
      border: 'border-white/10',
      text: 'text-white/80',
    },
    success: {
      bg: 'bg-green-safe/15',
      border: 'border-green-safe/30',
      text: 'text-green-safe',
    },
    danger: {
      bg: 'bg-red-primary/15',
      border: 'border-red-primary/35',
      text: 'text-red-bright',
    },
    warning: {
      bg: 'bg-orange-warning/15',
      border: 'border-orange-warning/30',
      text: 'text-orange-warning',
    },
  },

  fonts: {
    base: 'font-dm-sans',
    heading: 'font-syne',
    mono: 'font-jetbrains-mono',
  },

  spacing: {
    4: '1rem', // tailwind p-4
    8: '2rem', // tailwind p-8
    12: '3rem',
    16: '4rem', // tailwind p-16
    24: '6rem',
    32: '8rem',
  },

  radii: {
    md: 'rounded-xl',
    lg: 'rounded-2xl',
  },
}

