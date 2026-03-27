'use client'

import { motion } from 'framer-motion'
import { ArrowRight, Zap, Stethoscope, Hospital, Clock } from 'lucide-react'
import Link from 'next/link'

export function Hero() {
  const containerVariants: any = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: 0.1,
        delayChildren: 0.3,
      },
    },
  }

  const itemVariants: any = {
    hidden: { opacity: 0, y: 40 },
    visible: {
      opacity: 1,
      y: 0,
      transition: {
        duration: 0.8,
        ease: [0.22, 1, 0.36, 1],
      },
    },
  }

  return (
    <div className="relative w-full min-h-screen pt-20 overflow-hidden bg-black">
      {/* Minimal subtle texture background */}
      <div
        className="absolute inset-0 opacity-[0.02]"
        style={{
          backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 400 400' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noiseFilter'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' result='noise' /%3E%3C/filter%3E%3Crect width='400' height='400' filter='url(%23noiseFilter)' opacity='0.3'/%3E%3C/svg%3E")`,
        }}
      ></div>

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 min-h-screen flex items-center">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center w-full">
          {/* Left Content */}
          <motion.div
            variants={containerVariants}
            initial="hidden"
            animate="visible"
            className="lg:col-span-7 space-y-8"
          >
            {/* Headline */}
            <motion.div variants={itemVariants} className="space-y-4">
              <h1 className="font-syne font-800 text-5xl sm:text-6xl md:text-7xl leading-tight text-white">
                Every Second
              </h1>
              <h2 className="font-syne font-800 text-5xl sm:text-6xl md:text-7xl leading-tight text-white">
                Is Someone's
              </h2>
              <h3 className="font-syne font-800 text-5xl sm:text-6xl md:text-7xl leading-tight italic text-white">
                Last Chance.
              </h3>
            </motion.div>

            {/* Subtext */}
            <motion.p
              variants={itemVariants}
              className="font-dm-sans text-base sm:text-lg text-gray-500 max-w-lg leading-relaxed"
            >
              Ambulances take 20–30 minutes. People die in that gap. RapidAid dispatches trained volunteers in
              under 3 minutes — before the ambulance even starts moving.
            </motion.p>

            {/* CTA Buttons */}
            <motion.div variants={itemVariants} className="flex flex-col sm:flex-row gap-4 pt-4">
              <motion.div whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}>
                <Link
                  href="/emergency"
                  className="group px-8 py-4 bg-black text-white border border-white/20 font-syne font-700 rounded-xl hover:shadow-glass transition-all duration-300 flex items-center justify-center gap-2"
                >
                  Emergency
                  <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform duration-300" />
                </Link>
              </motion.div>
              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                className="px-8 py-4 border border-black/30 text-black/80 font-syne font-700 rounded-xl hover:bg-black/5 transition-all duration-300 glass-effect"
              >
                Learn More
              </motion.button>
            </motion.div>

          </motion.div>

          {/* Right Content - Phone Mockup */}
          <motion.div
            initial={{ opacity: 0, x: 100 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.8, delay: 0.4 }}
            className="hidden lg:flex lg:col-span-5 justify-center items-center"
          >
            <div className="relative w-full max-w-sm">
              {/* Subtle minimal circle */}
              <motion.div
                animate={{ scale: [1, 1.05, 1] }}
                transition={{ duration: 4, repeat: Infinity }}
                className="absolute inset-0 flex items-center justify-center pointer-events-none"
              >
                <div className="w-64 h-64 border border-black/10 rounded-full" />
              </motion.div>

              {/* Minimal Card with Glassmorphism */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.8 }}
                className="relative z-10 mx-auto w-72 card-glass-elevated rounded-2xl p-8 overflow-hidden"
              >
                <div className="flex flex-col items-center justify-center space-y-6">
                  <div className="text-center">
                    <div className="w-12 h-12 bg-black rounded-lg flex items-center justify-center mx-auto mb-4">
                      <Zap className="w-6 h-6 text-white" />
                    </div>
                    <p className="font-syne font-700 text-black text-sm">Emergency Response</p>
                    <p className="font-dm-sans text-gray-500 text-xs mt-2">Rapid coordination system</p>
                  </div>
                </div>
              </motion.div>
            </div>
          </motion.div>
        </div>
      </div>
    </div>
  )
}
