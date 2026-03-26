'use client'

import { motion } from 'framer-motion'
import { CheckCircle2 } from 'lucide-react'
import { useState, useEffect } from 'react'

const scenarios = [
  {
    injuryType: 'Road Accident',
    severity: 8,
    category: 'CRITICAL',
    steps: ['Move to safe location', 'Check for pulse', 'Start CPR if needed', 'Wait for ambulance', 'Monitor vitals'],
  },
  {
    injuryType: 'Heart Attack',
    severity: 9,
    category: 'CRITICAL',
    steps: ['Sit down immediately', 'Chew aspirin', 'Call emergency services', 'Loosen tight clothing', 'Rest until help arrives'],
  },
  {
    injuryType: 'Fall Injury',
    severity: 5,
    category: 'MODERATE',
    steps: ['Do not move injured person', 'Check responsiveness', 'Stabilize neck if needed', 'Apply ice to swelling', 'Wait for assistance'],
  },
]

export function SeverityDemo() {
  const [currentScenario, setCurrentScenario] = useState(0)
  const [visibleSteps, setVisibleSteps] = useState(0)

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentScenario((prev) => (prev + 1) % scenarios.length)
      setVisibleSteps(0)
    }, 10000)

    return () => clearInterval(timer)
  }, [])

  useEffect(() => {
    if (visibleSteps < scenarios[currentScenario].steps.length) {
      const timer = setTimeout(() => setVisibleSteps((prev) => prev + 1), 600)
      return () => clearTimeout(timer)
    }
  }, [visibleSteps, currentScenario])

  const scenario = scenarios[currentScenario]
  const categoryColor = scenario.severity >= 8 ? 'text-red-bright' : scenario.severity >= 5 ? 'text-orange-warning' : 'text-yellow-caution'
  const severityColor = scenario.severity >= 8 ? 'bg-red-primary' : scenario.severity >= 5 ? 'bg-orange-warning' : 'bg-yellow-caution'

  return (
    <section className="w-full py-20 md:py-32 bg-[#0D0D0D] border-b border-[rgba(255,255,255,0.05)]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="text-center mb-16 space-y-2"
        >
          <h2 className="font-syne font-800 text-4xl md:text-5xl text-white">AI Triage — Real Time Severity Prediction</h2>
        </motion.div>

        {/* Demo Container */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
          {/* Left - Form Mockup */}
          <motion.div
            key={`form-${currentScenario}`}
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.6 }}
            className="card-base p-6 space-y-4"
          >
            <h3 className="font-dm-sans font-600 text-white">Emergency Details</h3>

            {/* Injury Type */}
            <div className="space-y-2">
              <label className="font-dm-sans text-sm text-gray-400">Injury Type</label>
              <div className="p-3 bg-bg-subtle rounded-lg border border-[rgba(255,255,255,0.07)]">
                <p className="font-dm-sans text-white">{scenario.injuryType}</p>
              </div>
            </div>

            {/* Symptoms Checklist */}
            <div className="space-y-2">
              <label className="font-dm-sans text-sm text-gray-400 uppercase tracking-wider">Visible Symptoms</label>
              <div className="space-y-2">
                {['Heavy Bleeding', 'Unconscious', 'Difficulty Breathing', 'Chest Pain'].map((symptom, i) => (
                  <motion.div
                    key={symptom}
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: i * 0.15 }}
                    className="flex items-center gap-2 p-2 rounded bg-red-primary/10 border border-red-primary/20"
                  >
                    <div className="w-4 h-4 rounded bg-red-primary flex items-center justify-center">
                      <span className="text-xs text-white">✓</span>
                    </div>
                    <span className="font-dm-sans text-sm text-white">{symptom}</span>
                  </motion.div>
                ))}
              </div>
            </div>
          </motion.div>

          {/* Right - Result Card */}
          <motion.div
            key={`result-${currentScenario}`}
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.6 }}
            className="card-base p-8 space-y-6"
          >
            {/* Severity Score */}
            <motion.div
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ delay: 0.3, type: 'spring' }}
              className="text-center space-y-2"
            >
              <div className={`font-jetbrains-mono font-500 text-6xl ${categoryColor}`}>
                {scenario.severity}/10
              </div>
              <div className={`font-dm-sans font-600 uppercase tracking-wider text-lg ${categoryColor} animate-pulse`}>
                {scenario.category}
              </div>
            </motion.div>

            {/* Severity Bar */}
            <div className="space-y-2">
              <div className="h-2 bg-bg-subtle rounded-full overflow-hidden">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${(scenario.severity / 10) * 100}%` }}
                  transition={{ delay: 0.4, duration: 0.8 }}
                  className={`h-full ${severityColor}`}
                />
              </div>
            </div>

            {/* First Aid Steps */}
            <div className="space-y-3">
              <h4 className="font-dm-sans font-600 text-white">Recommended Steps:</h4>
              <div className="space-y-2">
                {scenario.steps.map((step, i) => (
                  <motion.div
                    key={step}
                    initial={{ opacity: 0, y: 10 }}
                    animate={visibleSteps > i ? { opacity: 1, y: 0 } : { opacity: 0, y: 10 }}
                    transition={{ duration: 0.4 }}
                    className="flex items-start gap-3 p-2"
                  >
                    <div className="mt-1">
                      {visibleSteps > i ? (
                        <CheckCircle2 className="w-5 h-5 text-green-safe flex-shrink-0" />
                      ) : (
                        <div className="w-5 h-5 rounded-full border border-gray-600 flex-shrink-0" />
                      )}
                    </div>
                    <span className="font-dm-sans text-sm text-gray-300">{step}</span>
                  </motion.div>
                ))}
              </div>
            </div>

            {/* Hospital Prep */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={visibleSteps >= scenario.steps.length ? { opacity: 1 } : { opacity: 0 }}
              className="p-3 bg-green-safe/10 border border-green-safe/30 rounded-lg"
            >
              <p className="font-dm-sans text-sm text-green-safe">
                Hospital is preparing for incoming critical patient. ER staff notified.
              </p>
            </motion.div>
          </motion.div>
        </div>

        {/* Scenario Indicators */}
        <motion.div className="flex justify-center gap-2 mt-12">
          {scenarios.map((_, i) => (
            <button
              key={i}
              onClick={() => {
                setCurrentScenario(i)
                setVisibleSteps(0)
              }}
              className={`h-2 rounded-full transition-all ${
                i === currentScenario ? 'w-8 bg-red-primary' : 'w-2 bg-gray-600 hover:bg-gray-500'
              }`}
            />
          ))}
        </motion.div>
      </div>
    </section>
  )
}
