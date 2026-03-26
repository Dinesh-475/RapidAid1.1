'use client'

import * as React from 'react'
import { cn } from '@/lib/utils'
import { Spinner } from '@/components/ui/spinner'

const variantStyles = {
  primary: {
    base: 'bg-red-primary text-black hover:bg-red-bright',
    border: 'border border-red-primary/50',
    shadow: 'shadow-[0_0_24px_rgba(255,45,45,0.22)] hover:shadow-[0_0_34px_rgba(255,45,45,0.28)]',
  },
  success: {
    base: 'bg-green-safe/15 text-green-safe hover:bg-green-safe/25',
    border: 'border border-green-safe/30',
    shadow: 'shadow-[0_0_22px_rgba(34,197,94,0.16)] hover:shadow-[0_0_34px_rgba(34,197,94,0.22)]',
  },
  warning: {
    base: 'bg-orange-warning/15 text-orange-warning hover:bg-orange-warning/25',
    border: 'border border-orange-warning/30',
    shadow: 'shadow-[0_0_22px_rgba(255,138,0,0.14)] hover:shadow-[0_0_34px_rgba(255,138,0,0.20)]',
  },
  secondary: {
    base: 'bg-white/5 text-white/85 hover:bg-white/10',
    border: 'border border-white/10',
    shadow: 'shadow-[0_0_24px_rgba(255,255,255,0.04)]',
  },
  danger: {
    base: 'bg-red-primary/15 text-red-bright hover:bg-red-primary/25',
    border: 'border border-red-primary/35',
    shadow: 'shadow-[0_0_22px_rgba(255,45,45,0.16)] hover:shadow-[0_0_34px_rgba(255,45,45,0.22)]',
  },
}

const sizeStyles = {
  sm: 'h-9 px-3 text-sm rounded-xl',
  md: 'h-11 px-4 text-sm rounded-2xl',
  lg: 'h-12 px-6 text-base rounded-2xl',
}

/**
 * Production-ready button:
 * - Consistent radii, typography, and interaction transitions
 * - Handles `loading` state + disables during loading
 */
export function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  className,
  disabled,
  children,
  leftIcon,
  rightIcon,
  ...props
}) {
  const isDisabled = disabled || loading
  const v = variantStyles[variant] ?? variantStyles.primary

  return (
    <button
      type={props.type ?? 'button'}
      className={cn(
        'inline-flex items-center justify-center gap-2 font-semibold transition-all',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-primary/30 focus-visible:ring-offset-0',
        'transform-gpu active:scale-[0.99] hover:-translate-y-px',
        'disabled:opacity-50 disabled:cursor-not-allowed',
        v.base,
        v.border,
        v.shadow,
        sizeStyles[size] ?? sizeStyles.md,
        className,
      )}
      disabled={isDisabled}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading ? <Spinner /> : leftIcon ? leftIcon : null}
      <span className={cn(loading ? 'opacity-90' : 'opacity-100')}>{children}</span>
      {loading ? null : rightIcon ? rightIcon : null}
    </button>
  )
}

