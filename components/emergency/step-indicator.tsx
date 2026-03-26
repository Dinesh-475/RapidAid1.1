'use client'

import { motion } from 'framer-motion'
import { Check } from 'lucide-react'

interface StepIndicatorProps {
  currentStep: number
  totalSteps: number
}

export function StepIndicator({ currentStep, totalSteps }: StepIndicatorProps) {
  return (
    <div className="flex items-center justify-center gap-4 py-8">
      {Array.from({ length: totalSteps }).map((_, i) => {
        const isCompleted = i < currentStep
        const isCurrent = i === currentStep

        return (
          <div key={i} className="flex items-center gap-4">
            {/* Step Circle */}
            <motion.div
              animate={{
                scale: isCurrent ? 1.1 : 1,
              }}
              className={`relative w-10 h-10 rounded-full flex items-center justify-center font-dm-sans font-600 transition-all ${
                isCompleted
                  ? 'bg-green-safe text-white'
                  : isCurrent
                    ? 'bg-red-primary text-white ring-2 ring-red-primary ring-offset-2 ring-offset-black'
                    : 'bg-bg-elevated text-gray-400'
              }`}
            >
              {isCompleted ? <Check className="w-5 h-5" /> : i + 1}
            </motion.div>

            {/* Connector Line */}
            {i < totalSteps - 1 && (
              <motion.div
                animate={{
                  scaleX: i < currentStep ? 1 : 0,
                }}
                transition={{ duration: 0.4 }}
                style={{ transformOrigin: 'left' }}
                className={`h-1 w-16 rounded-full ${i < currentStep ? 'bg-green-safe' : 'bg-bg-subtle'}`}
              />
            )}
          </div>
        )
      })}
    </div>
  )
}
