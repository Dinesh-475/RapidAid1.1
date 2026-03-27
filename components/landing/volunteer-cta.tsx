'use client'

import { motion } from 'framer-motion'
import { Lock } from 'lucide-react'
import Link from 'next/link'

import { Ambulance, Zap, Heart, Shield, Award, Gauge, Moon, Building2 } from 'lucide-react'

const badges = [
  { icon: Ambulance, name: 'First Responder', condition: 'Completed your first emergency response', earned: true },
  { icon: Zap, name: 'Quick Draw', condition: 'Responded within 2 minutes of alert', earned: true },
  { icon: Heart, name: 'Life Saver', condition: 'Completed 10 emergency responses', earned: true },
  { icon: Shield, name: 'Guardian', condition: 'Completed 25 emergency responses', earned: false },
  { icon: Award, name: 'Golden Guardian', condition: 'Completed 50 emergency responses', earned: false },
  { icon: Gauge, name: 'Speed Demon', condition: 'Maintained average ETA under 5 minutes', earned: false },
  { icon: Moon, name: 'Night Owl', condition: 'Responded to an emergency after midnight', earned: false },
  { icon: Building2, name: 'City Hero', condition: 'Completed 5 successful responses in one week', earned: false },
]

export function VolunteerCTA() {
  return (
    <section id="volunteers" className="w-full py-20 md:py-32 bg-black border-b border-[rgba(255,255,255,0.05)]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
          {/* Left - CTA Content */}
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            whileInView={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.6 }}
            className="space-y-6"
          >
            <h2 className="font-syne font-800 text-4xl md:text-5xl text-white">
              Are you a doctor, nurse, or NCC cadet?
            </h2>
            <p className="font-dm-sans text-lg text-gray-400 leading-relaxed">
              Join verified volunteers saving lives in your city. You are legally protected and rewarded for
              every response.
            </p>
            <Link
              href="/register/volunteer"
              className="inline-block px-8 py-4 bg-red-primary text-white font-syne font-700 rounded-lg hover:shadow-red-glow transition-all duration-300"
            >
              Register as Volunteer →
            </Link>
          </motion.div>

          {/* Right - Badge Grid */}
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            whileInView={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.6 }}
            className="grid grid-cols-2 gap-4"
          >
            {badges.map((badge, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.05 }}
                className={`p-4 text-center space-y-3 group relative overflow-hidden rounded-2xl ${
                  badge.earned ? 'badge-3d' : 'card-base opacity-60'
                }`}
              >
                {/* Subtle metallic shimmer for earned */}
                {badge.earned && (
                  <div className="absolute inset-0 bg-gradient-to-r from-transparent via-[#D4AF37]/10 to-transparent group-hover:translate-x-full transition-transform duration-700" />
                )}

                {/* Content */}
                <div className="relative z-10">
                  <div className={`mb-2 flex items-center justify-center ${badge.earned ? 'badge-icon-gold-container' : ''}`}>
                    <badge.icon 
                      className={`w-10 h-10 ${badge.earned ? 'badge-icon-gold' : 'badge-icon-locked'}`} 
                      strokeWidth={1.5} 
                    />
                  </div>
                  <h3 className="font-dm-sans font-600 text-white text-sm">{badge.name}</h3>
                  <p className="font-dm-sans text-xs text-gray-400">{badge.condition}</p>

                  {/* Status Badge */}
                  <div
                    className={`mt-2 inline-block px-2 py-1 rounded text-xs font-dm-sans font-600 ${
                      badge.earned ? 'bg-gradient-to-r from-[#8B6914] via-[#B8860B] to-[#8B6914] text-white' : 'bg-gray-600 text-gray-300 flex items-center gap-1'
                    }`}
                  >
                    {badge.earned ? 'EARNED' : <><Lock className="w-3 h-3" /> LOCKED</>}
                  </div>
                </div>
              </motion.div>
            ))}
          </motion.div>
        </div>
      </div>
    </section>
  )
}
