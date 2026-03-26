'use client'

import { motion } from 'framer-motion'
import { AlertCircle, CheckCircle2, Clock, MapPin } from 'lucide-react'

export interface TimelineEvent {
  id: string
  type: 'incident' | 'response' | 'completion' | 'alert'
  title: string
  description: string
  timestamp: string
  location?: string
  status?: 'pending' | 'active' | 'completed'
}

interface ActivityTimelineProps {
  events: TimelineEvent[]
  isLoading?: boolean
}

const typeIcons = {
  incident: AlertCircle,
  response: CheckCircle2,
  completion: CheckCircle2,
  alert: AlertCircle,
}

const typeColors = {
  incident: 'text-black bg-gray-100',
  response: 'text-black bg-gray-100',
  completion: 'text-black bg-gray-100',
  alert: 'text-black bg-gray-100',
}

export function ActivityTimeline({ events, isLoading }: ActivityTimelineProps) {
  if (isLoading) {
    return (
      <div className="space-y-4">
        {[1, 2, 3].map((i) => (
          <motion.div
            key={i}
            animate={{ opacity: [0.5, 1, 0.5] }}
            transition={{ duration: 2, repeat: Infinity }}
            className="bg-white/5 rounded-lg p-4 h-20"
          />
        ))}
      </div>
    )
  }

  if (events.length === 0) {
    return (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="text-center py-12 text-white/40"
      >
        <Clock className="w-12 h-12 mx-auto mb-4 opacity-20" />
        <p>No activity yet</p>
      </motion.div>
    )
  }

  return (
    <div className="space-y-4">
      {events.map((event, index) => {
        const Icon = typeIcons[event.type]

        return (
          <motion.div
            key={event.id}
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: index * 0.1, duration: 0.4 }}
            whileHover={{ x: 5, scale: 1.01 }}
            className="bg-white/5 border border-white/10 rounded-lg p-4 hover:border-white/20 transition-colors"
          >
            <div className="flex gap-4">
              {/* Timeline Dot */}
              <div className="flex flex-col items-center">
                <motion.div
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{ delay: index * 0.1 + 0.2, type: 'spring' }}
                  className={`rounded-full p-2 ${typeColors[event.type]}`}
                >
                  <Icon className="w-5 h-5" />
                </motion.div>
                {index < events.length - 1 && <div className="w-1 h-12 bg-white/10 mt-2" />}
              </div>

              {/* Content */}
              <div className="flex-1 pt-1">
                <div className="flex items-start justify-between mb-2">
                  <div>
                    <h3 className="text-white font-semibold">{event.title}</h3>
                    <p className="text-white/60 text-sm mt-1">{event.description}</p>
                  </div>
                  {event.status && (
                    <motion.span
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      className={`text-xs px-2 py-1 rounded-full whitespace-nowrap ml-2 ${
                        event.status === 'pending'
                          ? 'bg-yellow-500/20 text-yellow-400'
                          : event.status === 'active'
                          ? 'bg-blue-bright/20 text-blue-bright animate-pulse'
                          : 'bg-green-safe/20 text-green-safe'
                      }`}
                    >
                      {event.status.charAt(0).toUpperCase() + event.status.slice(1)}
                    </motion.span>
                  )}
                </div>

                <div className="flex items-center gap-4 text-xs text-white/40">
                  <span>{event.timestamp}</span>
                  {event.location && (
                    <div className="flex items-center gap-1">
                      <MapPin className="w-3 h-3" />
                      {event.location}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </motion.div>
        )
      })}
    </div>
  )
}
