'use client'

import { LoginForm } from '@/components/auth/login-form'
import { motion } from 'framer-motion'

export default function LoginPage() {
  return (
    <div className="min-h-screen bg-black flex items-center justify-center p-4 overflow-hidden">
      {/* Minimal subtle background texture */}
      <div className="absolute inset-0 overflow-hidden opacity-[0.02]">
        <div
          className="absolute inset-0"
          style={{
            backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 400 400' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noiseFilter'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' result='noise' /%3E%3C/filter%3E%3Crect width='400' height='400' filter='url(%23noiseFilter)' opacity='0.3'/%3E%3C/svg%3E")`,
          }}
        />
      </div>

      {/* Content */}
      <div className="relative z-10 w-full flex flex-col items-center gap-8">
        {/* Logo/Title Animation */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8 }}
          className="text-center space-y-2 mb-4"
        >
          <h1 className="text-5xl font-bold text-white">RapidAid</h1>
          <p className="text-gray-500 text-lg">Emergency Response Coordination</p>
        </motion.div>

        {/* Login Form */}
        <LoginForm />

        {/* Footer Info */}
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.6 }}
          className="text-gray-600 text-sm text-center max-w-xs"
        >
          Connecting emergency responders and volunteers for faster, coordinated response.
        </motion.p>
      </div>
    </div>
  )
}
