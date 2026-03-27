'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { DispatchLoading } from '@/components/emergency/dispatch-loading'
import { SosButton } from '@/components/emergency/sos-button'
import { StepActiveIncident } from '@/components/emergency/step-active-incident'
import { toast } from '@/components/ui/use-toast'
import { getAccessToken } from '@/lib/auth'
import {
  buildInjuryDetailsFromTriage,
  buildTriagePayload,
  createInitialTriageFormState,
} from '@/lib/triage'
import type { SelectedHospitalSnapshot, TriageFormState } from '@/types/triage'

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

type ResolvedLocation = {
  lat: number
  lng: number
  accuracy: number
  source: 'gps' | 'network' | 'cached'
}

const LAST_KNOWN_LOCATION_KEY = 'rapidaid_last_known_location'
const GEO_PERMISSION_DENIED = 1
const GEO_POSITION_UNAVAILABLE = 2
const GEO_TIMEOUT = 3

function isValidCoordinate(lat: number, lng: number) {
  return Number.isFinite(lat) && Number.isFinite(lng) && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180
}

function asGeolocationError(value: unknown): GeolocationPositionError | null {
  if (typeof value !== 'object' || value === null) return null
  const maybe = value as { code?: unknown; message?: unknown }
  if (typeof maybe.code !== 'number' || typeof maybe.message !== 'string') return null
  return value as GeolocationPositionError
}

function geolocationErrorToMessage(error: GeolocationPositionError | null) {
  if (!error) return 'Unable to detect your location. Please retry.'
  if (error.code === GEO_PERMISSION_DENIED) {
    return 'Location permission is blocked. Allow location for localhost and retry.'
  }
  if (error.code === GEO_POSITION_UNAVAILABLE) {
    return 'Location source unavailable. Turn on Wi-Fi/GPS and retry.'
  }
  if (error.code === GEO_TIMEOUT) {
    return 'Location request timed out. Retry once while staying on this page.'
  }
  return error.message || 'Unable to detect your location. Please retry.'
}

function saveLastKnownLocation(lat: number, lng: number, accuracy: number) {
  if (typeof window === 'undefined' || !isValidCoordinate(lat, lng)) return
  try {
    localStorage.setItem(
      LAST_KNOWN_LOCATION_KEY,
      JSON.stringify({
        lat,
        lng,
        accuracy: Math.max(1, Math.round(accuracy)),
        timestamp: Date.now(),
      }),
    )
  } catch {
    // Ignore storage write failures.
  }
}

function readLastKnownLocation(maxAgeMs = 30 * 60 * 1000): ResolvedLocation | null {
  if (typeof window === 'undefined') return null

  try {
    const raw = localStorage.getItem(LAST_KNOWN_LOCATION_KEY)
    if (!raw) return null

    const parsed = JSON.parse(raw) as {
      lat?: number
      lng?: number
      accuracy?: number
      timestamp?: number
    }

    if (!Number.isFinite(parsed.lat) || !Number.isFinite(parsed.lng)) return null
    if (!isValidCoordinate(Number(parsed.lat), Number(parsed.lng))) return null
    if (!Number.isFinite(parsed.timestamp)) return null
    if (Date.now() - Number(parsed.timestamp) > maxAgeMs) return null

    return {
      lat: Number(parsed.lat),
      lng: Number(parsed.lng),
      accuracy: Math.max(1, Math.round(Number(parsed.accuracy) || 250)),
      source: 'cached',
    }
  } catch {
    return null
  }
}

function getCurrentPositionOnce(options: PositionOptions): Promise<GeolocationPosition> {
  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(resolve, reject, options)
  })
}

async function getBestAccuratePosition(): Promise<ResolvedLocation> {
  if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
    throw new Error('Geolocation is not available on this device.')
  }

  let lastGeoError: GeolocationPositionError | null = null

  try {
    const highAccuracyPosition = await new Promise<GeolocationPosition>((resolve, reject) => {
      let bestPosition: GeolocationPosition | null = null
      let settled = false
      let watchId: number | null = null
      let timeoutId: ReturnType<typeof setTimeout> | null = null

      const finish = (position: GeolocationPosition | null, error?: GeolocationPositionError | null) => {
        if (settled) return
        settled = true
        if (watchId !== null) navigator.geolocation.clearWatch(watchId)
        if (timeoutId) clearTimeout(timeoutId)

        if (position) {
          resolve(position)
          return
        }
        reject(error || new Error('Unable to detect your exact location.'))
      }

      watchId = navigator.geolocation.watchPosition(
        (position) => {
          if (!bestPosition || position.coords.accuracy < bestPosition.coords.accuracy) {
            bestPosition = position
          }
          if (position.coords.accuracy <= 25) {
            finish(position)
          }
        },
        (error) => {
          lastGeoError = error
          if (error.code === GEO_PERMISSION_DENIED) {
            finish(null, error)
          }
        },
        {
          enableHighAccuracy: true,
          maximumAge: 0,
          timeout: 20000,
        },
      )

      timeoutId = setTimeout(() => finish(bestPosition, lastGeoError), 18000)
    })

    const lat = highAccuracyPosition.coords.latitude
    const lng = highAccuracyPosition.coords.longitude
    const accuracy = Math.max(1, Math.round(highAccuracyPosition.coords.accuracy))
    saveLastKnownLocation(lat, lng, accuracy)
    return { lat, lng, accuracy, source: 'gps' }
  } catch (error) {
    const geoError = asGeolocationError(error)
    if (geoError) lastGeoError = geoError
  }

  try {
    const balancedPosition = await getCurrentPositionOnce({
      enableHighAccuracy: false,
      maximumAge: 120000,
      timeout: 12000,
    })

    const lat = balancedPosition.coords.latitude
    const lng = balancedPosition.coords.longitude
    const accuracy = Math.max(1, Math.round(balancedPosition.coords.accuracy))
    saveLastKnownLocation(lat, lng, accuracy)
    return { lat, lng, accuracy, source: 'network' }
  } catch (error) {
    const geoError = asGeolocationError(error)
    if (geoError) lastGeoError = geoError
  }

  const cached = readLastKnownLocation()
  if (cached) return cached

  throw new Error(geolocationErrorToMessage(lastGeoError))
}

function buildLocationAddress(location: ResolvedLocation) {
  const base = `${location.lat.toFixed(6)}, ${location.lng.toFixed(6)} (±${location.accuracy}m)`
  if (location.source === 'cached') return `${base} | last known location`
  if (location.source === 'network') return `${base} | network-assisted`
  return base
}

async function pushUserLocationToActiveSOS(sosId: string, lat: number, lng: number) {
  const token = getAccessToken()
  await fetch(`/api/sos/${sosId}/location`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({ lat, lng }),
  })
}

function attemptPhoneDial() {
  if (typeof window === 'undefined') return
  const link = document.createElement('a')
  link.href = 'tel:112'
  link.style.display = 'none'
  document.body.appendChild(link)
  link.click()
  link.remove()
}

export default function EmergencyPage() {
  const [currentStep, setCurrentStep] = useState<Step>('sos')
  const [locationData, setLocationData] = useState<LocationData | null>(null)
  const [activeSosId, setActiveSosId] = useState<string | null>(null)
  const [selectedHospital, setSelectedHospital] = useState<SelectedHospitalSnapshot | null>(null)
  const [triageForm, setTriageForm] = useState<TriageFormState>(() => createInitialTriageFormState())
  const [isTriageValid, setIsTriageValid] = useState(false)
  const [showTriageErrors, setShowTriageErrors] = useState(false)
  const [isCapturing, setIsCapturing] = useState(false)
  const [isCalling112, setIsCalling112] = useState(false)
  const [error, setError] = useState('')
  const locationSyncRef = useRef({ lastSentAt: 0, inFlight: false })

  const injuryData = useMemo<InjuryData>(() => buildInjuryDetailsFromTriage(triageForm), [triageForm])

  const handlePrepareEmergency = async () => {
    if (isCapturing) return
    setIsCapturing(true)
    setError('')

    try {
      const location = await getBestAccuratePosition()
      setLocationData({
        lat: location.lat,
        lng: location.lng,
        address: buildLocationAddress(location),
      })
      setCurrentStep('dispatch')
    } catch (nextError) {
      setError(nextError instanceof Error ? nextError.message : 'Unable to detect your location')
    } finally {
      setIsCapturing(false)
    }
  }

  const createSOS = async (payload: ReturnType<typeof buildTriagePayload>) => {
    const token = getAccessToken()
    const storedPhone = typeof window !== 'undefined' ? localStorage.getItem('rapidaid_user_phone') : null

    const response = await fetch('/api/sos', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({
        lat: payload.location.lat,
        lng: payload.location.lng,
        phone: storedPhone || undefined,
        notes: payload.notes,
        triage: payload,
      }),
      keepalive: true,
    })

    const data = await response.json()
    if (!response.ok) {
      throw new Error(data?.error?.message || 'Unable to create SOS request.')
    }

    setActiveSosId(data?.item?._id || null)
    return data
  }

  const handleCall112 = async () => {
    setShowTriageErrors(true)

    if (!isTriageValid) {
      toast({
        title: 'Complete patient details first',
        description: 'Fill the required triage fields before calling 112.',
      })
      return
    }

    if (isCalling112) return

    const triagePayload = buildTriagePayload({
      value: triageForm,
      location: locationData
        ? { lat: locationData.lat, lng: locationData.lng, address: locationData.address }
        : { lat: null, lng: null, address: null },
      selectedHospital,
    })

    if (!locationData) {
      toast({
        title: 'Location not available yet, still calling 112',
        description: 'Emergency sync will continue with a null location payload.',
      })
    }

    setIsCalling112(true)
    window.setTimeout(() => {
      attemptPhoneDial()
    }, 0)

    try {
      if (!activeSosId) {
        await createSOS(triagePayload)
      }

      toast({
        title: 'Calling 112 and notifying responders',
        description: 'Triage details and live location were sent to the SOS backend.',
      })
    } catch (nextError) {
      toast({
        title: '112 call started, but data sync failed',
        description:
          nextError instanceof Error
            ? nextError.message
            : 'Responders were not synced successfully. Please keep the phone call active.',
        variant: 'destructive',
      })
    } finally {
      setIsCalling112(false)
    }
  }

  const handleLoadingComplete = () => {
    setCurrentStep('incident')
  }

  useEffect(() => {
    if (!activeSosId || typeof navigator === 'undefined' || !('geolocation' in navigator)) return

    let cancelled = false
    const sendLatest = async (lat: number, lng: number, accuracy: number) => {
      if (!isValidCoordinate(lat, lng) || cancelled) return

      const accuracyMeters = Math.max(1, Math.round(accuracy))
      saveLastKnownLocation(lat, lng, accuracyMeters)
      setLocationData({
        lat,
        lng,
        address: `${lat.toFixed(6)}, ${lng.toFixed(6)} (±${accuracyMeters}m)`,
      })

      const now = Date.now()
      if (locationSyncRef.current.inFlight || now - locationSyncRef.current.lastSentAt < 2500) {
        return
      }

      locationSyncRef.current.lastSentAt = now
      locationSyncRef.current.inFlight = true
      try {
        await pushUserLocationToActiveSOS(activeSosId, lat, lng)
      } catch {
        // Keep the UI responsive even if network/database is temporarily unavailable.
      } finally {
        locationSyncRef.current.inFlight = false
      }
    }

    const watchId = navigator.geolocation.watchPosition(
      (position) => {
        void sendLatest(position.coords.latitude, position.coords.longitude, position.coords.accuracy)
      },
      () => {
        // Ignore background watch errors here; the emergency call can continue.
      },
      {
        enableHighAccuracy: true,
        maximumAge: 0,
        timeout: 10000,
      },
    )

    return () => {
      cancelled = true
      navigator.geolocation.clearWatch(watchId)
    }
  }, [activeSosId])

  return (
    <div className="min-h-screen overflow-hidden bg-black">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(255,45,45,0.08),transparent_55%)]" />
      {error ? (
        <div className="fixed left-1/2 top-4 z-50 -translate-x-1/2 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-2 text-sm text-red-300">
          {error}
        </div>
      ) : null}

      <AnimatePresence mode="wait">
        {currentStep === 'sos' && (
          <motion.div
            key="sos"
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -18 }}
            transition={{ duration: 0.35 }}
          >
            <SosButton onTrigger={handlePrepareEmergency} disabled={isCapturing} loading={isCapturing} />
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
              <SosButton onTrigger={handlePrepareEmergency} disabled loading />
            </div>
            <DispatchLoading onComplete={handleLoadingComplete} />
          </motion.div>
        )}

        {currentStep === 'incident' && locationData && (
          <motion.div
            key="incident"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            transition={{ duration: 0.35 }}
          >
            <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6 lg:px-8">
              <StepActiveIncident
                location={locationData}
                injuryDetails={injuryData}
                sosId={activeSosId}
                triageForm={triageForm}
                showTriageErrors={showTriageErrors}
                isTriageValid={isTriageValid}
                isCalling112={isCalling112}
                onTriageChange={setTriageForm}
                onTriageValidChange={setIsTriageValid}
                onCall112={handleCall112}
                onSelectedHospitalChange={setSelectedHospital}
              />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
