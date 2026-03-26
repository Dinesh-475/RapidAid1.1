'use client'

import { useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { DispatchLoading } from '@/components/emergency/dispatch-loading'
import { StepActiveIncident } from '@/components/emergency/step-active-incident'
import { SosButton } from '@/components/emergency/sos-button'

type Step = 'sos' | 'dispatch' | 'incident'

interface LocationData {
  lat: number
  lng: number
  address: string
}

interface InjuryData {
  injuryType: string
  description: string
  symptoms: string[]
}

export default function EmergencyPage() {
  const [currentStep, setCurrentStep] = useState<Step>('sos')
  const [locationData, setLocationData] = useState<LocationData | null>(null)
  const [injuryData, setInjuryData] = useState<InjuryData | null>(null)
  const [isCapturing, setIsCapturing] = useState(false)

  const mockPredictInjury = useMemo(() => {
    const map: Array<InjuryData> = [
      {
        injuryType: 'heart_attack',
        description: 'Chest pain and possible cardiac distress',
        symptoms: ['chest_pain', 'not_responding'],
      },
      {
        injuryType: 'road_accident',
        description: 'Vehicle collision with trauma signs',
        symptoms: ['heavy_bleeding', 'unconscious'],
      },
      {
        injuryType: 'burns',
        description: 'Thermal injury with visible burns',
        symptoms: ['burns_visible'],
      },
      {
        injuryType: 'fall_injury',
        description: 'Fall with suspected fractures or shock',
        symptoms: ['broken_bones'],
      },
      {
        injuryType: 'choking',
        description: 'Possible airway obstruction',
        symptoms: ['breathing_difficulty'],
      },
      {
        injuryType: 'stroke',
        description: 'Sudden neurological symptoms',
        symptoms: ['seizure'],
      },
      {
        injuryType: 'drowning',
        description: 'Submersion injury with breathing difficulty',
        symptoms: ['breathing_difficulty', 'not_responding'],
      },
      {
        injuryType: 'other',
        description: 'Unspecified emergency',
        symptoms: [],
      },
    ]
    return () => map[Math.floor(Math.random() * map.length)]
  }, [])

  const handleSOS = async () => {
    if (isCapturing) return
    setIsCapturing(true)
    try {
      const getPosition = () =>
        new Promise<GeolocationPosition>((resolve, reject) => {
          if (!('geolocation' in navigator)) return reject(new Error('No geolocation'))
          navigator.geolocation.getCurrentPosition(resolve, reject, {
            enableHighAccuracy: true,
            timeout: 5000,
            maximumAge: 0,
          })
        })

      const pos = await getPosition()
      const lat = pos.coords.latitude
      const lng = pos.coords.longitude
      setLocationData({
        lat,
        lng,
        address: `${lat.toFixed(4)}, ${lng.toFixed(4)}`,
      })
      setInjuryData(mockPredictInjury())
      setCurrentStep('dispatch')
    } catch {
      // Fallback coords for hackathon demo
      setLocationData({
        lat: 12.9716,
        lng: 77.5946,
        address: 'Demo location (fallback coordinates)',
      })
      setInjuryData(mockPredictInjury())
      setCurrentStep('dispatch')
    } finally {
      setIsCapturing(false)
    }
  }

  const handleLoadingComplete = () => {
    setCurrentStep('incident')
  }

  return (
    <div className="min-h-screen bg-black overflow-hidden">
      {/* Ambient red ops glow */}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(255,45,45,0.08),transparent_55%)]" />

      <AnimatePresence mode="wait">
        {currentStep === 'sos' && (
          <motion.div
            key="sos"
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -18 }}
            transition={{ duration: 0.35 }}
          >
            <SosButton onTrigger={handleSOS} disabled={isCapturing} />
          </motion.div>
        )}

        {currentStep === 'dispatch' && (
          <motion.div
            key="dispatch"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.35 }}
          >
            <div className="min-h-screen">
              <SosButton onTrigger={handleSOS} disabled />
            </div>
            <DispatchLoading onComplete={handleLoadingComplete} />
          </motion.div>
        )}

        {currentStep === 'incident' && locationData && injuryData && (
          <motion.div
            key="incident"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            transition={{ duration: 0.35 }}
          >
            <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
              <StepActiveIncident location={locationData} injuryDetails={injuryData} />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
