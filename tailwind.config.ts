import type { Config } from 'tailwindcss'

const config = {
  content: [
    './app/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      fontFamily: {
        // Spec: Bebas Neue for headings; we keep the `font-syne` class name
        // but drive it from Bebas Neue via next/font variable wiring.
        syne: ['var(--font-syne)', 'system-ui', 'sans-serif'],
        'dm-sans': ['var(--font-dm-sans)', 'system-ui', 'sans-serif'],
        // Spec: DM Mono for numbers/data.
        'jetbrains-mono': ['var(--font-jetbrains-mono)', 'monospace'],
        sans: ['var(--font-dm-sans)', 'system-ui', 'sans-serif'],
        mono: ['var(--font-jetbrains-mono)', 'monospace'],
      },
      colors: {
        black: '#0A0A0A',
        white: '#FFFFFF',
        // Spec accent system (single red family).
        'red-primary': '#FF2D2D',
        'red-bright': '#FF5A5A',
        // Status colors used by existing components.
        'green-safe': '#22C55E',
        'orange-warning': '#FF8A00',
        'yellow-caution': '#F59E0B',

        'bg-base': '#000000',
        'bg-card': '#FFFFFF',
        'bg-elevated': '#F5F5F5',
        'bg-subtle': '#EEEEEE',
        'gray-50': '#F9F9F9',
        'gray-100': '#F0F0F0',
        'gray-200': '#E8E8E8',
        'gray-300': '#E0E0E0',
        'gray-400': '#999999',
        'gray-500': '#666666',
        'gray-600': '#555555',
        'gray-800': '#222222',
        'gray-900': '#0a0a0a',
      },
      boxShadow: {
        'glass': '0 8px 32px rgba(0, 0, 0, 0.08)',
        'glass-lg': '0 12px 48px rgba(0, 0, 0, 0.12)',
        'red-glow': '0 0 22px rgba(255,45,45,0.45)',
        'red-glow-lg': '0 0 42px rgba(255,45,45,0.55)',
      },
      borderRadius: {
        '2xl': '16px',
      },
      animation: {
        'fade-slide-up': 'fadeSlideUp 0.7s cubic-bezier(0.34, 1.56, 0.64, 1)',
        'fade-slide-down': 'fadeSlideDown 0.7s cubic-bezier(0.34, 1.56, 0.64, 1)',
        'scale-in-smooth': 'scaleInSmooth 0.6s cubic-bezier(0.34, 1.56, 0.64, 1)',
        'gentle-float': 'gentleFloat 4s ease-in-out infinite',
        'subtle-glow': 'subtleGlow 3s ease-in-out infinite',
        'smooth-shimmer': 'smoothShimmer 2.5s infinite',
        'blur-fade-in': 'blurFadeIn 0.8s ease-out',
        'subtle-pulse': 'subtle-pulse 3s ease-in-out infinite',
        'fade-in-smooth': 'fade-in-smooth 0.8s ease-out',
        'radar': 'radar-pulse 2s ease-out infinite',
        'shimmer': 'shimmer 3s infinite',
        'float': 'float 4s ease-in-out infinite',
      },
    },
  },
  plugins: [],
} satisfies Config

export default config
