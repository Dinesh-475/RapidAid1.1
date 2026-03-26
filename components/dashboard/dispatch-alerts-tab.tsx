'use client'

import { motion } from 'framer-motion'
import { useEffect, useMemo, useState } from 'react'
import { CheckCircle2, Timer, AlertTriangle, X } from 'lucide-react'

interface Alert {
  id: string
  severity: 'critical' | 'serious' | 'moderate'
  type: string
  distance: number
  address: string
  countdown: number // accept window in seconds (spec: 10s)
}

export function DispatchAlertsTab({
  onIncomingAlert,
}: {
  onIncomingAlert?: () => void
}) {
  const [alerts, setAlerts] = useState<Alert[]>([])
  const [acceptedPulseId, setAcceptedPulseId] = useState<string | null>(null)

  const injuryTypes = useMemo(
    () => [
      { type: 'Heart Attack' },
      { type: 'Road Accident' },
      { type: 'Stroke' },
      { type: 'Burns' },
      { type: 'Fall Injury' },
      { type: 'Choking' },
      { type: 'Drowning' },
    ],
    [],
  )

  const getSeverityColor = (severity: Alert['severity']) => {
    switch (severity) {
      case 'critical':
        return 'bg-red-primary'
      case 'serious':
        return 'bg-orange-warning'
      case 'moderate':
        return 'bg-yellow-caution'
      default:
        return 'bg-gray-600'
    }
  }

  const getSeverityLabel = (severity: Alert['severity']) =>
    severity === 'critical' ? 'CRITICAL' : severity === 'serious' ? 'SERIOUS' : 'MODERATE'

  const createMockAlert = (): Alert => {
    const t = injuryTypes[Math.floor(Math.random() * injuryTypes.length)]
    const severityRoll = Math.random()
    const severity: Alert['severity'] =
      severityRoll < 0.22 ? 'critical' : severityRoll < 0.62 ? 'serious' : 'moderate'

    return {
      id: crypto.randomUUID(),
      severity,
      type: t.type,
      distance: 1.2 + Math.random() * 8.5,
      address: `Sector ${Math.floor(10 + Math.random() * 80)}`,
      countdown: 10,
    }
  }

  const handleAccept = (id: string) => {
    setAcceptedPulseId(id)
    setAlerts((prev) => prev.filter((a) => a.id !== id))
    setTimeout(() => setAcceptedPulseId((prev) => (prev === id ? null : prev)), 900)
  }

  const handleSkip = (id: string) => {
    setAlerts((prev) => prev.filter((a) => a.id !== id))
  }

  // Incoming realtime alerts
  useEffect(() => {
    const t = setInterval(() => {
      setAlerts((prev) => {
        if (prev.length >= 3) return prev
        const next = createMockAlert()
        onIncomingAlert?.()
        return [next, ...prev].slice(0, 3)
      })
    }, 6500)
    return () => clearInterval(t)
  }, [injuryTypes, onIncomingAlert])

  // Countdown timer (10s -> 0)
  useEffect(() => {
    const t = setInterval(() => {
      setAlerts((prev) =>
        prev
          .map((a) => ({ ...a, countdown: Math.max(0, a.countdown - 1) }))
          .filter((a) => a.countdown > 0),
      )
    }, 1000)
    return () => clearInterval(t)
  }, [])

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between mb-6">
        <h2 className="font-syne font-700 text-2xl text-white">Real-Time Dispatch</h2>
        <motion.div
          animate={{ scale: [1, 1.2, 1] }}
          transition={{ repeat: Infinity, duration: 1 }}
          className="w-3 h-3 rounded-full bg-red-bright shadow-red-glow"
        />
      </div>

      {alerts.length === 0 ? (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="card-base p-12 text-center space-y-4"
        >
          <motion.div
            animate={{ scale: [1, 1.1, 1] }}
            transition={{ repeat: Infinity, duration: 2 }}
            className="flex justify-center"
          >
            <div className="relative w-16 h-16">
              <motion.div
                animate={{ scale: [1, 1.3, 1], opacity: [1, 0.5, 0] }}
                transition={{ repeat: Infinity, duration: 2 }}
                className="absolute inset-0 border-2 border-red-primary rounded-full"
              />
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="w-2 h-2 rounded-full bg-red-primary" />
              </div>
            </div>
          </motion.div>
          <p className="font-dm-sans text-gray-400">Scanning for emergencies nearby...</p>
        </motion.div>
      ) : (
        <motion.div layout className="space-y-3">
          {alerts.map((alert) => (
            <motion.div
              key={alert.id}
              layout
              initial={{ opacity: 0, x: 120 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, scale: 0.8 }}
              transition={{ type: 'spring', stiffness: 260, damping: 24 }}
              className="card-base overflow-hidden"
            >
              <div className={`h-1 ${getSeverityColor(alert.severity)}`} />

              <div className="p-4 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 flex-1">
                    <span className="text-2xl">
                      {alert.type === 'Heart Attack'
                        ? '💗'
                        : alert.type === 'Road Accident'
                          ? '🚗'
                          : '🤕'}
                    </span>
                    <div>
                      <h3 className="font-syne font-700 text-white text-lg">{alert.type}</h3>
                      <p className="font-jetbrains-mono font-600 text-red-bright">
                        {alert.distance.toFixed(1)} km away
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <div
                      className={`px-3 py-1 rounded-full text-xs font-dm-sans font-600 ${getSeverityColor(alert.severity)} text-white`}
                    >
                      {getSeverityLabel(alert.severity)}
                    </div>
                  </div>
                </div>

                <div className="space-y-2 text-sm">
                  <div className="flex items-center gap-2 text-gray-400 font-dm-sans">
                    <Timer className="w-4 h-4 flex-shrink-0" />
                    Accept window: <span className="text-white/80 font-600">{alert.countdown}s</span>
                  </div>
                  <div className="flex items-center gap-2 text-gray-400 font-dm-sans">
                    <AlertTriangle className="w-4 h-4 flex-shrink-0" />
                    {alert.address}
                  </div>
                </div>

                {/* Countdown Bar */}
                <div className="h-1 bg-bg-subtle rounded-full overflow-hidden">
                  <motion.div
                    animate={{ width: `${(alert.countdown / 10) * 100}%` }}
                    transition={{ duration: 0.35 }}
                    className={`h-full ${getSeverityColor(alert.severity)}`}
                  />
                </div>

                {/* Buttons */}
                <div className="flex gap-2 pt-2">
                  <motion.button
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={() => handleAccept(alert.id)}
                    className="flex-1 py-2 bg-green-safe hover:bg-green-safe/90 text-white font-dm-sans font-600 rounded-lg transition-colors flex items-center justify-center gap-1 relative overflow-hidden"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    ACCEPT
                    {acceptedPulseId === alert.id ? (
                      <motion.div
                        aria-hidden
                        className="absolute inset-0 bg-white/10"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: [0, 1, 0] }}
                        transition={{ duration: 0.7 }}
                      />
                    ) : null}
                  </motion.button>
                  <motion.button
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={() => handleSkip(alert.id)}
                    className="flex-1 py-2 border border-gray-600 text-gray-400 hover:text-white font-dm-sans font-600 rounded-lg transition-colors flex items-center justify-center gap-1"
                  >
                    <X className="w-4 h-4" />
                    SKIP
                  </motion.button>
                </div>
              </div>
            </motion.div>
          ))}
        </motion.div>
      )}
    </div>
  )
}
