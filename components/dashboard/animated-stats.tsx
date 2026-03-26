'use client'

import { motion } from 'framer-motion'
import { TrendingUp } from 'lucide-react'

interface StatCardProps {
  label: string
  value: string | number
  change?: string
  icon?: React.ReactNode
  delay?: number
  color?: 'blue' | 'cyan' | 'green' | 'red'
}

const colorClasses = {
  blue: 'text-black border-black/20 shadow-black/10',
  cyan: 'text-black border-black/20 shadow-black/10',
  green: 'text-black border-black/20 shadow-black/10',
  red: 'text-black border-black/20 shadow-black/10',
}

export function AnimatedStatCard({
  label,
  value,
  change,
  icon,
  delay = 0,
  color = 'blue',
}: StatCardProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay, duration: 0.5 }}
      whileHover={{ scale: 1.05, y: -5 }}
      className={`card-glass-elevated border rounded-lg p-6 shadow-lg transition-colors hover:border-opacity-100 ${colorClasses[color]}`}
    >
      <div className="flex items-start justify-between mb-4">
        <div>
          <p className="text-white/60 text-sm font-medium">{label}</p>
          <div className="flex items-baseline gap-2 mt-2">
            <motion.span
              className="text-3xl font-bold text-white"
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ delay: delay + 0.3, type: 'spring', stiffness: 200 }}
            >
              {value}
            </motion.span>
            {change && (
              <span className="text-sm text-green-safe flex items-center gap-1">
                <TrendingUp className="w-3 h-3" /> {change}
              </span>
            )}
          </div>
        </div>
        {icon && (
          <motion.div
            animate={{ rotate: 360, scale: [1, 1.1, 1] }}
            transition={{ duration: 4, repeat: Infinity }}
            className={colorClasses[color]}
          >
            {icon}
          </motion.div>
        )}
      </div>
      <motion.div
        className={`h-1 rounded-full ${colorClasses[color].split(' ')[0]}`}
        initial={{ width: 0 }}
        animate={{ width: '100%' }}
        transition={{ delay: delay + 0.5, duration: 1 }}
      />
    </motion.div>
  )
}
