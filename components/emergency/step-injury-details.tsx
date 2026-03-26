'use client'

import { motion } from 'framer-motion'
import { useState } from 'react'
import { AlertCircle, Car, HeartPulse, Brain, PersonStanding, Flame, Wind, Waves, HelpCircle, Droplets, UserX, LungS as Lungs, HeartCrack, Bone, Activity, Thermometer, MessageCircleOff } from 'lucide-react'

interface StepInjuryDetailsProps {
  onNext: (data: {
    injuryType: string
    description: string
    symptoms: string[]
  }) => void
  onLoading?: (isLoading: boolean) => void
}

const injuryTypes = [
  { icon: Car, label: 'Road Accident', value: 'road_accident' },
  { icon: HeartPulse, label: 'Heart Attack', value: 'heart_attack' },
  { icon: Brain, label: 'Stroke', value: 'stroke' },
  { icon: PersonStanding, label: 'Fall Injury', value: 'fall_injury' },
  { icon: Flame, label: 'Burns', value: 'burns' },
  { icon: Wind, label: 'Choking', value: 'choking' },
  { icon: Waves, label: 'Drowning', value: 'drowning' },
  { icon: HelpCircle, label: 'Other', value: 'other' },
]

const symptoms = [
  { icon: Droplets, label: 'Heavy Bleeding', value: 'heavy_bleeding' },
  { icon: UserX, label: 'Unconscious', value: 'unconscious' },
  { icon: Wind, label: 'Breathing Difficulty', value: 'breathing_difficulty' },
  { icon: HeartCrack, label: 'Chest Pain', value: 'chest_pain' },
  { icon: Bone, label: 'Broken Bones', value: 'broken_bones' },
  { icon: Activity, label: 'Seizure', value: 'seizure' },
  { icon: Thermometer, label: 'Burns Visible', value: 'burns_visible' },
  { icon: MessageCircleOff, label: 'Not Responding', value: 'not_responding' },
]

export function StepInjuryDetails({ onNext, onLoading }: StepInjuryDetailsProps) {
  const [selectedInjury, setSelectedInjury] = useState<string>('')
  const [description, setDescription] = useState('')
  const [selectedSymptoms, setSelectedSymptoms] = useState<string[]>([])
  const [isLoading, setIsLoading] = useState(false)

  const toggleSymptom = (symptomValue: string) => {
    setSelectedSymptoms((prev) =>
      prev.includes(symptomValue) ? prev.filter((s) => s !== symptomValue) : [...prev, symptomValue]
    )
  }

  const handleSend = async () => {
    if (!selectedInjury || !description) return

    setIsLoading(true)
    onLoading?.(true)

    // Simulate dispatch processing
    await new Promise((resolve) => setTimeout(resolve, 3000))

    onNext({
      injuryType: selectedInjury,
      description,
      symptoms: selectedSymptoms,
    })
  }

  return (
    <div className="space-y-8">
      <div>
        <h2 className="font-syne font-800 text-3xl text-white mb-2">What happened?</h2>
        <p className="font-dm-sans text-gray-400">Tap the type of emergency</p>
      </div>

      {/* Injury Type Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {injuryTypes.map((injury) => (
          <motion.button
            key={injury.value}
            onClick={() => setSelectedInjury(injury.value)}
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            className={`p-4 rounded-2xl transition-all border ${
              selectedInjury === injury.value
                ? 'bg-red-primary/20 border-red-primary text-white'
                : 'bg-bg-elevated border-[rgba(255,255,255,0.07)] text-gray-300 hover:border-red-primary/40'
            }`}
          >
            <div className="mb-2 flex items-center justify-center">
              <injury.icon className={`w-8 h-8 ${selectedInjury === injury.value ? 'text-white' : 'text-gray-400'}`} strokeWidth={1.5} />
            </div>
            <p className="font-dm-sans font-600 text-sm">{injury.label}</p>
          </motion.button>
        ))}
      </div>

      {/* Description */}
      <div>
        <label className="block font-dm-sans font-600 text-white mb-2">Describe briefly what happened</label>
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="E.g., Two-wheeler accident, patient fell from bike..."
          className="w-full px-4 py-3 bg-bg-elevated border border-[rgba(255,255,255,0.07)] text-white rounded-xl font-dm-sans placeholder-gray-600 focus:border-red-primary focus:ring-2 focus:ring-red-primary/30 outline-none resize-none min-h-24"
        />
      </div>

      {/* Symptoms */}
      <div>
        <label className="block font-dm-sans font-600 text-white mb-3 uppercase text-xs tracking-wider">
          What symptoms are visible?
        </label>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
          {symptoms.map((symptom) => {
            const isSelected = selectedSymptoms.includes(symptom.value)
            return (
              <motion.button
                key={symptom.value}
                onClick={() => toggleSymptom(symptom.value)}
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                className={`px-3 py-2 rounded-full transition-all text-sm font-dm-sans font-500 ${
                  isSelected
                    ? 'bg-red-primary text-white'
                    : 'bg-bg-elevated border border-[rgba(255,255,255,0.07)] text-gray-300 hover:border-red-primary/40'
                }`}
              >
                <symptom.icon className="w-4 h-4 inline-block mr-1" strokeWidth={1.5} />
                {symptom.label}
              </motion.button>
            )
          })}
        </div>
      </div>

      {/* Warning */}
      {!selectedInjury && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="flex gap-3 p-4 rounded-lg bg-orange-warning/10 border border-orange-warning/30"
        >
          <AlertCircle className="w-5 h-5 text-orange-warning flex-shrink-0 mt-0.5" />
          <p className="font-dm-sans text-sm text-orange-warning">Please select an injury type to continue</p>
        </motion.div>
      )}

      {/* Send Button */}
      <motion.button
        whileHover={{ scale: 1.02 }}
        whileTap={{ scale: 0.98 }}
        onClick={handleSend}
        disabled={!selectedInjury || !description || isLoading}
        className="w-full px-6 py-4 bg-red-primary text-white font-syne font-800 rounded-xl disabled:opacity-50 disabled:cursor-not-allowed hover:shadow-red-glow transition-all uppercase text-lg shadow-red-glow-lg"
      >
        {isLoading ? 'Processing...' : 'SEND EMERGENCY ALERT'}
      </motion.button>
    </div>
  )
}
