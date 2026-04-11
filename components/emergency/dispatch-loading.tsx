'use client'

import { motion } from 'framer-motion'
import { useEffect, useState } from 'react'
import { AlertTriangle } from 'lucide-react'

const messages = [
  'Locking your live location...',
  'Preparing the emergency workspace...',
  'Mapping nearby responders and hospitals...',
  'Opening live tracking...',
]

interface DispatchLoadingProps {
  onComplete?: () => void
}

export function DispatchLoading({ onComplete }: DispatchLoadingProps) {
  const [messageIndex, setMessageIndex] = useState(0)
  const [progress, setProgress] = useState(0)

  useEffect(() => {
    const messageDuration = 420
    const totalDuration = 2200

    const messageTimer = setInterval(() => {
      setMessageIndex((prev) => Math.min(prev + 1, messages.length - 1))
    }, messageDuration)

    const progressTimer = setInterval(() => {
      setProgress((prev) => Math.min(prev + 100 / (totalDuration / 80), 100))
    }, 80)

    const completeTimer = setTimeout(() => {
      onComplete?.()
    }, totalDuration)

    return () => {
      clearInterval(messageTimer)
      clearInterval(progressTimer)
      clearTimeout(completeTimer)
    }
  }, [onComplete])

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-8 bg-black/95 px-6">
      <motion.div
        initial={{ opacity: 0.7, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        className="w-full max-w-md rounded-[2rem] border border-white/10 bg-white/[0.04] px-6 py-7 shadow-[0_24px_80px_rgba(0,0,0,0.4)] backdrop-blur-xl"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-[10px] uppercase tracking-[0.26em] text-white/45">RapidAid dispatch</p>
            <h2 className="mt-3 text-2xl font-semibold text-white">Emergency routing live</h2>
            <p className="mt-2 text-sm leading-6 text-white/60">
              We are fast-locking your location, preparing triage, and warming up the live map.
            </p>
          </div>
          <motion.div
            animate={{ scale: [1, 1.08, 1] }}
            transition={{ repeat: Infinity, duration: 1.4 }}
            className="relative"
          >
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-red-500/30 bg-red-500/10 text-white">
              <AlertTriangle className="h-7 w-7" />
            </div>
            <motion.div
              animate={{ rotate: 360 }}
              transition={{ repeat: Infinity, duration: 2.4, ease: 'linear' }}
              className="absolute inset-0 rounded-2xl border border-transparent border-t-red-400/70 border-r-red-400/50"
            />
          </motion.div>
        </div>

        <div className="mt-6 space-y-4">
          <motion.div
            animate={{ scale: [1, 1.06, 1] }}
            transition={{ repeat: Infinity, duration: 1.3 }}
            className="relative mx-auto"
          >
            <div className="flex h-28 w-28 items-center justify-center rounded-full border-4 border-red-primary/80">
              <motion.div
                animate={{ rotate: 360 }}
                transition={{ repeat: Infinity, duration: 2, ease: 'linear' }}
                className="absolute inset-0 rounded-full border-4 border-transparent border-t-red-bright border-r-red-bright"
              />
              <motion.div
                animate={{ scale: [1, 1.18, 1] }}
                transition={{ repeat: Infinity, duration: 1.8 }}
                className="flex h-12 w-12 items-center justify-center rounded-full bg-red-primary text-white"
              >
                <AlertTriangle className="h-6 w-6" />
              </motion.div>
            </div>
          </motion.div>

          <motion.div
            key={messageIndex}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25 }}
            className="text-center"
          >
            <p className="text-lg font-medium text-white">{messages[messageIndex]}</p>
          </motion.div>

          <div className="grid grid-cols-4 gap-2">
            {messages.map((message, index) => {
              const isActive = index === messageIndex
              const isDone = index < messageIndex
              return (
                <div
                  key={message}
                  className={`rounded-xl border px-3 py-2 text-[11px] ${
                    isDone
                      ? 'border-emerald-500/30 bg-emerald-500/12 text-emerald-200'
                      : isActive
                        ? 'border-red-500/30 bg-red-500/12 text-red-100'
                        : 'border-white/10 bg-white/[0.03] text-white/45'
                  }`}
                >
                  {index + 1}
                </div>
              )
            })}
          </div>

          <div className="overflow-hidden rounded-full bg-white/8">
            <motion.div
              animate={{ width: `${progress}%` }}
              transition={{ duration: 0.16 }}
              className="h-2 rounded-full bg-gradient-to-r from-red-500 via-orange-400 to-emerald-400"
            />
          </div>

          <div className="flex items-center justify-between text-xs text-white/45">
            <span>Fast emergency startup</span>
            <span>{Math.round(progress)}%</span>
          </div>
        </div>
      </motion.div>
    </div>
  )
}
