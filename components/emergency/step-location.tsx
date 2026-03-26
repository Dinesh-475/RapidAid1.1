'use client'

import { motion } from 'framer-motion'
import { useState, useEffect } from 'react'
import { MapPin, Loader, AlertCircle } from 'lucide-react'

interface StepLocationProps {
  onNext: (data: { lat: number; lng: number; phone: string; address: string }) => void
}

export function StepLocation({ onNext }: StepLocationProps) {
  const [status, setStatus] = useState<'loading' | 'success' | 'error'>('loading')
  const [address, setAddress] = useState('')
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null)
  const [phone, setPhone] = useState('')
  const [manualMode, setManualMode] = useState(false)

  useEffect(() => {
    // Simulate location detection
    const timer = setTimeout(() => {
      if ('geolocation' in navigator) {
        navigator.geolocation.getCurrentPosition(
          (position) => {
            const { latitude, longitude } = position.coords
            setCoords({ lat: latitude, lng: longitude })
            // Simulate address from coords
            setAddress(`${latitude.toFixed(4)}, ${longitude.toFixed(4)}`)
            setStatus('success')
          },
          () => {
            setStatus('error')
            setManualMode(true)
          }
        )
      }
    }, 1500)

    return () => clearTimeout(timer)
  }, [])

  const handleNext = () => {
    if (!coords || !phone) return
    onNext({
      lat: coords.lat,
      lng: coords.lng,
      phone,
      address,
    })
  }

  return (
    <div className="space-y-8">
      {/* Loading State */}
      {status === 'loading' && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="flex flex-col items-center justify-center py-20 space-y-6"
        >
          <motion.div animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 2 }}>
            <motion.div
              animate={{ scale: [1, 1.2, 1] }}
              transition={{ repeat: Infinity, duration: 2 }}
              className="relative w-20 h-20"
            >
              <div className="absolute inset-0 border-2 border-transparent border-t-red-primary border-r-red-primary rounded-full animate-spin" />
              <div className="absolute inset-2 border-2 border-transparent border-b-red-primary border-l-red-primary rounded-full" style={{ animation: 'spin 3s linear reverse infinite' }} />
              <div className="absolute inset-0 flex items-center justify-center">
                <MapPin className="w-8 h-8 text-red-primary" />
              </div>
            </motion.div>
          </motion.div>
          <h2 className="font-syne font-800 text-2xl text-white">Detecting your location...</h2>
          <p className="font-dm-sans text-gray-400">This takes about 2 seconds</p>
        </motion.div>
      )}

      {/* Success State */}
      {status === 'success' && coords && !manualMode && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="space-y-6"
        >
          <div>
            <h2 className="font-syne font-700 text-3xl text-white mb-2">Your Emergency Location</h2>
            <p className="font-dm-sans text-gray-400">Confirm or update your location details</p>
          </div>

          {/* Address Card */}
          <motion.div
            initial={{ scale: 0.95 }}
            animate={{ scale: 1 }}
            className="card-base p-6 border-l-4 border-l-green-safe"
          >
            <div className="flex items-start gap-4">
              <MapPin className="w-6 h-6 text-green-safe flex-shrink-0 mt-1" />
              <div>
                <p className="font-dm-sans font-600 text-white mb-1">Detected Address</p>
                <p className="font-dm-sans text-gray-400">{address}</p>
              </div>
            </div>
          </motion.div>

          {/* Map Placeholder */}
          <div className="w-full h-40 bg-bg-card rounded-2xl border border-[rgba(255,255,255,0.07)] flex items-center justify-center">
            <div className="text-center">
              <MapPin className="w-8 h-8 text-gray-600 mx-auto mb-2" />
              <p className="font-dm-sans text-sm text-gray-400">Map View</p>
            </div>
          </div>

          {/* Phone Input */}
          <div>
            <label className="block font-dm-sans font-600 text-white mb-2">Your phone number</label>
            <input
              type="tel"
              placeholder="10-digit mobile number"
              value={phone}
              onChange={(e) => setPhone(e.target.value.slice(0, 10))}
              autoFocus
              className="w-full px-4 py-4 bg-bg-elevated border border-[rgba(255,255,255,0.07)] text-white rounded-xl font-dm-sans placeholder-gray-600 focus:border-red-primary focus:ring-2 focus:ring-red-primary/30 outline-none transition-all"
            />
          </div>

          {/* Button */}
          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={handleNext}
            disabled={!phone || phone.length < 10}
            className="w-full px-6 py-4 bg-red-primary text-white font-syne font-700 rounded-xl disabled:opacity-50 disabled:cursor-not-allowed hover:shadow-red-glow transition-all"
          >
            CONFIRM LOCATION →
          </motion.button>
        </motion.div>
      )}

      {/* Error State */}
      {(status === 'error' || manualMode) && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="space-y-6"
        >
          <div className="card-base p-4 border-l-4 border-l-orange-warning flex gap-3">
            <AlertCircle className="w-5 h-5 text-orange-warning flex-shrink-0 mt-0.5" />
            <p className="font-dm-sans text-orange-warning">Location access denied — please enter manually</p>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block font-dm-sans font-600 text-white mb-2">Latitude</label>
              <input
                type="number"
                placeholder="E.g., 12.9716"
                defaultValue={coords?.lat || ''}
                onChange={(e) => setCoords({ ...coords!, lat: parseFloat(e.target.value) })}
                className="w-full px-4 py-3 bg-bg-elevated border border-[rgba(255,255,255,0.07)] text-white rounded-xl font-dm-sans placeholder-gray-600 focus:border-red-primary outline-none"
              />
            </div>
            <div>
              <label className="block font-dm-sans font-600 text-white mb-2">Longitude</label>
              <input
                type="number"
                placeholder="E.g., 77.5946"
                defaultValue={coords?.lng || ''}
                onChange={(e) => setCoords({ ...coords!, lng: parseFloat(e.target.value) })}
                className="w-full px-4 py-3 bg-bg-elevated border border-[rgba(255,255,255,0.07)] text-white rounded-xl font-dm-sans placeholder-gray-600 focus:border-red-primary outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block font-dm-sans font-600 text-white mb-2">Your phone number</label>
            <input
              type="tel"
              placeholder="10-digit mobile number"
              value={phone}
              onChange={(e) => setPhone(e.target.value.slice(0, 10))}
              autoFocus
              className="w-full px-4 py-3 bg-bg-elevated border border-[rgba(255,255,255,0.07)] text-white rounded-xl font-dm-sans placeholder-gray-600 focus:border-red-primary outline-none"
            />
          </div>

          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={handleNext}
            disabled={!coords || !phone || phone.length < 10}
            className="w-full px-6 py-4 bg-red-primary text-white font-syne font-700 rounded-xl disabled:opacity-50 disabled:cursor-not-allowed hover:shadow-red-glow transition-all"
          >
            CONFIRM LOCATION →
          </motion.button>
        </motion.div>
      )}
    </div>
  )
}
