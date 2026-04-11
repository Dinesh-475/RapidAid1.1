'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import {
  CircleMarker,
  MapContainer,
  Marker,
  Popup,
  Polyline,
  TileLayer,
  Tooltip,
  useMap,
  ZoomControl,
} from 'react-leaflet'
import 'leaflet/dist/leaflet.css'
import { motion } from 'framer-motion'
import L, { type LatLngExpression, type LatLngTuple } from 'leaflet'

type HospitalMarker = {
  placeId: string
  name: string
  lat: number
  lng: number
  vicinity?: string
  address?: string
  phone?: string
  distanceKm?: number
}

type RouteSummary = {
  distanceKm: number | null
  etaMinutes: number | null
  mode: 'route' | 'approx' | 'waiting'
  steps?: string[]
}

type NearbyNetworkItem = {
  id: string
  userId: string | null
  volunteerCode: string | null
  role: 'user' | 'driver' | 'volunteer'
  name: string
  phone: string | null
  vehicleType: string | null
  lat: number
  lng: number
  distanceKm: number
  availability: 'online' | 'offline'
  statusLabel: string
  lastSeen: string | null
  isDemo?: boolean
}

type NearbyNetworkPayload = {
  drivers: NearbyNetworkItem[]
  volunteers: NearbyNetworkItem[]
  users: NearbyNetworkItem[]
  summary: {
    driversOnline: number
    volunteersOnline: number
    usersOnline: number
    driversOffline: number
    volunteersOffline: number
    usersOffline: number
  }
}

type LiveIncidentMapProps = {
  patient: LatLngTuple
  volunteer?: LatLngTuple | null
  volunteerKey: string
  patientPhone?: string | null
  volunteerPhone?: string | null
  hospitals?: HospitalMarker[]
  onHospitalsUpdate?: (hospitals: HospitalMarker[]) => void
  onRouteUpdate?: (route: RouteSummary | null) => void
  routeDestination?: LatLngTuple | null
  patientLabel?: string
  volunteerLabel?: string
  highlightHospitalPlaceId?: string | null
  excludeUserId?: string | null
}

const EMPTY_ROUTE: RouteSummary = {
  distanceKm: null,
  etaMinutes: null,
  mode: 'waiting',
}

const EMPTY_NETWORK: NearbyNetworkPayload = {
  drivers: [],
  volunteers: [],
  users: [],
  summary: {
    driversOnline: 0,
    volunteersOnline: 0,
    usersOnline: 0,
    driversOffline: 0,
    volunteersOffline: 0,
    usersOffline: 0,
  },
}

function createPinIcon(variant: 'user' | 'responder' | 'hospital' | 'destination', glyph: string) {
  return L.divIcon({
    className: 'rapid-aid-map-pin-wrapper',
    html: `<div class="rapid-aid-map-pin rapid-aid-map-pin-${variant}"><span>${glyph}</span></div>`,
    iconSize: [34, 44],
    iconAnchor: [17, 40],
    popupAnchor: [0, -30],
    tooltipAnchor: [0, -30],
  })
}

const USER_PIN_ICON = createPinIcon('user', '◎')
const HOSPITAL_PIN_ICON = createPinIcon('hospital', '+')
const DESTINATION_PIN_ICON = createPinIcon('destination', '⌖')

function getResponderPinIcon(label: string) {
  return createPinIcon('responder', label.toLowerCase().includes('driver') ? 'D' : 'V')
}

function isFiniteCoordinate(value: unknown) {
  return typeof value === 'number' && Number.isFinite(value)
}

function isValidTuple(value: unknown): value is LatLngTuple {
  return Array.isArray(value) && value.length === 2 && isFiniteCoordinate(value[0]) && isFiniteCoordinate(value[1])
}

function haversineKm(a: LatLngTuple, b: LatLngTuple) {
  const toRad = (value: number) => (value * Math.PI) / 180
  const earthRadiusKm = 6371
  const dLat = toRad(b[0] - a[0])
  const dLng = toRad(b[1] - a[1])
  const lat1 = toRad(a[0])
  const lat2 = toRad(b[0])
  const sinLat = Math.sin(dLat / 2)
  const sinLng = Math.sin(dLng / 2)
  const distance =
    sinLat * sinLat + Math.cos(lat1) * Math.cos(lat2) * sinLng * sinLng

  return earthRadiusKm * (2 * Math.atan2(Math.sqrt(distance), Math.sqrt(1 - distance)))
}

async function fetchOsrmRoute(origin: LatLngTuple, destination: LatLngTuple, signal: AbortSignal) {
  const url = new URL(
    `https://router.project-osrm.org/route/v1/driving/${origin[1]},${origin[0]};${destination[1]},${destination[0]}`,
  )
  url.searchParams.set('overview', 'full')
  url.searchParams.set('geometries', 'geojson')
  url.searchParams.set('alternatives', 'false')
  url.searchParams.set('steps', 'true')

  const response = await fetch(url.toString(), {
    method: 'GET',
    signal,
    headers: {
      Accept: 'application/json',
    },
  })

  if (!response.ok) {
    throw new Error(`OSRM route request failed with ${response.status}`)
  }

  const payload = (await response.json()) as {
    routes?: Array<{
      distance?: number
      duration?: number
      geometry?: {
        coordinates?: Array<[number, number]>
      }
      legs?: Array<{
        steps?: Array<{
          name?: string
          distance?: number
          maneuver?: {
            type?: string
            modifier?: string
          }
        }>
      }>
    }>
  }

  const route = payload?.routes?.[0]
  const coordinates = Array.isArray(route?.geometry?.coordinates)
    ? route.geometry.coordinates
        .filter((point): point is [number, number] => Array.isArray(point) && point.length === 2)
        .map(([lng, lat]) => [lat, lng] as LatLngTuple)
    : []

  const steps = Array.isArray(route?.legs?.[0]?.steps)
    ? route.legs[0].steps
        .slice(0, 5)
        .map((step) => {
          const maneuverType = String(step?.maneuver?.type || '').replace(/_/g, ' ')
          const modifier = String(step?.maneuver?.modifier || '').replace(/_/g, ' ')
          const roadName = String(step?.name || '').trim()
          const distanceMeters = typeof step?.distance === 'number' ? Math.round(step.distance) : null

          if (maneuverType === 'arrive') {
            return 'Arrive at the selected destination.'
          }

          const prefix = maneuverType ? maneuverType.charAt(0).toUpperCase() + maneuverType.slice(1) : 'Continue'
          const direction = modifier ? ` ${modifier}` : ''
          const road = roadName ? ` onto ${roadName}` : ''
          const distance = distanceMeters ? ` for ${distanceMeters} m` : ''
          return `${prefix}${direction}${road}${distance}.`
        })
        .filter(Boolean)
    : []

  return {
    coordinates,
    summary: {
      distanceKm:
        typeof route?.distance === 'number' ? Number((route.distance / 1000).toFixed(2)) : null,
      etaMinutes:
        typeof route?.duration === 'number' ? Math.max(1, Math.ceil(route.duration / 60)) : null,
      mode: 'route' as const,
      steps,
    },
  }
}

function buildBounds(
  patient: LatLngTuple,
  volunteer: LatLngTuple | null,
  hospitals: HospitalMarker[],
  routeDestination: LatLngTuple | null,
  routeCoordinates: LatLngTuple[],
  nearbyNetwork: NearbyNetworkPayload,
) {
  const points: LatLngExpression[] = [patient]

  if (volunteer) points.push(volunteer)
  if (routeDestination) points.push(routeDestination)
  for (const hospital of hospitals.slice(0, 5)) {
    if (isFiniteCoordinate(hospital.lat) && isFiniteCoordinate(hospital.lng)) {
      points.push([hospital.lat, hospital.lng])
    }
  }
  for (const coordinate of routeCoordinates) {
    points.push(coordinate)
  }
  for (const item of [...nearbyNetwork.drivers, ...nearbyNetwork.volunteers, ...nearbyNetwork.users]) {
    points.push([item.lat, item.lng])
  }

  return L.latLngBounds(points)
}

function MapViewportController({
  patient,
  volunteer,
  hospitals,
  routeDestination,
  routeCoordinates,
  nearbyNetwork,
}: {
  patient: LatLngTuple
  volunteer: LatLngTuple | null
  hospitals: HospitalMarker[]
  routeDestination: LatLngTuple | null
  routeCoordinates: LatLngTuple[]
  nearbyNetwork: NearbyNetworkPayload
}) {
  const map = useMap()

  useEffect(() => {
    const bounds = buildBounds(
      patient,
      volunteer,
      hospitals,
      routeDestination,
      routeCoordinates,
      nearbyNetwork,
    )
    if (!bounds.isValid()) return
    map.fitBounds(bounds, { padding: [40, 40], maxZoom: 15 })
  }, [hospitals, map, nearbyNetwork, patient, routeCoordinates, routeDestination, volunteer])

  return null
}

function markerColors(item: NearbyNetworkItem) {
  if (item.isDemo) {
    return { fill: '#22c55e', stroke: '#dcfce7' }
  }

  if (item.role === 'driver') {
    return item.availability === 'online'
      ? { fill: '#10b981', stroke: '#ecfdf5' }
      : { fill: '#4b5563', stroke: '#d1d5db' }
  }

  if (item.role === 'volunteer') {
    return item.availability === 'online'
      ? { fill: '#f59e0b', stroke: '#fef3c7' }
      : { fill: '#6b7280', stroke: '#e5e7eb' }
  }

  return item.availability === 'online'
    ? { fill: '#06b6d4', stroke: '#cffafe' }
    : { fill: '#64748b', stroke: '#e2e8f0' }
}

function NetworkMarker({ item }: { item: NearbyNetworkItem }) {
  const colors = markerColors(item)
  const roleLabel =
    item.role === 'driver' ? 'Driver' : item.role === 'volunteer' ? 'Volunteer' : 'Registered user'
  const callLabel = item.phone ? 'Call' : roleLabel

  return (
    <CircleMarker
      center={[item.lat, item.lng]}
      radius={item.availability === 'online' ? 7 : 6}
      pathOptions={{
        color: colors.stroke,
        weight: item.availability === 'online' ? 2.5 : 1.5,
        fillColor: colors.fill,
        fillOpacity: item.availability === 'online' ? 0.95 : 0.7,
      }}
    >
      <Tooltip direction="top" offset={[0, -8]} opacity={1}>
        <p className="font-semibold">{callLabel}</p>
      </Tooltip>
      <Popup className="rapid-aid-map-popup" closeButton>
        <div className="min-w-[180px] text-white">
          {item.phone ? (
            <a
              href={`tel:${item.phone}`}
              className="inline-flex w-full items-center justify-center rounded-xl bg-emerald-600 px-3 py-2 text-sm font-medium text-white transition hover:bg-emerald-500"
            >
              Call
            </a>
          ) : (
            <p className="rounded-xl bg-white/8 px-3 py-2 text-sm text-white/70">
              Phone number is not available yet.
            </p>
          )}
        </div>
      </Popup>
    </CircleMarker>
  )
}

function HospitalMarkerPopup({
  hospital,
  origin,
  highlighted,
}: {
  hospital: HospitalMarker
  origin: LatLngTuple
  highlighted: boolean
}) {
  const directionsUrl = `https://www.openstreetmap.org/directions?engine=fossgis_osrm_car&route=${origin[0]}%2C${origin[1]}%3B${hospital.lat}%2C${hospital.lng}`
  const etaMinutes =
    typeof hospital.distanceKm === 'number' ? Math.max(1, Math.ceil((hospital.distanceKm / 30) * 60)) : null
  const areaLabel = (() => {
    const source = String(hospital.address || hospital.vicinity || '').trim()
    if (!source) return null
    const parts = source.split(',').map((part) => part.trim()).filter(Boolean)
    return parts.slice(0, 2).join(', ') || source
  })()

  return (
    <Marker
      position={[hospital.lat, hospital.lng]}
      icon={highlighted ? DESTINATION_PIN_ICON : HOSPITAL_PIN_ICON}
    >
      <Tooltip
        permanent
        direction="top"
        offset={[0, -30]}
        opacity={1}
        className={`rapid-aid-map-label ${highlighted ? 'rapid-aid-map-label-destination' : 'rapid-aid-map-label-hospital'}`}
      >
        {highlighted ? `Destination • ${hospital.name}` : hospital.name}
      </Tooltip>
      <Popup className="rapid-aid-map-popup" closeButton>
        <div className="min-w-[260px] space-y-4 text-white">
          <div>
            <p className="text-xs uppercase tracking-[0.18em] text-white/55">
              {highlighted ? 'Selected destination' : 'Nearby hospital'}
            </p>
            <p className="mt-1 text-lg font-semibold text-white">{hospital.name}</p>
            {areaLabel ? <p className="mt-1 text-sm text-white/75">{areaLabel}</p> : null}
            <p className="mt-2 text-sm leading-6 text-white/68">
              {hospital.address || hospital.vicinity || 'Address not available'}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2">
              <p className="text-[10px] uppercase tracking-[0.18em] text-white/45">Distance</p>
              <p className="mt-1 text-sm font-semibold text-white">
                {typeof hospital.distanceKm === 'number' ? `${hospital.distanceKm.toFixed(1)} km` : 'Updating'}
              </p>
            </div>
            <div className="rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2">
              <p className="text-[10px] uppercase tracking-[0.18em] text-white/45">ETA</p>
              <p className="mt-1 text-sm font-semibold text-white">
                {etaMinutes ? `${etaMinutes} min` : 'Updating'}
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2">
            <p className="text-[10px] uppercase tracking-[0.18em] text-white/45">Contact</p>
            <p className="mt-1 text-sm text-white/78">{hospital.phone || 'Phone number not available'}</p>
          </div>

          <div className="flex flex-wrap gap-2">
            {hospital.phone ? (
              <a
                href={`tel:${hospital.phone}`}
                className="inline-flex items-center justify-center rounded-xl bg-emerald-600 px-3 py-2 text-sm font-medium text-white transition hover:bg-emerald-500"
              >
                Call hospital
              </a>
            ) : null}
            <a
              href={directionsUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center justify-center rounded-xl bg-slate-900 px-3 py-2 text-sm font-medium text-white transition hover:bg-slate-700"
            >
              Open route
            </a>
          </div>
        </div>
      </Popup>
    </Marker>
  )
}

function MapOverlay({
  network,
  hospitalsCount,
}: {
  network: NearbyNetworkPayload
  hospitalsCount: number
}) {
  return (
    <motion.div
      aria-hidden
      className="pointer-events-none absolute inset-0 z-[1000]"
      initial={{ opacity: 0.7 }}
      animate={{ opacity: 1 }}
    >
      <div className="absolute left-3 top-3 rounded-2xl border border-white/12 bg-black/70 px-3 py-3 shadow-[0_18px_60px_rgba(0,0,0,0.35)] backdrop-blur">
        <p className="text-[10px] uppercase tracking-[0.22em] text-white/55">Live map</p>
        <div className="mt-2 flex flex-wrap gap-2 text-[11px] text-white/75">
          <span className="rounded-full border border-red-400/25 bg-red-500/10 px-2 py-1">Patient</span>
          <span className="rounded-full border border-blue-400/25 bg-blue-500/10 px-2 py-1">Assigned responder</span>
          <span className="rounded-full border border-amber-400/25 bg-amber-500/10 px-2 py-1">Volunteers</span>
          <span className="rounded-full border border-emerald-400/25 bg-emerald-500/10 px-2 py-1">Drivers</span>
          <span className="rounded-full border border-cyan-400/25 bg-cyan-500/10 px-2 py-1">Registered users</span>
          <span className="rounded-full border border-yellow-200/25 bg-yellow-400/10 px-2 py-1">
            Hospitals: {hospitalsCount}
          </span>
        </div>
      </div>

      <div className="absolute bottom-3 left-3 rounded-2xl border border-white/12 bg-black/72 px-3 py-3 shadow-[0_18px_60px_rgba(0,0,0,0.35)] backdrop-blur">
        <p className="text-[10px] uppercase tracking-[0.22em] text-white/55">Nearby network</p>
        <div className="mt-2 grid grid-cols-3 gap-2 text-[11px] text-white/80">
          <div className="rounded-xl border border-white/10 bg-white/[0.03] px-2 py-2">
            <p className="text-white/55">Drivers</p>
            <p>{network.summary.driversOnline} online / {network.summary.driversOffline} offline</p>
          </div>
          <div className="rounded-xl border border-white/10 bg-white/[0.03] px-2 py-2">
            <p className="text-white/55">Volunteers</p>
            <p>{network.summary.volunteersOnline} online / {network.summary.volunteersOffline} offline</p>
          </div>
          <div className="rounded-xl border border-white/10 bg-white/[0.03] px-2 py-2">
            <p className="text-white/55">Users</p>
            <p>{network.summary.usersOnline} online / {network.summary.usersOffline} offline</p>
          </div>
        </div>
      </div>

      <div className="absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-black/45 to-transparent" />
      <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black/35 to-transparent" />
    </motion.div>
  )
}

export function LiveIncidentMap({
  patient,
  volunteer = null,
  volunteerKey,
  patientPhone = null,
  volunteerPhone = null,
  hospitals = [],
  onHospitalsUpdate,
  onRouteUpdate,
  routeDestination = null,
  patientLabel = 'User / Patient',
  volunteerLabel = 'Volunteer / Driver',
  highlightHospitalPlaceId = null,
  excludeUserId = null,
}: LiveIncidentMapProps) {
  const [routeCoordinates, setRouteCoordinates] = useState<LatLngTuple[]>([])
  const [nearbyNetwork, setNearbyNetwork] = useState<NearbyNetworkPayload>(EMPTY_NETWORK)
  const [routeBanner, setRouteBanner] = useState<RouteSummary | null>(null)
  const routeRequestRef = useRef<{
    requestedAt: number
    origin: LatLngTuple | null
    destination: LatLngTuple | null
    summary: RouteSummary | null
  }>({
    requestedAt: 0,
    origin: null,
    destination: null,
    summary: null,
  })

  const validPatient = isValidTuple(patient) ? patient : ([12.9716, 77.5946] as LatLngTuple)
  const validVolunteer = isValidTuple(volunteer) ? volunteer : null
  const validRouteDestination = isValidTuple(routeDestination) ? routeDestination : null
  const activeRouteDestination =
    validRouteDestination &&
    (validVolunteer ||
      validRouteDestination[0] !== validPatient[0] ||
      validRouteDestination[1] !== validPatient[1])
      ? validRouteDestination
      : null
  const origin = validVolunteer || validPatient
  const responderPinIcon = useMemo(() => getResponderPinIcon(volunteerLabel), [volunteerLabel])

  useEffect(() => {
    if (!onHospitalsUpdate || !isValidTuple(validPatient)) return

    const controller = new AbortController()
    const params = new URLSearchParams({
      lat: String(validPatient[0]),
      lng: String(validPatient[1]),
      radius: '5000',
    })

    void (async () => {
      try {
        const response = await fetch(`/api/hospitals?${params.toString()}`, {
          method: 'GET',
          signal: controller.signal,
        })
        if (!response.ok) {
          throw new Error(`Hospitals request failed with ${response.status}`)
        }
        const payload = (await response.json()) as { hospitals?: HospitalMarker[] }
        onHospitalsUpdate(payload?.hospitals || [])
      } catch {
        if (!controller.signal.aborted) {
          onHospitalsUpdate([])
        }
      }
    })()

    return () => controller.abort()
  }, [onHospitalsUpdate, validPatient])

  useEffect(() => {
    let activeController: AbortController | null = null

    const loadNearbyNetwork = async () => {
      activeController?.abort()
      const controller = new AbortController()
      activeController = controller

      const params = new URLSearchParams({
        lat: String(validPatient[0]),
        lng: String(validPatient[1]),
        radius: '5000',
        limit: '6',
      })
      if (excludeUserId) {
        params.set('excludeUserId', excludeUserId)
      }

      try {
        const response = await fetch(`/api/nearby-network?${params.toString()}`, {
          method: 'GET',
          signal: controller.signal,
        })
        if (!response.ok) {
          throw new Error(`Nearby network request failed with ${response.status}`)
        }
        const payload = (await response.json()) as NearbyNetworkPayload
        setNearbyNetwork(payload || EMPTY_NETWORK)
      } catch {
        if (!controller.signal.aborted) {
          setNearbyNetwork(EMPTY_NETWORK)
        }
      }
    }

    void loadNearbyNetwork()
    const intervalId = window.setInterval(() => {
      void loadNearbyNetwork()
    }, 5000)

    return () => {
      window.clearInterval(intervalId)
      activeController?.abort()
    }
  }, [excludeUserId, validPatient[0], validPatient[1]])

  useEffect(() => {
    if (!onRouteUpdate) return
    if (!activeRouteDestination) {
      routeRequestRef.current = {
        requestedAt: 0,
        origin: null,
        destination: null,
        summary: null,
      }
      setRouteCoordinates([])
      setRouteBanner(validVolunteer ? null : EMPTY_ROUTE)
      onRouteUpdate(validVolunteer ? null : EMPTY_ROUTE)
      return
    }

    const lastRoute = routeRequestRef.current
    const now = Date.now()
    const movedOriginMeters = lastRoute.origin
      ? haversineKm(lastRoute.origin, origin) * 1000
      : Number.POSITIVE_INFINITY
    const movedDestinationMeters = lastRoute.destination
      ? haversineKm(lastRoute.destination, activeRouteDestination) * 1000
      : Number.POSITIVE_INFINITY

    const shouldRecompute =
      now - lastRoute.requestedAt >= 10000 ||
      movedOriginMeters > 100 ||
      movedDestinationMeters > 100 ||
      !lastRoute.summary

    if (!shouldRecompute && lastRoute.summary) {
      setRouteBanner(lastRoute.summary)
      onRouteUpdate(lastRoute.summary)
      return
    }

    const controller = new AbortController()

    void (async () => {
      try {
        const nextRoute = await fetchOsrmRoute(origin, activeRouteDestination, controller.signal)
        setRouteCoordinates(nextRoute.coordinates)
        routeRequestRef.current = {
          requestedAt: Date.now(),
          origin,
          destination: activeRouteDestination,
          summary: nextRoute.summary,
        }
        setRouteBanner(nextRoute.summary)
        onRouteUpdate(nextRoute.summary)
      } catch {
        if (controller.signal.aborted) return
        const distanceKm = haversineKm(origin, activeRouteDestination)
        const fallbackSummary: RouteSummary = {
          distanceKm: Number(distanceKm.toFixed(2)),
          etaMinutes: Math.max(1, Math.ceil((distanceKm / 32) * 60)),
          mode: 'approx',
          steps: [
            'Head toward the selected destination using the highlighted route.',
            'Stay on the main roads and follow local hospital signboards.',
            'Reach the marked hospital entrance or emergency bay.',
          ],
        }
        setRouteCoordinates([])
        routeRequestRef.current = {
          requestedAt: Date.now(),
          origin,
          destination: activeRouteDestination,
          summary: fallbackSummary,
        }
        setRouteBanner(fallbackSummary)
        onRouteUpdate(fallbackSummary)
      }
    })()

    return () => controller.abort()
  }, [activeRouteDestination, onRouteUpdate, origin, validVolunteer])

  const visibleHospitals = useMemo(
    () =>
      hospitals
        .filter((hospital) => isFiniteCoordinate(hospital.lat) && isFiniteCoordinate(hospital.lng))
        .slice(0, 5),
    [hospitals],
  )
  const highlightedHospital = useMemo(
    () => visibleHospitals.find((hospital) => hospital.placeId === highlightHospitalPlaceId) || null,
    [highlightHospitalPlaceId, visibleHospitals],
  )
  return (
    <MapContainer
      center={validPatient}
      zoom={13}
      scrollWheelZoom
      zoomControl={false}
      style={{ height: '32rem', width: '100%' }}
      className="bg-slate-200"
    >
      <ZoomControl position="bottomright" />
      <TileLayer
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        attribution="&copy; OpenStreetMap contributors"
      />

      <MapViewportController
        patient={validPatient}
        volunteer={validVolunteer}
        hospitals={visibleHospitals}
        routeDestination={activeRouteDestination}
        routeCoordinates={routeCoordinates}
        nearbyNetwork={nearbyNetwork}
      />

      {routeCoordinates.length > 1 ? (
        <>
          <Polyline positions={routeCoordinates} pathOptions={{ color: '#0f172a', weight: 9, opacity: 0.7 }} />
          <Polyline positions={routeCoordinates} pathOptions={{ color: '#38bdf8', weight: 5, opacity: 0.96 }} />
        </>
      ) : null}

      <Marker position={validPatient} icon={USER_PIN_ICON}>
        <Tooltip
          permanent
          direction="top"
          offset={[0, -30]}
          opacity={1}
          className="rapid-aid-map-label rapid-aid-map-label-user"
        >
          {patientLabel}
        </Tooltip>
        <Popup className="rapid-aid-map-popup" closeButton>
          <div className="min-w-[220px] space-y-3 text-white">
            <div>
              <p className="text-xs uppercase tracking-[0.18em] text-white/55">Origin</p>
              <p className="mt-1 text-base font-semibold text-white">{patientLabel}</p>
              <p className="mt-1 text-sm text-white/70">
                Live location marker for the person who requested help.
              </p>
            </div>
            {patientPhone ? (
              <a
                href={`tel:${patientPhone}`}
                className="inline-flex w-full items-center justify-center rounded-xl bg-red-600 px-3 py-2 text-sm font-medium text-white transition hover:bg-red-500"
              >
                Call user
              </a>
            ) : null}
          </div>
        </Popup>
      </Marker>

      {validVolunteer ? (
        <Marker
          key={volunteerKey}
          position={validVolunteer}
          icon={responderPinIcon}
        >
          <Tooltip
            permanent
            direction="top"
            offset={[0, -30]}
            opacity={1}
            className="rapid-aid-map-label rapid-aid-map-label-responder"
          >
            {volunteerLabel}
          </Tooltip>
          <Popup className="rapid-aid-map-popup" closeButton>
            <div className="min-w-[220px] space-y-3 text-white">
              <div>
                <p className="text-xs uppercase tracking-[0.18em] text-white/55">Assigned responder</p>
                <p className="mt-1 text-base font-semibold text-white">{volunteerLabel}</p>
                <p className="mt-1 text-sm text-white/70">
                  Tap this marker anytime to track the live assigned responder route.
                </p>
              </div>
              {volunteerPhone ? (
                <a
                  href={`tel:${volunteerPhone}`}
                  className="inline-flex w-full items-center justify-center rounded-xl bg-blue-600 px-3 py-2 text-sm font-medium text-white transition hover:bg-blue-500"
                >
                  Call
                </a>
              ) : (
                <p className="rounded-xl bg-white/8 px-3 py-2 text-sm text-white/70">
                  Phone number is not available yet.
                </p>
              )}
            </div>
          </Popup>
        </Marker>
      ) : null}

      {visibleHospitals.map((hospital) => {
        const highlighted = Boolean(highlightHospitalPlaceId && hospital.placeId === highlightHospitalPlaceId)
        return (
          <HospitalMarkerPopup
            key={hospital.placeId}
            hospital={hospital}
            origin={origin}
            highlighted={highlighted}
          />
        )
      })}

      {[...nearbyNetwork.drivers, ...nearbyNetwork.volunteers, ...nearbyNetwork.users]
        .filter((item) => !(validVolunteer && item.lat === validVolunteer[0] && item.lng === validVolunteer[1]))
        .map((item) => (
          <NetworkMarker key={`${item.role}-${item.id}`} item={item} />
        ))}

      <MapOverlay
        network={nearbyNetwork}
        hospitalsCount={visibleHospitals.length}
      />
    </MapContainer>
  )
}
