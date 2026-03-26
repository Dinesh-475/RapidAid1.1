'use client'

import { motion } from 'framer-motion'
import { Lock, Ambulance, Zap, Heart, Shield, Award, Gauge, Moon, Building2, Trophy } from 'lucide-react'

const badges = [
  { icon: Ambulance, name: 'First Responder', description: 'Completed your first emergency response', earned: false },
  { icon: Zap, name: 'Quick Draw', description: 'Responded within 2 minutes of alert', earned: false },
  { icon: Heart, name: 'Life Saver', description: 'Completed 10 emergency responses', earned: false, progress: '0/10' },
  { icon: Shield, name: 'Guardian', description: 'Completed 25 emergency responses', earned: false, progress: '0/25' },
  { icon: Award, name: 'Golden Guardian', description: 'Completed 50 emergency responses', earned: false, progress: '0/50' },
  { icon: Gauge, name: 'Speed Demon', description: 'Maintained average ETA under 5 minutes', earned: false },
  { icon: Moon, name: 'Night Owl', description: 'Responded to an emergency after midnight', earned: false },
  { icon: Building2, name: 'City Hero', description: 'Completed 5 successful responses in one week', earned: false },
  { icon: Trophy, name: 'Unstoppable', description: 'Completed 100 emergency responses', earned: false, progress: '0/100' },
]

export function BadgesTab() {
  const earnedCount = badges.filter((b) => b.earned).length
  const totalPoints = 0

  return (
    <div className="space-y-8">
      {/* Header with Points */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="font-syne font-700 text-2xl text-white">Your Achievements</h2>
          <p className="font-dm-sans text-sm text-gray-400 mt-1">
            {earnedCount} of {badges.length} badges earned
          </p>
        </div>
        <div className="text-right">
          <p className="font-jetbrains-mono font-600 text-red-bright text-2xl">{totalPoints}</p>
          <p className="font-dm-sans text-xs text-gray-400">Total Points</p>
        </div>
      </div>

      {/* Points Chart Placeholder */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="card-base p-6 h-32 flex items-center justify-center"
      >
        <div className="text-center">
          <p className="font-dm-sans text-gray-400 text-sm">No responses yet — your points will appear here.</p>
        </div>
      </motion.div>

      {/* Badge Grid */}
      <motion.div layout className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {badges.map((badge, i) => (
          <motion.div
            key={i}
            layout
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: i * 0.05 }}
            className={`p-4 text-center space-y-3 group relative overflow-hidden transition-all rounded-2xl ${
              badge.earned
                ? 'badge-3d hover:border-[rgba(184,134,11,0.5)]'
                : 'card-base opacity-60 hover:opacity-75'
            }`}
          >
            {/* Subtle metallic shimmer for earned */}
            {badge.earned && (
              <div className="absolute inset-0 bg-gradient-to-r from-transparent via-[#D4AF37]/10 to-transparent group-hover:translate-x-full transition-transform duration-700" />
            )}

            {/* Content */}
            <div className="relative z-10">
              <div className={`mb-2 flex items-center justify-center transition-transform group-hover:scale-110 ${badge.earned ? 'badge-icon-gold-container' : ''}`}>
                <badge.icon 
                  className={`w-12 h-12 ${badge.earned ? 'badge-icon-gold' : 'badge-icon-locked'}`} 
                  strokeWidth={1.5} 
                />
              </div>

              {/* Lock Icon */}
              {!badge.earned && (
                <div className="absolute top-2 right-2 bg-gray-600 rounded-full p-1">
                  <Lock className="w-3 h-3 text-white" />
                </div>
              )}

              <h3 className="font-dm-sans font-600 text-white text-sm">{badge.name}</h3>
              <p className="font-dm-sans text-xs text-gray-400 line-clamp-2">{badge.description}</p>

              {/* Status Badge */}
              <div
                className={`mt-3 inline-block px-3 py-1 rounded text-xs font-dm-sans font-600 ${
                  badge.earned
                    ? 'bg-gradient-to-r from-[#8B6914] via-[#B8860B] to-[#8B6914] text-white'
                    : 'bg-gray-600 text-gray-200'
                }`}
              >
                {badge.earned ? 'EARNED' : badge.progress ? badge.progress : 'LOCKED'}
              </div>
            </div>
          </motion.div>
        ))}
      </motion.div>
    </div>
  )
}
