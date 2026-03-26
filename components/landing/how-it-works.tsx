'use client'

import { motion } from 'framer-motion'
import { useInView } from 'framer-motion'
import { useRef } from 'react'
import {
  Ambulance,
  Car,
  Mic,
  Building2,
  MapPin,
  Brain,
  FileText,
  Shield,
  Trophy,
} from 'lucide-react'

const cards = [
  {
    icon: Ambulance,
    number: '01',
    title: 'Nearest Volunteers Dispatched',
    description: 'Trained doctors, nurses, and NCC cadets within 10km are alerted instantly',
  },
  {
    icon: Car,
    number: '02',
    title: 'Transport Arranged',
    description: 'If no ambulance exists nearby, a verified volunteer driver is booked',
  },
  {
    icon: Mic,
    number: '03',
    title: 'Voice First Aid Begins',
    description: 'Step-by-step instructions in your language guide you until help arrives',
  },
  {
    icon: Building2,
    number: '04',
    title: 'Hospital Pre-Alerted',
    description: 'The ER is notified with injury type, severity score, and ETA',
  },
  {
    icon: MapPin,
    number: '05',
    title: 'Live Tracking',
    description: 'Watch the volunteer approaching on a live map, reducing panic',
  },
  {
    icon: Brain,
    number: '06',
    title: 'AI Triage Running',
    description: 'Injury severity is predicted and shared with volunteer and hospital in real time',
  },
  {
    icon: FileText,
    number: '07',
    title: 'Report Auto-Generated',
    description: 'Full incident report sent to family, hospital, and police automatically',
  },
  {
    icon: Shield,
    number: '08',
    title: 'Legal Protection Active',
    description: 'All volunteers are verified and protected under Good Samaritan Law',
  },
  {
    icon: Trophy,
    number: '09',
    title: 'Volunteer Rewarded',
    description: 'Points and badges awarded, building a motivated response community',
  },
]

export function HowItWorks() {
  const ref = useRef(null)
  const isInView = useInView(ref, { once: true, margin: '-100px' })

  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: 0.08,
      },
    },
  }

  const itemVariants = {
    hidden: { opacity: 0, y: 20 },
    visible: {
      opacity: 1,
      y: 0,
      transition: { duration: 0.6 },
    },
  }

  return (
    <section
      ref={ref}
      id="how-it-works"
      className="w-full py-20 md:py-32 bg-black border-b border-[rgba(255,255,255,0.05)]"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="text-center mb-16 space-y-4"
        >
          <h2 className="font-syne font-800 text-4xl md:text-5xl text-white">
            9 Things that happen in the next 4 minutes
          </h2>
          <p className="font-dm-sans text-gray-400 text-lg">The moment you tap Emergency</p>
        </motion.div>

        {/* Cards Grid */}
        <motion.div
          variants={containerVariants}
          initial="hidden"
          animate={isInView ? 'visible' : 'hidden'}
          className="grid grid-cols-1 md:grid-cols-3 gap-6"
        >
          {cards.map((card, index) => {
            const Icon = card.icon
            return (
              <motion.div
                key={index}
                variants={itemVariants}
                className="card-base group cursor-pointer overflow-hidden hover:border-red-primary/40 hover:scale-105 transition-all duration-300"
              >
                {/* Background Number */}
                <div className="absolute top-4 right-4 font-jetbrains-mono text-6xl opacity-10 text-red-primary select-none">
                  {card.number}
                </div>

                <div className="relative p-6 space-y-4">
                  {/* Icon */}
                  <div className="w-12 h-12 rounded-lg bg-red-primary/20 flex items-center justify-center">
                    <Icon className="w-6 h-6 text-red-bright" />
                  </div>

                  {/* Title */}
                  <h3 className="font-dm-sans font-600 text-lg text-white">{card.title}</h3>

                  {/* Description */}
                  <p className="font-dm-sans text-sm text-gray-400 leading-relaxed">{card.description}</p>
                </div>
              </motion.div>
            )
          })}
        </motion.div>
      </div>
    </section>
  )
}
