'use client'

import { motion } from 'framer-motion'

export function StatsBand() {
  const stats = [
    { value: '—', label: 'Average volunteer dispatch' },
    { value: '—', label: 'Verified Volunteers' },
    { value: '—', label: 'Partner Hospitals' },
    { value: '—', label: 'Successful Dispatches' },
  ]

  return (
    <section className="w-full bg-bg-card border-y border-[rgba(255,255,255,0.05)]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 md:gap-0 py-12 md:py-16">
          {stats.map((stat, index) => (
            <motion.div
              key={index}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.1 }}
              className={`flex flex-col items-center justify-center space-y-2 py-4 ${
                index !== stats.length - 1 && 'md:border-r border-[rgba(255,255,255,0.05)]'
              }`}
            >
              <div className="font-jetbrains-mono font-500 text-3xl md:text-5xl text-white">
                {stat.value}
              </div>
              <p className="font-dm-sans text-xs sm:text-sm text-gray-400 text-center">{stat.label}</p>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  )
}
