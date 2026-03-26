'use client'

import * as React from 'react'
import { cn } from '@/lib/utils'

export function FormField({ label, hint, error, className, children }) {
  return (
    <div className={cn('space-y-2', className)}>
      {label ? (
        <div className="flex items-center justify-between gap-4">
          <label className="text-sm font-semibold text-white/85">{label}</label>
        </div>
      ) : null}

      {children}

      {error ? (
        <p className="text-xs text-red-bright">{error}</p>
      ) : hint ? (
        <p className="text-xs text-white/50">{hint}</p>
      ) : null}
    </div>
  )
}

