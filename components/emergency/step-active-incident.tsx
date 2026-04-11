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
import { rankHospitalsForTriage, type HospitalCompareMode } from '@/lib/hospital-match'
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
  phone?: string | null
  lat?: number | null
  lng?: number | null
  distanceKm?: number
  vicinity?: string | null
  reason?: string | null
  etaMinutes?: number | null
  matchScore?: number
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
      phone?: string | null
    }>
  >([])
  const [etaMinutes, setEtaMinutes] = useState<number | null>(null)
  const [distanceKm, setDistanceKm] = useState<number | null>(null)
  const [lastUpdatedAt, setLastUpdatedAt] = useState<string>('Waiting for responder')
  const [responderName, setResponderName] = useState<string>('Responder')
  const [responderPhone, setResponderPhone] = useState<string | null>(null)
  const [assignedHospital, setAssignedHospital] = useState<HospitalCardItem | null>(null)
  const [hospitalCompareMode, setHospitalCompareMode] = useState<HospitalCompareMode>('shortest_distance')
  const [liveStatus, setLiveStatus] = useState<
    'pending' | 'assigned' | 'arrived_pickup' | 'en_route_hospital' | 'completed' | 'cancelled' | null
  >(null)
  const [timeline, setTimeline] = useState<Array<{ action: string; actorType: string; timestamp: string }>>([])
  const [routeMode, setRouteMode] = useState<'route' | 'approx' | 'waiting'>('waiting')
  const [routeSteps, setRouteSteps] = useState<string[]>([])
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

  const bestFitHospitals = useMemo(
    () => rankHospitalsForTriage(hospitals, triageForm, 'best_fit'),
    [hospitals, triageForm],
  )
  const shortestRouteHospitals = useMemo(
    () => rankHospitalsForTriage(hospitals, triageForm, 'shortest_distance'),
    [hospitals, triageForm],
  )
  const rankedHospitals = useMemo(
    () => rankHospitalsForTriage(hospitals, triageForm, hospitalCompareMode),
    [hospitalCompareMode, hospitals, triageForm],
  )
  const bestFitRecommendation = bestFitHospitals[0] || null
  const shortestRouteRecommendation = shortestRouteHospitals[0] || null

  const hospitalMatch = useMemo(() => {
    const specialties: Record<string, string> = {
      heart_attack: 'Cardiology ready',
      road_accident: 'Trauma-ready ER',
      burns: 'Burn care capable',
      fall_injury: 'Orthopedic trauma ready',
      drowning: 'Critical care ready',
      other: 'Emergency medicine',
    }

    const nearestHospital = (assignedHospital || rankedHospitals[0] || hospitals[0]) as HospitalCardItem | undefined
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
        phone: null,
        reason: 'Hospital comparison is still loading.',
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
      phone: nearestHospital.phone || null,
      reason: 'reason' in nearestHospital && typeof nearestHospital.reason === 'string'
        ? nearestHospital.reason
        : hospitalCompareMode === 'shortest_distance'
          ? 'Sorted by the shortest route from the incident scene.'
          : 'Sorted by injury fit and nearest emergency access.',
    }
  }, [assignedHospital, rankedHospitals, hospitals, injuryDetails.injuryType, location.lat, location.lng, hospitalCompareMode])
  const selectedHospitalPlaceId = assignedHospital?.placeId || hospitalMatch.placeId || null
  const hospitalChoicePrompt = assignedHospital?.name
    ? `${assignedHospital.name} is selected right now. You can switch to another hospital below if needed.`
    : 'Choose the hospital responders should target. RapidAid recommends the shortest route first and also highlights the best injury fit.'
  const routeStatusLabel =
    routeMode === 'route' ? 'Exact mapped route' : routeMode === 'approx' ? 'Fallback route estimate' : 'Route waiting'
  const routeSummarySteps = routeSteps.length
    ? routeSteps
    : routeMode === 'waiting'
      ? ['Choose a hospital to show the exact route from the scene to the hospital entrance.']
      : [
          `Head from the current scene toward ${hospitalMatch.name}.`,
          'Stay on the fastest main roads and keep tracking the highlighted route on the map.',
          'Reach the hospital emergency entrance or casualty drop-off area.',
        ]

  useEffect(() => {
    const nextHospital =
      assignedHospital ||
      (rankedHospitals[0]
        ? {
            placeId: rankedHospitals[0].placeId,
            name: rankedHospitals[0].name,
            address: rankedHospitals[0].address || rankedHospitals[0].vicinity || null,
            phone: rankedHospitals[0].phone || null,
            lat: rankedHospitals[0].lat,
            lng: rankedHospitals[0].lng,
          }
        : null)
    onSelectedHospitalChange?.(nextHospital)
  }, [assignedHospital, rankedHospitals, onSelectedHospitalChange])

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
      setRouteSteps([])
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
          setRouteSteps([])
          setLastUpdatedAt(new Date().toLocaleTimeString())
        } else {
          setVolunteer(null)
          setRouteMode('waiting')
          setDistanceKm(null)
          setEtaMinutes(null)
          setRouteSteps([])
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
    (!hasVolunteerLocation || liveStatus === 'en_route_hospital') &&
    typeof hospitalMatch.lat === 'number' &&
    typeof hospitalMatch.lng === 'number'
      ? ([hospitalMatch.lat, hospitalMatch.lng] as [number, number])
      : patient
  const routePlaceMessage = hasVolunteerLocation
    ? liveStatus === 'en_route_hospital'
      ? `Live hospital handoff route to ${hospitalMatch.name}.`
      : triageForm.helpingSomeoneElse
        ? `${responderName} is travelling to the pinned incident scene you reported.`
        : `${responderName} is travelling to the user location.`
    : triageForm.helpingSomeoneElse
      ? `Pinned scene route preview from the reported incident location to ${hospitalMatch.name}.`
      : `Fastest route preview from the patient location to ${hospitalMatch.name}.`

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
                Call responder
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
            volunteerPhone={responderPhone}
            hospitals={hospitals}
            routeDestination={routeDestination}
            patientLabel={triageForm.helpingSomeoneElse ? 'Pinned incident scene' : 'User / Patient'}
            volunteerLabel={responderName}
            highlightHospitalPlaceId={selectedHospitalPlaceId}
            onHospitalsUpdate={(nextHospitals: typeof hospitals) => {
              setHospitals((current) => {
                const currentSerialized = JSON.stringify(current)
                const nextSerialized = JSON.stringify(nextHospitals)
                return currentSerialized === nextSerialized ? current : nextHospitals
              })
            }}
            onRouteUpdate={(route: { mode: 'route' | 'approx' | 'waiting'; distanceKm: number | null; etaMinutes: number | null; steps?: string[] } | null) => {
              if (!route) {
                setRouteMode(hasVolunteerLocation ? 'approx' : 'waiting')
                setRouteSteps([])
                return
              }
              setRouteMode(route.mode)
              setDistanceKm(route.distanceKm)
              setEtaMinutes(route.etaMinutes)
              setRouteSteps(Array.isArray(route.steps) ? route.steps : [])
              setLastUpdatedAt(new Date().toLocaleTimeString())
            }}
          />
        </div>
        <p className="mt-3 text-xs text-white/55">
          Tap the dark hospital, driver, or volunteer markers on the map to see live details, call actions, and the current route.
        </p>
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
              <p className="font-dm-sans text-xs text-white/60">Hospital Selection</p>
              <h3 className="font-syne text-2xl uppercase tracking-widest text-white">Which Hospital Should We Choose?</h3>
              <p className="mt-2 max-w-2xl font-dm-sans text-sm leading-6 text-white/65">{hospitalChoicePrompt}</p>
              <div className="mt-2 flex flex-wrap gap-2">
                <span className="rounded-full border border-red-primary/30 bg-red-primary/15 px-3 py-1 text-xs font-dm-sans font-600 text-white">
                  Selected: {hospitalMatch.name}
                </span>
                <span className="rounded-full border border-[rgba(255,255,255,0.07)] bg-bg-elevated/30 px-3 py-1 text-xs font-dm-sans font-600 text-white/70">
                  {hospitalMatch.distanceKm > 0 ? `${hospitalMatch.distanceKm.toFixed(1)} km away` : 'Searching nearby'}
                </span>
                <span className="rounded-full border border-white/10 bg-white/[0.03] px-3 py-1 text-xs font-dm-sans font-600 text-white/70">
                  {routeStatusLabel}
                </span>
              </div>
            </div>
            <div className="text-right">
              <p className="font-dm-sans text-xs text-white/60">ETA to chosen hospital</p>
              <p className="font-jetbrains-mono text-3xl leading-none tabular-nums text-red-primary">
                {hospitalMatch.etaMinutes > 0 ? `${hospitalMatch.etaMinutes} min` : '...'}
              </p>
            </div>
          </div>

          <div className="mt-4 grid gap-3 lg:grid-cols-2">
            {shortestRouteRecommendation ? (
              <button
                type="button"
                onClick={() => {
                  setHospitalCompareMode('shortest_distance')
                  setAssignedHospital(shortestRouteRecommendation)
                }}
                className={`rounded-2xl border p-4 text-left transition ${
                  selectedHospitalPlaceId === shortestRouteRecommendation.placeId
                    ? 'border-emerald-400/45 bg-emerald-500/12'
                    : 'border-emerald-400/20 bg-emerald-500/[0.06] hover:border-emerald-400/35'
                }`}
              >
                <p className="font-dm-sans text-[11px] uppercase tracking-[0.22em] text-emerald-200/80">
                  Recommended shortest route
                </p>
                <p className="mt-2 font-dm-sans text-lg font-semibold text-white">{shortestRouteRecommendation.name}</p>
                <p className="mt-1 font-dm-sans text-sm text-white/65">{shortestRouteRecommendation.reason}</p>
                <div className="mt-3 flex flex-wrap gap-2 text-xs text-white/75">
                  <span className="rounded-full border border-white/10 bg-black/20 px-2.5 py-1">
                    {typeof shortestRouteRecommendation.distanceKm === 'number'
                      ? `${shortestRouteRecommendation.distanceKm.toFixed(1)} km`
                      : 'Distance loading'}
                  </span>
                  <span className="rounded-full border border-white/10 bg-black/20 px-2.5 py-1">
                    {shortestRouteRecommendation.etaMinutes ? `${shortestRouteRecommendation.etaMinutes} min` : 'ETA loading'}
                  </span>
                </div>
              </button>
            ) : null}

            {bestFitRecommendation ? (
              <button
                type="button"
                onClick={() => {
                  setHospitalCompareMode('best_fit')
                  setAssignedHospital(bestFitRecommendation)
                }}
                className={`rounded-2xl border p-4 text-left transition ${
                  selectedHospitalPlaceId === bestFitRecommendation.placeId
                    ? 'border-sky-400/45 bg-sky-500/12'
                    : 'border-sky-400/20 bg-sky-500/[0.06] hover:border-sky-400/35'
                }`}
              >
                <p className="font-dm-sans text-[11px] uppercase tracking-[0.22em] text-sky-100/80">
                  Recommended injury fit
                </p>
                <p className="mt-2 font-dm-sans text-lg font-semibold text-white">{bestFitRecommendation.name}</p>
                <p className="mt-1 font-dm-sans text-sm text-white/65">{bestFitRecommendation.reason}</p>
                <div className="mt-3 flex flex-wrap gap-2 text-xs text-white/75">
                  <span className="rounded-full border border-white/10 bg-black/20 px-2.5 py-1">
                    {typeof bestFitRecommendation.distanceKm === 'number'
                      ? `${bestFitRecommendation.distanceKm.toFixed(1)} km`
                      : 'Distance loading'}
                  </span>
                  <span className="rounded-full border border-white/10 bg-black/20 px-2.5 py-1">
                    {bestFitRecommendation.etaMinutes ? `${bestFitRecommendation.etaMinutes} min` : 'ETA loading'}
                  </span>
                </div>
              </button>
            ) : null}
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setHospitalCompareMode('best_fit')}
              className={`rounded-full border px-3 py-2 text-xs font-dm-sans ${
                hospitalCompareMode === 'best_fit'
                  ? 'border-sky-400/40 bg-sky-500/15 text-sky-100'
                  : 'border-white/10 bg-white/[0.03] text-white/70'
              }`}
            >
              Best for injury
            </button>
            <button
              type="button"
              onClick={() => setHospitalCompareMode('shortest_distance')}
              className={`rounded-full border px-3 py-2 text-xs font-dm-sans ${
                hospitalCompareMode === 'shortest_distance'
                  ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-100'
                  : 'border-white/10 bg-white/[0.03] text-white/70'
              }`}
            >
              Shortest distance
            </button>
          </div>

          <p className="mt-3 font-dm-sans text-sm text-white/70">
            Matched to triage: <span className="font-600 text-white/90">{injuryDetails.description}</span>
            {hospitalMatch.vicinity ? ` | ${hospitalMatch.vicinity}` : ''}
          </p>
          <p className="mt-2 font-dm-sans text-sm text-white/60">{hospitalMatch.reason}</p>
          <p className="mt-2 font-dm-sans text-sm text-sky-100/80">{routePlaceMessage}</p>
          {hospitalMatch.phone ? (
            <a
              href={`tel:${hospitalMatch.phone}`}
              className="mt-3 inline-flex items-center rounded-lg border border-emerald-500/35 bg-emerald-500/15 px-3 py-2 text-xs text-emerald-200"
            >
              Call hospital: {hospitalMatch.phone}
            </a>
          ) : null}

          {rankedHospitals.length > 0 ? (
            <div className="mt-4 space-y-3">
              {rankedHospitals.slice(0, 3).map((hospital, index) => {
                const isSelected = selectedHospitalPlaceId === hospital.placeId
                return (
                  <div
                    key={hospital.placeId || `${hospital.name}-${index}`}
                    className={`rounded-xl border p-3 ${
                      isSelected ? 'border-sky-400/40 bg-sky-500/10' : 'border-white/10 bg-white/[0.03]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="font-dm-sans text-sm font-semibold text-white">{hospital.name}</p>
                        <div className="mt-2 flex flex-wrap gap-2">
                          {hospital.placeId === shortestRouteRecommendation?.placeId ? (
                            <span className="rounded-full border border-emerald-400/30 bg-emerald-500/15 px-2.5 py-1 text-[11px] text-emerald-100">
                              Shortest route
                            </span>
                          ) : null}
                          {hospital.placeId === bestFitRecommendation?.placeId ? (
                            <span className="rounded-full border border-sky-400/30 bg-sky-500/15 px-2.5 py-1 text-[11px] text-sky-100">
                              Best injury fit
                            </span>
                          ) : null}
                          {isSelected ? (
                            <span className="rounded-full border border-white/20 bg-white/10 px-2.5 py-1 text-[11px] text-white">
                              Chosen hospital
                            </span>
                          ) : null}
                        </div>
                        <p className="mt-1 font-dm-sans text-xs text-white/60">
                          {hospital.address || hospital.vicinity || 'Address unavailable'}
                        </p>
                        <p className="mt-2 font-dm-sans text-xs text-white/45">{hospital.reason}</p>
                      </div>
                      <div className="text-right">
                        <p className="font-jetbrains-mono text-sm text-white">
                          {typeof hospital.distanceKm === 'number' ? `${hospital.distanceKm.toFixed(1)} km` : '--'}
                        </p>
                        <p className="mt-1 font-dm-sans text-xs text-white/45">
                          {hospital.etaMinutes ? `${hospital.etaMinutes} min` : 'ETA --'}
                        </p>
                      </div>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => setAssignedHospital(hospital)}
                        className={`rounded-lg border px-3 py-2 text-xs ${
                          isSelected
                            ? 'border-sky-400/40 bg-sky-500/15 text-sky-100'
                            : 'border-white/10 bg-white/[0.03] text-white/75'
                        }`}
                      >
                        {isSelected ? 'Chosen for route' : 'Choose hospital'}
                      </button>
                      {hospital.phone ? (
                        <a
                          href={`tel:${hospital.phone}`}
                          className="rounded-lg border border-emerald-500/35 bg-emerald-500/15 px-3 py-2 text-xs text-emerald-200"
                        >
                          Call
                        </a>
                      ) : null}
                    </div>
                  </div>
                )
              })}
            </div>
          ) : null}

          <div className="mt-4 rounded-2xl border border-white/10 bg-white/[0.03] p-4">
            <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
              <div>
                <p className="font-dm-sans text-xs uppercase tracking-[0.22em] text-white/45">Exact Route To Hospital</p>
                <h4 className="mt-2 font-dm-sans text-lg font-semibold text-white">{hospitalMatch.name}</h4>
                <p className="mt-1 max-w-2xl font-dm-sans text-sm leading-6 text-white/62">
                  The map above is now centered on the selected hospital and draws the current best route from the scene.
                </p>
              </div>
              <div className="text-left md:text-right">
                <p className="font-dm-sans text-xs text-white/50">Current route mode</p>
                <p className="mt-1 font-dm-sans text-sm text-white">{routeStatusLabel}</p>
              </div>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-white/10 bg-black/20 p-3">
                <p className="font-dm-sans text-xs text-white/50">Chosen hospital</p>
                <p className="mt-1 font-dm-sans text-sm text-white">{hospitalMatch.name}</p>
              </div>
              <div className="rounded-xl border border-white/10 bg-black/20 p-3">
                <p className="font-dm-sans text-xs text-white/50">Route distance</p>
                <p className="mt-1 font-jetbrains-mono text-sm text-white">
                  {distanceKm !== null ? `${distanceKm.toFixed(2)} km` : hospitalMatch.distanceKm > 0 ? `${hospitalMatch.distanceKm.toFixed(2)} km` : '--'}
                </p>
              </div>
              <div className="rounded-xl border border-white/10 bg-black/20 p-3">
                <p className="font-dm-sans text-xs text-white/50">Route ETA</p>
                <p className="mt-1 font-jetbrains-mono text-sm text-white">
                  {etaMinutes !== null ? `${etaMinutes} min` : hospitalMatch.etaMinutes > 0 ? `${hospitalMatch.etaMinutes} min` : '--'}
                </p>
              </div>
            </div>

            <div className="mt-4 space-y-2">
              {routeSummarySteps.map((step, index) => (
                <div
                  key={`${selectedHospitalPlaceId || 'hospital'}-step-${index}`}
                  className="flex items-start gap-3 rounded-xl border border-white/10 bg-black/20 px-3 py-3"
                >
                  <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-sky-400/30 bg-sky-500/10 font-jetbrains-mono text-xs text-sky-100">
                    {index + 1}
                  </div>
                  <p className="font-dm-sans text-sm leading-6 text-white/78">{step}</p>
                </div>
              ))}
            </div>
          </div>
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
