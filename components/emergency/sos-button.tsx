'use client'

import { motion } from 'framer-motion'
import { ArrowRight, MapPinned, Phone, ShieldAlert, Siren } from 'lucide-react'

export function SosButton({
  onTrigger,
  disabled,
  loading,
}: {
  onTrigger: () => void
  disabled?: boolean
  loading?: boolean
}) {
  const title = loading ? 'Emergency Prep' : 'Start SOS'
  const description = loading
    ? 'Securing your live location and opening the emergency workspace.'
    : 'Capture your location, fill triage once, and launch a guided SOS workflow for responders.'
  const stageLabel = loading ? 'Securing location' : 'Ready to activate'

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-black px-4 py-10">
      <motion.div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
      >
        <div className="absolute left-1/2 top-1/2 h-[44rem] w-[44rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle_at_center,rgba(127,29,29,0.38),transparent_58%)]" />
        <div className="absolute left-1/2 top-1/2 h-[31rem] w-[31rem] -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/8" />
        <div className="absolute left-1/2 top-1/2 h-[40rem] w-[40rem] -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/10" />
        <div className="absolute left-1/2 top-1/2 h-[49rem] w-[49rem] -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/12" />
      </motion.div>

      <motion.button
        type="button"
        onClick={onTrigger}
        disabled={disabled}
        whileHover={{ scale: loading ? 1 : 1.015 }}
        whileTap={{ scale: disabled ? 1 : 0.985 }}
        className="group relative z-10 w-full max-w-[30rem] overflow-hidden rounded-[2rem] border border-white/12 bg-[linear-gradient(180deg,rgba(35,6,6,0.92),rgba(12,4,4,0.98))] p-5 text-left text-white shadow-[0_28px_120px_rgba(0,0,0,0.55)] backdrop-blur-2xl transition disabled:cursor-not-allowed disabled:opacity-75 sm:p-7"
      >
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(255,70,70,0.18),transparent_48%)]" />
        <motion.div
          aria-hidden
          className="absolute inset-0 rounded-[2rem] border border-red-400/15"
          animate={loading ? { opacity: [0.4, 0.9, 0.4] } : { opacity: [0.45, 0.7, 0.45] }}
          transition={{ repeat: Infinity, duration: loading ? 1.1 : 2.2 }}
        />

        <div className="relative">
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-white/12 bg-black/28 px-3 py-2 text-[11px] uppercase tracking-[0.24em] text-white/72">
                {loading ? <MapPinned className="h-3.5 w-3.5" /> : <Siren className="h-3.5 w-3.5" />}
                {stageLabel}
              </div>
              <h1 className="mt-5 text-[clamp(2.9rem,9vw,5rem)] font-syne leading-[0.92] tracking-[-0.04em] text-white">
                {title}
              </h1>
              <p className="mt-4 max-w-[24rem] text-sm leading-7 text-white/68 sm:text-[15px]">
                {description}
              </p>
            </div>

            <motion.div
              aria-hidden
              className="hidden rounded-2xl border border-red-400/20 bg-red-500/10 p-3 text-red-100 sm:flex"
              animate={loading ? { scale: [1, 1.06, 1] } : { y: [0, -4, 0] }}
              transition={{ repeat: Infinity, duration: loading ? 1.1 : 2.8 }}
            >
              <ShieldAlert className="h-5 w-5" />
            </motion.div>
          </div>

          <div className="mt-8 grid gap-3 sm:grid-cols-3">
            <div className="rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3">
              <p className="text-[10px] uppercase tracking-[0.22em] text-white/44">Stage 1</p>
              <p className="mt-2 text-sm text-white/86">Lock GPS</p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3">
              <p className="text-[10px] uppercase tracking-[0.22em] text-white/44">Stage 2</p>
              <p className="mt-2 text-sm text-white/86">Review triage</p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3">
              <p className="text-[10px] uppercase tracking-[0.22em] text-white/44">Stage 3</p>
              <p className="mt-2 text-sm text-white/86">Call 112 live</p>
            </div>
          </div>

          <div className="mt-8 rounded-[1.4rem] border border-white/10 bg-black/24 p-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-[11px] uppercase tracking-[0.24em] text-white/46">
                  {loading ? 'Dispatch startup' : 'Emergency launch'}
                </p>
                <p className="mt-2 flex items-center gap-2 text-sm font-medium text-white/88">
                  <Phone className="h-4 w-4" />
                  {loading ? 'Building the live emergency workspace' : 'Tap once to open the SOS workspace'}
                </p>
              </div>
              {!loading ? (
                <div className="hidden items-center gap-2 rounded-full border border-white/12 bg-white/6 px-3 py-2 text-xs uppercase tracking-[0.18em] text-white/66 sm:flex">
                  Continue
                  <ArrowRight className="h-3.5 w-3.5" />
                </div>
              ) : null}
            </div>

            <div className="mt-4 overflow-hidden rounded-full bg-white/6">
              <motion.div
                animate={
                  loading
                    ? { x: ['-100%', '100%'] }
                    : { width: ['22%', '34%', '22%'], x: '0%' }
                }
                transition={
                  loading
                    ? { repeat: Infinity, duration: 1.15, ease: 'easeInOut' }
                    : { repeat: Infinity, duration: 2.4, ease: 'easeInOut' }
                }
                className="h-1.5 rounded-full bg-gradient-to-r from-white/10 via-white to-white/10"
              />
            </div>
          </div>
        </div>
      </motion.button>
    </div>
  )
}
