'use client'

import { motion } from 'framer-motion'
import { useEffect, useState } from 'react'
import { AlertTriangle } from 'lucide-react'

const messages = [
  'Capturing the most accurate location available...',
  'Preparing the triage workspace...',
  'Matching the nearest hospitals...',
  'Opening the live emergency screen...',
]

interface DispatchLoadingProps {
  onComplete?: () => void
}

export function DispatchLoading({ onComplete }: DispatchLoadingProps) {
  const [messageIndex, setMessageIndex] = useState(0)
  const [progress, setProgress] = useState(0)

  useEffect(() => {
    const messageDuration = 1500
    const totalDuration = messages.length * messageDuration + 1000

    const messageTimer = setInterval(() => {
      setMessageIndex((prev) => (prev + 1) % messages.length)
    }, messageDuration)

    const progressTimer = setInterval(() => {
      setProgress((prev) => Math.min(prev + 100 / (totalDuration / 100), 100))
    }, 100)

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
    <div className="fixed inset-0 bg-black/95 flex flex-col items-center justify-center gap-8 z-50">
      {/* Pulsing Circle */}
      <motion.div
        animate={{ scale: [1, 1.1, 1] }}
        transition={{ repeat: Infinity, duration: 1.5 }}
        className="relative"
      >
        <div className="w-32 h-32 rounded-full border-4 border-red-primary flex items-center justify-center relative">
          <motion.div
            animate={{ rotate: 360 }}
            transition={{ repeat: Infinity, duration: 2, ease: 'linear' }}
            className="absolute inset-0 rounded-full border-4 border-transparent border-t-red-bright border-r-red-bright"
          />
          <motion.div
            animate={{ scale: [1, 1.2, 1] }}
            transition={{ repeat: Infinity, duration: 2 }}
            className="w-12 h-12 bg-red-primary rounded-full flex items-center justify-center text-white"
          >
            <AlertTriangle className="w-6 h-6" />
          </motion.div>
        </div>
      </motion.div>

      {/* Message */}
      <motion.div
        key={messageIndex}
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -10 }}
        transition={{ duration: 0.3 }}
        className="text-center"
      >
        <p className="font-dm-sans text-xl text-white">{messages[messageIndex]}</p>
      </motion.div>

      {/* Progress Bar */}
      <div className="w-48 h-1 bg-bg-elevated rounded-full overflow-hidden">
        <motion.div
          animate={{ width: `${progress}%` }}
          transition={{ duration: 0.2 }}
          className="h-full bg-red-primary"
        />
      </div>

      {/* Status Text */}
      <p className="font-dm-sans text-sm text-gray-400">Preparing emergency response...</p>
    </div>
  )
}
