'use client'

import { motion } from 'framer-motion'
import { useEffect, useMemo, useState } from 'react'
import { Mic, Phone, Play, ShieldAlert, Syringe } from 'lucide-react'
import dynamic from 'next/dynamic'
import type { LatLngExpression } from 'leaflet'
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselPrevious,
  CarouselNext,
  type CarouselApi,
} from '@/components/ui/carousel'
import { getNearbyHospitals } from '@/lib/HospitalService'

const VolunteersMap = dynamic(() => import('@/components/emergency/VolunteersMap').then((m) => m.VolunteersMap), {
  ssr: false,
  loading: () => (
    <div className="h-[26rem] w-full flex items-center justify-center text-white/60 font-dm-sans">
      Loading map...
    </div>
  ),
})

interface StepActiveIncidentProps {
  location: { lat: number; lng: number; address: string }
  injuryDetails: {
    injuryType: string
    description: string
    symptoms: string[]
  }
  sosId?: string | null
}

export function StepActiveIncident({ location, injuryDetails, sosId }: StepActiveIncidentProps) {
  const patient = useMemo<LatLngExpression>(
    () => [location.lat, location.lng],
    [location.lat, location.lng],
  )

  const initialVolunteer = useMemo(() => {
    // Start 2–6km away from patient (mock)
    const angle = Math.random() * Math.PI * 2
    const distKm = 2 + Math.random() * 4
    const lat = location.lat + (distKm / 111) * Math.cos(angle)
    const lng =
      location.lng + (distKm / (111 * Math.cos((location.lat * Math.PI) / 180))) * Math.sin(angle)
    return [lat, lng] as LatLngExpression
  }, [location.lat, location.lng])

  const [volunteer, setVolunteer] = useState<LatLngExpression>(initialVolunteer)
  const [hospitals, setHospitals] = useState<
    Array<{ placeId: string; name: string; lat: number; lng: number }>
  >([])
  const [etaMinutes, setEtaMinutes] = useState<number>(() => {
    const distKm = haversineKm(
      [initialVolunteer[0], initialVolunteer[1]] as [number, number],
      [location.lat, location.lng],
    )
    const speedKmh = 40
    return Math.max(1, Math.ceil((distKm / speedKmh) * 60))
  })
  const [distanceKm, setDistanceKm] = useState<number>(() =>
    haversineKm(
      [initialVolunteer[0], initialVolunteer[1]] as [number, number],
      [location.lat, location.lng],
    ),
  )
  const [lastUpdatedAt, setLastUpdatedAt] = useState<string>(() => new Date().toLocaleTimeString())

  const [severityScore, setSeverityScore] = useState<number>(1)
  const [liveStatus, setLiveStatus] = useState<'open' | 'accepted' | 'arrived' | 'completed' | null>(null)
  const [timeline, setTimeline] = useState<Array<{ action: string; actorType: string; timestamp: string }>>([])

  const firstAidSteps = useMemo(() => {
    const t = injuryDetails.injuryType
    // Short, voice-friendly instruction sentences.
    switch (t) {
      case 'heart_attack':
        return [
          { id: 'aa1', text: 'Check responsiveness and call for help immediately.' },
          { id: 'aa2', text: 'If the person is not breathing normally, start CPR.' },
          { id: 'aa3', text: 'Place the heel of one hand on the center of the chest.' },
          { id: 'aa4', text: 'Push hard and fast, allowing the chest to recoil fully.' },
          { id: 'aa5', text: 'If an AED is available, turn it on and follow prompts.' },
        ]
      case 'road_accident':
        return [
          { id: 'ra1', text: 'Make the area safe; prevent further injury.' },
          { id: 'ra2', text: 'Check breathing. If not breathing, call out and start CPR.' },
          { id: 'ra3', text: 'If bleeding heavily, apply firm pressure with a clean cloth.' },
          { id: 'ra4', text: 'Keep the person still and monitor their condition.' },
          { id: 'ra5', text: 'Do not give food or drink. Watch for shock signs.' },
        ]
      case 'burns':
        return [
          { id: 'bu1', text: 'Cool the burn with cool running water for at least 20 minutes.' },
          { id: 'bu2', text: 'Remove rings or tight items before swelling starts.' },
          { id: 'bu3', text: 'Cover with a clean, non-stick dressing.' },
          { id: 'bu4', text: 'Do not pop blisters. Keep the patient warm.' },
          { id: 'bu5', text: 'Monitor breathing and treat shock if needed.' },
        ]
      case 'fracture':
      case 'fall_injury':
        return [
          { id: 'fr1', text: 'Check for danger and keep the patient still.' },
          { id: 'fr2', text: 'If bleeding, apply pressure to the wound.' },
          { id: 'fr3', text: 'Do not try to straighten deformities.' },
          { id: 'fr4', text: 'Immobilize the injured area if you can do so safely.' },
          { id: 'fr5', text: 'Watch for shock: pale skin, sweating, fast breathing.' },
        ]
      default:
        return [
          { id: 'g1', text: 'Ensure safety and call for emergency help.' },
          { id: 'g2', text: 'Check breathing and responsiveness.' },
          { id: 'g3', text: 'Apply gentle first aid while you wait for volunteers.' },
          { id: 'g4', text: 'Keep the person warm and monitor their condition.' },
          { id: 'g5', text: 'If they worsen, reassess breathing immediately.' },
        ]
    }
  }, [injuryDetails.injuryType])

  const hospitalMatch = useMemo(() => {
    const t = injuryDetails.injuryType
    const presets: Record<
      string,
      { name: string; specialty: string; distanceKm: number; etaMinutes: number }
    > = {
      heart_attack: { name: 'CardioMax Hospital', specialty: 'Cardiology', distanceKm: 3.2, etaMinutes: 6 },
      road_accident: { name: 'Metro Trauma Center', specialty: 'Trauma Surgery', distanceKm: 4.7, etaMinutes: 8 },
      stroke: { name: 'NeuroLine Institute', specialty: 'Neurology', distanceKm: 5.6, etaMinutes: 9 },
      burns: { name: 'BurnCare Unit', specialty: 'Burn Surgery', distanceKm: 6.1, etaMinutes: 10 },
      fall_injury: { name: 'OrthoPrime ER', specialty: 'Orthopedics', distanceKm: 3.9, etaMinutes: 7 },
      choking: { name: 'Emergency Respiratory Hub', specialty: 'Airway Care', distanceKm: 4.4, etaMinutes: 8 },
      drowning: { name: 'Critical Care Recovery', specialty: 'Critical Care', distanceKm: 4.9, etaMinutes: 9 },
      other: { name: 'RapidAid General ER', specialty: 'Emergency Medicine', distanceKm: 2.8, etaMinutes: 6 },
    }

    return presets[t] ?? presets.other
  }, [injuryDetails.injuryType])

  // AI severity score (mock deterministic from injuryType).
  useEffect(() => {
    const t = injuryDetails.injuryType
    const scoreMap: Record<string, number> = {
      heart_attack: 9,
      road_accident: 8,
      stroke: 9,
      burns: 7,
      fall_injury: 6,
      choking: 7,
      drowning: 8,
      other: 5,
    }
    setSeverityScore(scoreMap[t] ?? 5)
  }, [injuryDetails.injuryType])

  // Nearby hospitals around the user's/injury location (patient).
  // Debounce/refresh is intentionally tied to `location` to avoid quota overuse.
  useEffect(() => {
    let cancelled = false
    const controller = new AbortController()

    ;(async () => {
      try {
        const results = await getNearbyHospitals({
          lat: location.lat,
          lng: location.lng,
          radius: 5000, // 5km requirement
          limit: 5,
          signal: controller.signal,
        })
        if (!cancelled) setHospitals(results)
      } catch {
        if (!cancelled) setHospitals([])
      }
    })()

    return () => {
      cancelled = true
      controller.abort()
    }
  }, [location.lat, location.lng])

  // Move volunteer pin every 2 seconds towards the patient (spec).
  useEffect(() => {
    if (sosId) return
    const t = setInterval(() => {
      setVolunteer((prev) => {
        const [prevLat, prevLng] = prev as [number, number]
        const [patLat, patLng] = patient as [number, number]

        const nextLat = prevLat + (patLat - prevLat) * 0.28
        const nextLng = prevLng + (patLng - prevLng) * 0.28

        const distKm = haversineKm([nextLat, nextLng], [patLat, patLng])
        const speedKmh = 40
        const minutes = Math.ceil((distKm / speedKmh) * 60)
        setDistanceKm(distKm)
        setEtaMinutes(Math.max(1, minutes))
        setLastUpdatedAt(new Date().toLocaleTimeString())
        return [nextLat, nextLng]
      })
    }, 2000)

    return () => clearInterval(t)
  }, [patient, sosId])

  // If we have a real SOS ID, use server-side tracking data.
  useEffect(() => {
    if (!sosId) return

    let mounted = true
    const token = typeof window !== 'undefined' ? localStorage.getItem('rapidaid_token') : null

    const load = async () => {
      try {
        const res = await fetch(`/api/sos/${sosId}/tracking`, {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        })
        const data = await res.json()
        if (!res.ok) return
        if (!mounted) return

        if (data?.item?.status) {
          setLiveStatus(data.item.status)
        }
        setTimeline(data?.item?.timeline || [])

        const volunteerLocation = data?.item?.volunteerLocation
        const userLocation = data?.item?.userLocation
        if (typeof volunteerLocation?.lat === 'number' && typeof volunteerLocation?.lng === 'number') {
          setVolunteer([volunteerLocation.lat, volunteerLocation.lng])
          const distKm = haversineKm(
            [volunteerLocation.lat, volunteerLocation.lng],
            [userLocation?.lat ?? location.lat, userLocation?.lng ?? location.lng],
          )
          const speedKmh = 40
          setDistanceKm(distKm)
          setEtaMinutes(Math.max(1, Math.ceil((distKm / speedKmh) * 60)))
          setLastUpdatedAt(new Date().toLocaleTimeString())
        }
      } catch {
        // ignore and keep fallback UI
      }
    }

    load()
    const i = setInterval(load, 3000)
    return () => {
      mounted = false
      clearInterval(i)
    }
  }, [sosId, location.lat, location.lng])

  const [activeStepIndex, setActiveStepIndex] = useState(0)
  const [carouselApi, setCarouselApi] = useState<CarouselApi | null>(null)

  const speak = (text: string) => {
    if (typeof window === 'undefined') return
    if (!('speechSynthesis' in window)) return
    try {
      window.speechSynthesis.cancel()
      const u = new SpeechSynthesisUtterance(text)
      u.rate = 1.02
      u.pitch = 1
      u.volume = 1
      window.speechSynthesis.speak(u)
    } catch {
      // ignore speech failures
    }
  }

  useEffect(() => {
    speak(firstAidSteps[activeStepIndex]?.text ?? '')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeStepIndex])

  // Keep carousel UI synced with active step (user taps/swipes).
  useEffect(() => {
    if (!carouselApi) return
    carouselApi.scrollTo(activeStepIndex)
  }, [carouselApi, activeStepIndex])

  useEffect(() => {
    if (!carouselApi) return
    const onSelect = () => {
      setActiveStepIndex(carouselApi.selectedScrollSnap())
    }
    carouselApi.on('select', onSelect)
    return () => {
      carouselApi.off('select', onSelect)
    }
  }, [carouselApi])

  // Auto-advance first aid steps (voice guided).
  useEffect(() => {
    if (!firstAidSteps.length) return
    const t = setTimeout(() => {
      setActiveStepIndex((prev) => Math.min(prev + 1, firstAidSteps.length - 1))
    }, 9000)
    return () => clearTimeout(t)
  }, [activeStepIndex, firstAidSteps.length])

  const onReplay = (idx: number) => {
    speak(firstAidSteps[idx]?.text ?? '')
  }

  const scorePercent = severityScore / 10

  const volunteerKey = `${(volunteer as [number, number])[0].toFixed(4)}-${(volunteer as [number, number])[1].toFixed(4)}`

  return (
    <div className="space-y-4 pb-20">
      {/* Live Volunteer Tracking (e-commerce style) */}
      <div className="card-base p-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="font-dm-sans text-xs text-white/60">Live Volunteer Tracking</p>
            <h3 className="font-syne text-2xl uppercase tracking-widest text-white">En Route</h3>
            <p className="font-dm-sans text-sm text-white/60 mt-1">{location.address}</p>
            {sosId ? (
              <p className="font-dm-sans text-xs text-white/50 mt-1">
                SOS ID: {sosId} {liveStatus ? `| status: ${liveStatus}` : ''}
              </p>
            ) : null}
          </div>

          <div className="text-right space-y-1">
            <p className="font-dm-sans text-xs text-white/60">Tracking status</p>
            <div className="inline-flex items-center px-3 py-1 rounded-full border border-green-500/30 bg-green-500/10 text-green-300 text-xs font-dm-sans">
              Live updates
            </div>
          </div>
        </div>

        <motion.div
          initial={{ opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-4"
        >
          <div className="rounded-xl border border-white/10 bg-white/5 p-3">
            <p className="text-xs text-white/55 font-dm-sans">Estimated arrival</p>
            <p className="text-lg text-white font-jetbrains-mono tabular-nums mt-1">
              {etaMinutes} min
            </p>
          </div>
          <div className="rounded-xl border border-white/10 bg-white/5 p-3">
            <p className="text-xs text-white/55 font-dm-sans">Distance left</p>
            <p className="text-lg text-white font-jetbrains-mono tabular-nums mt-1">
              {distanceKm.toFixed(2)} km
            </p>
          </div>
          <div className="rounded-xl border border-white/10 bg-white/5 p-3">
            <p className="text-xs text-white/55 font-dm-sans">Last updated</p>
            <p className="text-lg text-white font-jetbrains-mono tabular-nums mt-1">
              {lastUpdatedAt}
            </p>
          </div>
        </motion.div>

        <div className="relative mt-4 rounded-2xl overflow-hidden border border-[rgba(255,255,255,0.07)]">
          <VolunteersMap
            patient={patient}
            volunteer={volunteer}
            volunteerKey={volunteerKey}
            hospitals={hospitals}
          />
        </div>
      </div>

      {timeline.length > 0 ? (
        <div className="card-base p-4">
          <h3 className="font-syne text-xl uppercase tracking-widest text-white mb-3">Tracking Timeline</h3>
          <div className="space-y-2">
            {timeline.map((event, idx) => (
              <div key={`${event.action}-${idx}`} className="flex items-center justify-between gap-3 p-3 rounded-xl bg-white/5 border border-white/10">
                <div>
                  <p className="text-sm text-white font-dm-sans">
                    {event.action.replace(/_/g, ' ').toUpperCase()}
                  </p>
                  <p className="text-xs text-white/60 font-dm-sans">{event.actorType}</p>
                </div>
                <p className="text-xs text-white/60 font-jetbrains-mono">
                  {new Date(event.timestamp).toLocaleString()}
                </p>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {/* Severity + Hospital */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="card-base p-4">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <ShieldAlert className="w-5 h-5 text-red-primary" />
              <h3 className="font-dm-sans font-600 text-white">Severity</h3>
            </div>
            <span className="font-jetbrains-mono text-red-primary text-xl tabular-nums">{severityScore}/10</span>
          </div>

          <SeverityRadialMeter scorePercent={scorePercent} />
          <p className="font-dm-sans text-xs text-white/60 mt-3">AI injury severity score (1–10)</p>
        </div>

        <div className="card-base p-4 md:col-span-2">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="font-dm-sans text-xs text-white/60">Smart Hospital Match</p>
              <h3 className="font-syne text-2xl uppercase tracking-widest">{hospitalMatch.name}</h3>
              <div className="mt-2 flex flex-wrap gap-2">
                <span className="px-3 py-1 rounded-full text-xs font-dm-sans font-600 bg-red-primary/15 border border-red-primary/30 text-white">
                  {hospitalMatch.specialty}
                </span>
                <span className="px-3 py-1 rounded-full text-xs font-dm-sans font-600 bg-bg-elevated/30 border border-[rgba(255,255,255,0.07)] text-white/70">
                  {hospitalMatch.distanceKm.toFixed(1)} km away
                </span>
              </div>
            </div>
            <div className="text-right">
              <p className="font-dm-sans text-xs text-white/60">ETA to hospital</p>
              <p className="font-jetbrains-mono text-red-primary text-3xl tabular-nums leading-none">
                {hospitalMatch.etaMinutes} min
              </p>
            </div>
          </div>

          <p className="font-dm-sans text-sm text-white/70 mt-3">
            Matched to injury type: <span className="text-white/90 font-600">{injuryDetails.injuryType}</span>
          </p>
        </div>
      </div>

      {/* Voice-Guided First Aid */}
      <div className="card-base p-4">
        <div className="flex items-start justify-between gap-3 mb-3">
          <div className="flex items-center gap-2">
            <Mic className="w-5 h-5 text-red-primary" />
            <h3 className="font-syne text-xl uppercase tracking-widest">Voice First Aid</h3>
          </div>
          <motion.button
            type="button"
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.98 }}
            className="px-3 py-2 rounded-xl bg-red-primary/15 border border-red-primary/30 text-white font-dm-sans font-600 text-xs flex items-center gap-2"
            onClick={() => onReplay(activeStepIndex)}
          >
            <Play className="w-4 h-4" />
            Replay Step
          </motion.button>
        </div>

        <Carousel
          opts={{ align: 'start' }}
          setApi={(api) => setCarouselApi(api)}
          orientation="horizontal"
        >
          <CarouselContent>
            {firstAidSteps.map((step, idx) => (
              <CarouselItem key={step.id}>
                <button
                  type="button"
                  onClick={() => setActiveStepIndex(idx)}
                  className={`w-full text-left rounded-2xl border transition-all p-4 ${
                    idx === activeStepIndex
                      ? 'border-red-primary/50 bg-red-primary/10'
                      : 'border-[rgba(255,255,255,0.07)] bg-bg-elevated/5 hover:bg-bg-elevated/10'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-jetbrains-mono text-red-primary tabular-nums text-2xl leading-none">
                        {idx + 1}
                      </p>
                      <p className="font-dm-sans text-xs text-white/60 mt-1 uppercase tracking-wider">
                        Step {idx + 1}
                      </p>
                    </div>
                    <div className="w-10 h-10 rounded-full bg-red-primary/15 border border-red-primary/25 flex items-center justify-center">
                      {idx % 2 === 0 ? <Syringe className="w-5 h-5 text-red-bright" /> : <ShieldAlert className="w-5 h-5 text-red-bright" />}
                    </div>
                  </div>
                  <p className="font-dm-sans text-white/90 text-sm mt-3 leading-relaxed">
                    {step.text}
                  </p>
                </button>
              </CarouselItem>
            ))}
          </CarouselContent>
          <CarouselPrevious className="hidden sm:flex" />
          <CarouselNext className="hidden sm:flex" />
        </Carousel>

        {/* Small status line */}
        <div className="mt-3 flex items-center justify-between gap-3">
          <p className="font-dm-sans text-xs text-white/60">
            Audio auto-plays each step.
          </p>
          <p className="font-dm-sans text-xs text-white/60">
            Current: <span className="text-white/90 font-600">{activeStepIndex + 1}</span>/{firstAidSteps.length}
          </p>
        </div>
      </div>

      {/* Emergency Call Button */}
      <motion.button
        whileHover={{ scale: 1.02 }}
        whileTap={{ scale: 0.98 }}
        className="fixed bottom-6 left-6 right-6 py-4 bg-black border-2 border-red-primary text-white font-syne font-400 tracking-widest rounded-xl hover:bg-red-primary/10 transition-all flex items-center justify-center gap-2"
      >
        <Phone className="w-5 h-5" />
        CALL 112
      </motion.button>
    </div>
  )
}

function haversineKm(a: [number, number], b: [number, number]) {
  const toRad = (n: number) => (n * Math.PI) / 180
  const R = 6371
  const dLat = toRad(b[0] - a[0])
  const dLng = toRad(b[1] - a[1])
  const lat1 = toRad(a[0])
  const lat2 = toRad(b[0])
  const sinDLat = Math.sin(dLat / 2)
  const sinDLng = Math.sin(dLng / 2)
  const c = 2 * Math.asin(Math.sqrt(sinDLat * sinDLat + Math.cos(lat1) * Math.cos(lat2) * sinDLng * sinDLng))
  return R * c
}

function SeverityRadialMeter({ scorePercent }: { scorePercent: number }) {
  const radius = 56
  const circumference = 2 * Math.PI * radius
  const dashOffset = circumference * (1 - scorePercent)

  return (
    <div className="flex items-center justify-center">
      <div className="relative w-36 h-36">
        <svg width="144" height="144" viewBox="0 0 144 144" className="block">
          <circle
            cx="72"
            cy="72"
            r={radius}
            stroke="rgba(255,255,255,0.08)"
            strokeWidth="8"
            fill="transparent"
          />
          <motion.circle
            cx="72"
            cy="72"
            r={radius}
            stroke="rgba(255,45,45,0.95)"
            strokeWidth="8"
            fill="transparent"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            initial={false}
            animate={{ strokeDashoffset: dashOffset }}
            transition={{ duration: 0.8, ease: 'easeOut' }}
            style={{ transformOrigin: '72px 72px', transform: 'rotate(-90deg)' }}
          />
        </svg>
        <div className="absolute inset-0 flex items-center justify-center flex-col">
          <p className="font-jetbrains-mono text-red-primary text-3xl tabular-nums">AI</p>
          <p className="font-dm-sans text-white/60 text-xs uppercase tracking-wider">Score</p>
        </div>
      </div>
    </div>
  )
}
