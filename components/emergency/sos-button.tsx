/* eslint-disable react/no-unknown-property */
'use client'

import { motion } from 'framer-motion'
import { Phone } from 'lucide-react'

export function SosButton({
  onTrigger,
  disabled,
  loading,
}: {
  onTrigger: () => void
  disabled?: boolean
  loading?: boolean
}) {
  return (
    <div className="min-h-screen flex items-center justify-center relative overflow-hidden bg-black">
      {/* Red glow behind */}
      <motion.div
        aria-hidden
        className="absolute inset-0 pointer-events-none"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
      >
        <div className="absolute left-1/2 top-1/2 w-[38rem] h-[38rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle_at_center,rgba(255,45,45,0.35),transparent_60%)]" />
      </motion.div>

      <motion.button
        type="button"
        onClick={onTrigger}
        disabled={disabled}
        whileHover={{ scale: 1.03 }}
        whileTap={{ scale: 0.97 }}
        className="relative z-10 w-[min(82vw,420px)] h-[min(82vw,420px)] rounded-full bg-red-primary border border-white/10 text-white font-syne font-400 tracking-widest shadow-red-glow-lg disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {/* Continuous pulsing rings (spec: repeat every 1.4s) */}
        <motion.div
          aria-hidden
          className="absolute inset-0 rounded-full border-2 border-red-bright"
          initial={{ scale: 1, opacity: 1 }}
          animate={{
            scale: [1, 1.4, 1],
            opacity: [1, 0, 1],
          }}
          transition={{ repeat: Infinity, duration: 1.4, ease: 'easeOut' }}
        />
        <motion.div
          aria-hidden
          className="absolute inset-0 rounded-full border border-red-primary/35"
          initial={{ scale: 1.25, opacity: 0 }}
          animate={{
            scale: [1.25, 1.55, 1.25],
            opacity: [0, 1, 0],
          }}
          transition={{ repeat: Infinity, duration: 1.4, ease: 'easeOut', delay: 0.15 }}
        />

        <div className="h-full w-full flex flex-col items-center justify-center gap-4">
          <div className="flex items-center gap-2">
            <Phone className="w-6 h-6" />
            <span className="font-dm-sans font-600 text-xs uppercase tracking-wider text-white/80">
              {loading ? 'Detecting location...' : 'Emergency Prep'}
            </span>
          </div>
          <span className="font-syne text-[clamp(44px,8vw,74px)] leading-none text-white">
            EMERGENCY
          </span>
          <span className="font-dm-sans text-sm text-white/70 max-w-[18rem] text-center px-6">
            {loading
              ? 'Please hold while we capture your location'
              : 'Capture GPS, review patient triage, and then call 112 from the live emergency screen.'}
          </span>
        </div>
      </motion.button>
    </div>
  )
}
