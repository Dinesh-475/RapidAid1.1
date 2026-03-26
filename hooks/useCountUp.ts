'use client'

import { useEffect, useMemo, useState } from 'react'

export function useCountUp({
  target,
  start,
  durationMs = 1500,
}: {
  target: number
  start: boolean
  durationMs?: number
}) {
  const [value, setValue] = useState(0)

  const safeTarget = useMemo(() => (Number.isFinite(target) ? target : 0), [target])

  useEffect(() => {
    if (!start) return

    let raf = 0
    const startTs = performance.now()
    const from = 0

    const tick = (now: number) => {
      const elapsed = now - startTs
      const t = Math.min(1, elapsed / durationMs)

      // Ease-out for a more "cinematic" finish.
      const eased = 1 - Math.pow(1 - t, 3)
      const next = Math.round(from + (safeTarget - from) * eased)
      setValue(next)

      if (t < 1) {
        raf = requestAnimationFrame(tick)
      }
    }

    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [durationMs, safeTarget, start])

  return value
}

