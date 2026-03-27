'use client'

import { motion } from 'framer-motion'
import { useEffect, useMemo, useState } from 'react'
import { Mic, Phone, Play, ShieldAlert, Syringe } from 'lucide-react'
import dynamic from 'next/dynamic'
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
  type CarouselApi,
} from '@/components/ui/carousel'
import { TriageForm } from '@/components/emergency/TriageForm'
import { getNearbyHospitals } from '@/lib/HospitalService'
import { getAccessToken } from '@/lib/auth'
import { getSosStatusLabel } from '@/lib/sos'
import type { SelectedHospitalSnapshot, TriageFormState } from '@/types/triage'

const VolunteersMap = dynamic(() => import('@/components/emergency/VolunteersMap').then((m) => m.VolunteersMap), {
  ssr: false,
  loading: () => (
    <div className="flex h-[26rem] w-full items-center justify-center font-dm-sans text-white/60">
      Loading map...
    </div>
  ),
})

const UnsafeVolunteersMap = VolunteersMap as any

type HospitalCardItem = {
  placeId?: string | null
  name?: string | null
  address?: string | null
  lat?: number | null
  lng?: number | null
  distanceKm?: number
  vicinity?: string | null
}

interface StepActiveIncidentProps {
  location: { lat: number; lng: number; address: string }
  injuryDetails: {
    injuryType: string
    description: string
    symptoms: string[]
  }
  sosId?: string | null
  triageForm: TriageFormState
  showTriageErrors?: boolean
  isTriageValid?: boolean
  isCalling112?: boolean
  onTriageChange: (nextValue: TriageFormState) => void
  onTriageValidChange?: (isValid: boolean) => void
  onCall112: () => void
  onSelectedHospitalChange?: (hospital: SelectedHospitalSnapshot | null) => void
}

export function StepActiveIncident({
  location,
  injuryDetails,
  sosId,
  triageForm,
  showTriageErrors = false,
  isTriageValid = false,
  isCalling112 = false,
  onTriageChange,
  onTriageValidChange,
  onCall112,
  onSelectedHospitalChange,
}: StepActiveIncidentProps) {
  const patient = useMemo<[number, number]>(() => [location.lat, location.lng], [location.lat, location.lng])

  const [volunteer, setVolunteer] = useState<[number, number] | null>(null)
  const [hospitals, setHospitals] = useState<
    Array<{
      placeId: string
      name: string
      lat: number
      lng: number
      distanceKm?: number
      vicinity?: string
      address?: string | null
    }>
  >([])
  const [etaMinutes, setEtaMinutes] = useState<number | null>(null)
  const [distanceKm, setDistanceKm] = useState<number | null>(null)
  const [lastUpdatedAt, setLastUpdatedAt] = useState<string>('Waiting for responder')
  const [responderName, setResponderName] = useState<string>('Responder')
  const [responderPhone, setResponderPhone] = useState<string | null>(null)
  const [assignedHospital, setAssignedHospital] = useState<HospitalCardItem | null>(null)
  const [liveStatus, setLiveStatus] = useState<
    'pending' | 'assigned' | 'arrived_pickup' | 'en_route_hospital' | 'completed' | 'cancelled' | null
  >(null)
  const [timeline, setTimeline] = useState<Array<{ action: string; actorType: string; timestamp: string }>>([])
  const [routeMode, setRouteMode] = useState<'route' | 'approx' | 'waiting'>('waiting')
  const [activeStepIndex, setActiveStepIndex] = useState(0)
  const [carouselApi, setCarouselApi] = useState<CarouselApi | null>(null)

  const firstAidSteps = useMemo(() => {
    const type = injuryDetails.injuryType
    switch (type) {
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
          { id: 'ra1', text: 'Make the area safe and prevent further injury.' },
          { id: 'ra2', text: 'Check breathing. If absent, start CPR immediately.' },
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
      case 'fall_injury':
        return [
          { id: 'fr1', text: 'Check for danger and keep the patient still.' },
          { id: 'fr2', text: 'If bleeding, apply pressure to the wound.' },
          { id: 'fr3', text: 'Do not try to straighten deformities.' },
          { id: 'fr4', text: 'Immobilize the injured area if you can do so safely.' },
          { id: 'fr5', text: 'Watch for shock: pale skin, sweating, fast breathing.' },
        ]
      case 'drowning':
        return [
          { id: 'dr1', text: 'Move the person away from water if it is safe to do so.' },
          { id: 'dr2', text: 'Check breathing and responsiveness immediately.' },
          { id: 'dr3', text: 'If not breathing, start rescue breaths and CPR if trained.' },
          { id: 'dr4', text: 'Keep the airway open and turn them on their side if vomiting.' },
          { id: 'dr5', text: 'Remove wet clothing and keep the person warm.' },
        ]
      default:
        return [
          { id: 'g1', text: 'Ensure safety and call for emergency help.' },
          { id: 'g2', text: 'Check breathing and responsiveness.' },
          { id: 'g3', text: 'Apply gentle first aid while you wait for responders.' },
          { id: 'g4', text: 'Keep the person warm and monitor their condition.' },
          { id: 'g5', text: 'If they worsen, reassess breathing immediately.' },
        ]
    }
  }, [injuryDetails.injuryType])

  const hospitalMatch = useMemo(() => {
    const specialties: Record<string, string> = {
      heart_attack: 'Cardiology ready',
      road_accident: 'Trauma-ready ER',
      burns: 'Burn care capable',
      fall_injury: 'Orthopedic trauma ready',
      drowning: 'Critical care ready',
      other: 'Emergency medicine',
    }

    const nearestHospital = (assignedHospital || hospitals[0]) as HospitalCardItem | undefined
    if (!nearestHospital) {
      return {
        name: 'Nearest hospital loading',
        specialty: specialties[injuryDetails.injuryType] ?? specialties.other,
        distanceKm: 0,
        etaMinutes: 0,
        vicinity: '',
        placeId: null,
        lat: null,
        lng: null,
        address: null,
      }
    }

    const nextDistanceKm =
      typeof nearestHospital.distanceKm === 'number'
        ? nearestHospital.distanceKm
        : haversineKm([location.lat, location.lng], [Number(nearestHospital.lat), Number(nearestHospital.lng)])

    return {
      name: nearestHospital.name || 'Nearest hospital',
      specialty: specialties[injuryDetails.injuryType] ?? specialties.other,
      distanceKm: nextDistanceKm,
      etaMinutes: Math.max(1, Math.ceil((nextDistanceKm / 35) * 60)),
      vicinity: nearestHospital.vicinity || nearestHospital.address || '',
      placeId: nearestHospital.placeId || null,
      lat: nearestHospital.lat ?? null,
      lng: nearestHospital.lng ?? null,
      address: nearestHospital.address || nearestHospital.vicinity || null,
    }
  }, [assignedHospital, hospitals, injuryDetails.injuryType, location.lat, location.lng])

  useEffect(() => {
    const nextHospital =
      assignedHospital ||
      (hospitals[0]
        ? {
            placeId: hospitals[0].placeId,
            name: hospitals[0].name,
            address: hospitals[0].vicinity || null,
            lat: hospitals[0].lat,
            lng: hospitals[0].lng,
          }
        : null)
    onSelectedHospitalChange?.(nextHospital)
  }, [assignedHospital, hospitals, onSelectedHospitalChange])

  useEffect(() => {
    let cancelled = false
    const controller = new AbortController()

    ;(async () => {
      try {
        const results = await getNearbyHospitals({
          lat: location.lat,
          lng: location.lng,
          radius: 5000,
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

  useEffect(() => {
    if (!sosId) {
      setVolunteer(null)
      setRouteMode('waiting')
      setDistanceKm(null)
      setEtaMinutes(null)
      setLastUpdatedAt('Waiting for responder')
      return
    }

    let mounted = true
    const token = getAccessToken()

    const load = async () => {
      try {
        const res = await fetch(`/api/sos/${sosId}/ride-status`, {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        })
        const data = await res.json()
        if (!res.ok || !mounted) return

        if (data?.item?.status) setLiveStatus(data.item.status)
        setTimeline(data?.item?.timeline || [])
        setResponderName(data?.item?.responder?.name || 'Responder')
        setResponderPhone(data?.item?.responder?.phone || null)
        setAssignedHospital(data?.item?.hospital || null)

        const responderLocation = data?.item?.responderLocation || data?.item?.volunteerLocation
        const userLocation = data?.item?.userLocation
        if (typeof responderLocation?.lat === 'number' && typeof responderLocation?.lng === 'number') {
          setVolunteer([responderLocation.lat, responderLocation.lng])
          const nextDistanceKm = haversineKm(
            [responderLocation.lat, responderLocation.lng],
            [typeof userLocation?.lat === 'number' ? userLocation.lat : location.lat, typeof userLocation?.lng === 'number' ? userLocation.lng : location.lng],
          )
          setRouteMode('approx')
          setDistanceKm(nextDistanceKm)
          setEtaMinutes(Math.max(1, Math.ceil((nextDistanceKm / 40) * 60)))
          setLastUpdatedAt(new Date().toLocaleTimeString())
        } else {
          setVolunteer(null)
          setRouteMode('waiting')
          setDistanceKm(null)
          setEtaMinutes(null)
          setLastUpdatedAt('Waiting for responder')
        }
      } catch {
        // Keep showing the current state if polling fails.
      }
    }

    void load()
    const intervalId = window.setInterval(load, 3000)
    return () => {
      mounted = false
      window.clearInterval(intervalId)
    }
  }, [location.lat, location.lng, sosId])

  const speak = (text: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return
    try {
      window.speechSynthesis.cancel()
      const utterance = new SpeechSynthesisUtterance(text)
      utterance.rate = 1.02
      utterance.pitch = 1
      utterance.volume = 1
      window.speechSynthesis.speak(utterance)
    } catch {
      // Ignore speech synthesis issues.
    }
  }

  useEffect(() => {
    speak(firstAidSteps[activeStepIndex]?.text ?? '')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeStepIndex])

  useEffect(() => {
    if (!carouselApi) return
    carouselApi.scrollTo(activeStepIndex)
  }, [activeStepIndex, carouselApi])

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

  useEffect(() => {
    if (!firstAidSteps.length) return
    const timeoutId = window.setTimeout(() => {
      setActiveStepIndex((previous) => Math.min(previous + 1, firstAidSteps.length - 1))
    }, 9000)
    return () => window.clearTimeout(timeoutId)
  }, [activeStepIndex, firstAidSteps.length])

  const volunteerKey = volunteer ? `${volunteer[0].toFixed(4)}-${volunteer[1].toFixed(4)}` : 'no-responder'
  const hasVolunteerLocation = volunteer !== null
  const routeDestination =
    liveStatus === 'en_route_hospital' &&
    typeof assignedHospital?.lat === 'number' &&
    typeof assignedHospital?.lng === 'number'
      ? ([assignedHospital.lat, assignedHospital.lng] as [number, number])
      : patient

  return (
    <div className="space-y-4 pb-24">
      <div className="card-base p-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="font-dm-sans text-xs text-white/60">Live Responder Tracking</p>
            <h3 className="font-syne text-2xl uppercase tracking-widest text-white">
              {hasVolunteerLocation ? 'En Route' : sosId ? 'Awaiting Responder' : 'Emergency Workspace Ready'}
            </h3>
            <p className="mt-1 font-dm-sans text-sm text-white/60">{location.address}</p>
            {sosId ? (
              <p className="mt-1 font-dm-sans text-xs text-white/50">
                SOS ID: {sosId} {liveStatus ? `| status: ${getSosStatusLabel(liveStatus)}` : ''}
              </p>
            ) : (
              <p className="mt-1 font-dm-sans text-xs text-yellow-200/80">
                Complete triage and press CALL 112 to alert responders.
              </p>
            )}
            {responderPhone ? (
              <a
                href={`tel:${responderPhone}`}
                className="mt-3 inline-flex items-center rounded-lg border border-green-500/40 bg-green-500/15 px-3 py-2 text-xs text-green-200"
              >
                Call {responderName}: {responderPhone}
              </a>
            ) : null}
          </div>

          <div className="space-y-1 text-right">
            <p className="font-dm-sans text-xs text-white/60">Tracking status</p>
            <div
              className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-dm-sans ${
                hasVolunteerLocation
                  ? 'border-green-500/30 bg-green-500/10 text-green-300'
                  : sosId
                    ? 'border-yellow-500/30 bg-yellow-500/10 text-yellow-300'
                    : 'border-white/15 bg-white/5 text-white/65'
              }`}
            >
              {hasVolunteerLocation
                ? 'Live updates'
                : sosId
                  ? 'Searching nearby volunteers/drivers'
                  : 'Awaiting 112 call'}
            </div>
          </div>
        </div>

        <motion.div
          initial={{ opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3"
        >
          <div className="rounded-xl border border-white/10 bg-white/5 p-3">
            <p className="font-dm-sans text-xs text-white/55">Estimated arrival</p>
            <p className="mt-1 font-jetbrains-mono text-lg tabular-nums text-white">
              {etaMinutes === null ? '--' : `${etaMinutes} min`}
            </p>
            <p className="mt-1 font-dm-sans text-[11px] text-white/45">
              {routeMode === 'route' ? 'Driving route based' : routeMode === 'approx' ? 'Approximate' : 'Waiting for dispatch'}
            </p>
          </div>
          <div className="rounded-xl border border-white/10 bg-white/5 p-3">
            <p className="font-dm-sans text-xs text-white/55">Distance left</p>
            <p className="mt-1 font-jetbrains-mono text-lg tabular-nums text-white">
              {distanceKm === null ? '--' : `${distanceKm.toFixed(2)} km`}
            </p>
          </div>
          <div className="rounded-xl border border-white/10 bg-white/5 p-3">
            <p className="font-dm-sans text-xs text-white/55">Last updated</p>
            <p className="mt-1 font-jetbrains-mono text-lg tabular-nums text-white">{lastUpdatedAt}</p>
          </div>
        </motion.div>

        <div className="relative mt-4 overflow-hidden rounded-2xl border border-[rgba(255,255,255,0.07)]">
          <UnsafeVolunteersMap
            patient={patient}
            volunteer={volunteer}
            volunteerKey={volunteerKey}
            hospitals={hospitals}
            routeDestination={routeDestination}
            volunteerLabel={responderName}
            highlightHospitalPlaceId={assignedHospital?.placeId || null}
            onHospitalsUpdate={(nextHospitals: typeof hospitals) => {
              setHospitals((current) => {
                const currentSerialized = JSON.stringify(current)
                const nextSerialized = JSON.stringify(nextHospitals)
                return currentSerialized === nextSerialized ? current : nextHospitals
              })
            }}
            onRouteUpdate={(route: { mode: 'route' | 'approx' | 'waiting'; distanceKm: number | null; etaMinutes: number | null } | null) => {
              if (!route) {
                setRouteMode(hasVolunteerLocation ? 'approx' : 'waiting')
                return
              }
              setRouteMode(route.mode)
              setDistanceKm(route.distanceKm)
              setEtaMinutes(route.etaMinutes)
              setLastUpdatedAt(new Date().toLocaleTimeString())
            }}
          />
        </div>
      </div>

      {timeline.length > 0 ? (
        <div className="card-base p-4">
          <h3 className="mb-3 font-syne text-xl uppercase tracking-widest text-white">Tracking Timeline</h3>
          <div className="space-y-2">
            {timeline.map((event, index) => (
              <div
                key={`${event.action}-${index}`}
                className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/5 p-3"
              >
                <div>
                  <p className="font-dm-sans text-sm text-white">{event.action.replace(/_/g, ' ').toUpperCase()}</p>
                  <p className="font-dm-sans text-xs text-white/60">{event.actorType}</p>
                </div>
                <p className="font-jetbrains-mono text-xs text-white/60">
                  {new Date(event.timestamp).toLocaleString()}
                </p>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="card-base p-4">
          <div className="mb-3 flex items-center gap-2">
            <ShieldAlert className="h-5 w-5 text-red-primary" />
            <h3 className="font-dm-sans font-600 text-white">Patient details & triage</h3>
          </div>
          <TriageForm
            value={triageForm}
            onChange={onTriageChange}
            onValidChange={onTriageValidChange}
            showErrors={showTriageErrors}
          />
        </div>

        <div className="card-base p-4 md:col-span-2">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="font-dm-sans text-xs text-white/60">Smart Hospital Match</p>
              <h3 className="font-syne text-2xl uppercase tracking-widest">{hospitalMatch.name}</h3>
              <div className="mt-2 flex flex-wrap gap-2">
                <span className="rounded-full border border-red-primary/30 bg-red-primary/15 px-3 py-1 text-xs font-dm-sans font-600 text-white">
                  {hospitalMatch.specialty}
                </span>
                <span className="rounded-full border border-[rgba(255,255,255,0.07)] bg-bg-elevated/30 px-3 py-1 text-xs font-dm-sans font-600 text-white/70">
                  {hospitalMatch.distanceKm > 0 ? `${hospitalMatch.distanceKm.toFixed(1)} km away` : 'Searching nearby'}
                </span>
              </div>
            </div>
            <div className="text-right">
              <p className="font-dm-sans text-xs text-white/60">ETA to hospital</p>
              <p className="font-jetbrains-mono text-3xl leading-none tabular-nums text-red-primary">
                {hospitalMatch.etaMinutes > 0 ? `${hospitalMatch.etaMinutes} min` : '...'}
              </p>
            </div>
          </div>

          <p className="mt-3 font-dm-sans text-sm text-white/70">
            Matched to triage: <span className="font-600 text-white/90">{injuryDetails.description}</span>
            {hospitalMatch.vicinity ? ` | ${hospitalMatch.vicinity}` : ''}
          </p>
        </div>
      </div>

      <div className="card-base p-4">
        <div className="mb-3 flex items-start justify-between gap-3">
          <div className="flex items-center gap-2">
            <Mic className="h-5 w-5 text-red-primary" />
            <h3 className="font-syne text-xl uppercase tracking-widest">Voice First Aid</h3>
          </div>
          <motion.button
            type="button"
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.98 }}
            className="flex items-center gap-2 rounded-xl border border-red-primary/30 bg-red-primary/15 px-3 py-2 text-xs font-dm-sans font-600 text-white"
            onClick={() => speak(firstAidSteps[activeStepIndex]?.text ?? '')}
          >
            <Play className="h-4 w-4" />
            Replay Step
          </motion.button>
        </div>

        <Carousel opts={{ align: 'start' }} orientation="horizontal" setApi={setCarouselApi}>
          <CarouselContent>
            {firstAidSteps.map((step, index) => (
              <CarouselItem key={step.id}>
                <button
                  type="button"
                  onClick={() => setActiveStepIndex(index)}
                  className={`w-full rounded-2xl border p-4 text-left transition-all ${
                    index === activeStepIndex
                      ? 'border-red-primary/50 bg-red-primary/10'
                      : 'border-[rgba(255,255,255,0.07)] bg-bg-elevated/5 hover:bg-bg-elevated/10'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-jetbrains-mono text-2xl leading-none tabular-nums text-red-primary">
                        {index + 1}
                      </p>
                      <p className="mt-1 font-dm-sans text-xs uppercase tracking-wider text-white/60">
                        Step {index + 1}
                      </p>
                    </div>
                    <div className="flex h-10 w-10 items-center justify-center rounded-full border border-red-primary/25 bg-red-primary/15">
                      {index % 2 === 0 ? (
                        <Syringe className="h-5 w-5 text-red-bright" />
                      ) : (
                        <ShieldAlert className="h-5 w-5 text-red-bright" />
                      )}
                    </div>
                  </div>
                  <p className="mt-3 font-dm-sans text-sm leading-relaxed text-white/90">{step.text}</p>
                </button>
              </CarouselItem>
            ))}
          </CarouselContent>
          <CarouselPrevious className="hidden sm:flex" />
          <CarouselNext className="hidden sm:flex" />
        </Carousel>

        <div className="mt-3 flex items-center justify-between gap-3">
          <p className="font-dm-sans text-xs text-white/60">Audio auto-plays each step.</p>
          <p className="font-dm-sans text-xs text-white/60">
            Current: <span className="font-600 text-white/90">{activeStepIndex + 1}</span>/{firstAidSteps.length}
          </p>
        </div>
      </div>

      <motion.button
        type="button"
        whileHover={{ scale: isTriageValid && !isCalling112 ? 1.02 : 1 }}
        whileTap={{ scale: isTriageValid && !isCalling112 ? 0.98 : 1 }}
        onClick={onCall112}
        disabled={!isTriageValid || isCalling112}
        className="fixed bottom-6 left-6 right-6 flex items-center justify-center gap-2 rounded-xl border-2 border-red-primary bg-black py-4 font-syne font-400 tracking-widest text-white transition-all hover:bg-red-primary/10 disabled:cursor-not-allowed disabled:border-white/10 disabled:text-white/45"
      >
        <Phone className="h-5 w-5" />
        {isCalling112 ? 'CALLING 112...' : 'CALL 112'}
      </motion.button>
    </div>
  )
}

function haversineKm(a: [number, number], b: [number, number]) {
  const toRad = (value: number) => (value * Math.PI) / 180
  const radiusKm = 6371
  const dLat = toRad(b[0] - a[0])
  const dLng = toRad(b[1] - a[1])
  const lat1 = toRad(a[0])
  const lat2 = toRad(b[0])
  const sinDLat = Math.sin(dLat / 2)
  const sinDLng = Math.sin(dLng / 2)
  const c = 2 * Math.asin(Math.sqrt(sinDLat * sinDLat + Math.cos(lat1) * Math.cos(lat2) * sinDLng * sinDLng))
  return radiusKm * c
}
