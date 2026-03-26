'use client'

import * as React from 'react'
import { cn } from '@/lib/utils'

const variants = {
  surface: 'bg-white/5 border border-white/10',
  elevated: 'bg-white/5 border border-white/10 shadow-[0_10px_40px_rgba(0,0,0,0.35)]',
  solid: 'bg-black/80 border border-white/10',
}

/**
 * Clean Card wrapper with consistent padding + border.
 * Keep layout responsibilities outside (lists/maps should be children).
 */
export function Card({ variant = 'surface', className, children, ...props }) {
  return (
    <div
      data-slot="card"
      className={cn('rounded-2xl p-4 sm:p-6', variants[variant] ?? variants.surface, className)}
      {...props}
    >
      {children}
    </div>
  )
}

export function CardHeader({ className, ...props }) {
  return <div className={cn('mb-4', className)} {...props} />
}

export function CardTitle({ className, ...props }) {
  return <h3 className={cn('text-lg font-bold', className)} {...props} />
}

export function CardBody({ className, ...props }) {
  return <div className={cn('space-y-3', className)} {...props} />
}

