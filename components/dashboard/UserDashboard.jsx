'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { useAuth } from '@/hooks/useAuth'
import DashboardShell from '@/components/dashboard/DashboardShell'
import { VolunteersMap } from '@/components/emergency/VolunteersMap'
import { getNearbyHospitals } from '@/lib/HospitalService'
import { getAccessToken } from '@/lib/auth'
import { rankHospitalsForTriage } from '@/lib/hospital-match'
import { subscribeToRealtime } from '@/lib/realtime-client'
import { getSosStatusLabel, normalizeSosStatus } from '@/lib/sos'

function haversineKm(a, b) {
  const toRad = (value) => (value * Math.PI) / 180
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

export default function UserDashboard() {
  const { user, logout } = useAuth()
  const [activeSOS, setActiveSOS] = useState(null)
  const [currentUserLocation, setCurrentUserLocation] = useState(null)
  const [selectedHospitalPreviewId, setSelectedHospitalPreviewId] = useState(null)
  const [rideStatusData, setRideStatusData] = useState(null)
  const [hospitals, setHospitals] = useState([])
  const [hospitalCompareMode, setHospitalCompareMode] = useState('best_fit')
  const [nearbyNetwork, setNearbyNetwork] = useState({ drivers: [], volunteers: [], users: [], summary: null })
  const [error, setError] = useState('')
  const [routeSummary, setRouteSummary] = useState(null)
  const [isConfirmingPickup, setIsConfirmingPickup] = useState(false)
  const [realtimeTick, setRealtimeTick] = useState(0)
  const locationSyncRef = useRef({ lastSentAt: 0, inFlight: false })
  const profileLocationSyncRef = useRef({ lastSentAt: 0, inFlight: false })

  useEffect(() => {
    return subscribeToRealtime({
      userId: user?.id,
      role: user?.role,
      sosId: activeSOS?._id,
      onStatusChange: (payload) => {
        if (!payload?.sosId || payload.sosId === activeSOS?._id || payload.userId === user?.id) {
          setRealtimeTick((current) => current + 1)
        }
      },
      onLocationChange: (payload) => {
        if (payload?.sosId === activeSOS?._id) {
          setRealtimeTick((current) => current + 1)
        }
      },
      onNewSOS: (payload) => {
        if (payload?.userId === user?.id) {
          setRealtimeTick((current) => current + 1)
        }
      },
      onDriverAvailability: () => {
        setRealtimeTick((current) => current + 1)
      },
    })
  }, [activeSOS?._id, user?.id, user?.role])

  useEffect(() => {
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) return

    let cancelled = false
    const token = getAccessToken()

    const syncProfileLocation = async (lat, lng) => {
      if (cancelled) return
      const now = Date.now()
      if (profileLocationSyncRef.current.inFlight || now - profileLocationSyncRef.current.lastSentAt < 5000) return

      profileLocationSyncRef.current.lastSentAt = now
      profileLocationSyncRef.current.inFlight = true
      try {
        await fetch('/api/auth/me', {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify({ currentLat: lat, currentLng: lng }),
        })
      } catch {
        // Keep the dashboard usable if profile location sync drops.
      } finally {
        profileLocationSyncRef.current.inFlight = false
      }
    }

    const watchId = navigator.geolocation.watchPosition(
      (position) => {
        const lat = position.coords.latitude
        const lng = position.coords.longitude
        if (!Number.isFinite(lat) || !Number.isFinite(lng)) return
        setCurrentUserLocation({ lat, lng })
        void syncProfileLocation(lat, lng)
      },
      () => {
        // Ignore passive sync failures.
      },
      { enableHighAccuracy: true, maximumAge: 0, timeout: 10000 },
    )

    return () => {
      cancelled = true
      navigator.geolocation.clearWatch(watchId)
    }
  }, [])

  useEffect(() => {
    let mounted = true
    const token = getAccessToken()

    const load = async () => {
      try {
        const res = await fetch('/api/sos?limit=20', {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        })
        const data = await res.json()
        if (!res.ok) throw new Error(data?.error?.message || 'Failed to fetch SOS list')

        const items = Array.isArray(data?.items) ? data.items : []
        const activeRide =
          items.find((item) =>
            ['assigned', 'arrived_pickup', 'en_route_hospital', 'accepted', 'arrived'].includes(String(item.status)),
          ) ||
          items.find((item) => ['pending', 'open'].includes(String(item.status)))

        if (!mounted) return
        setActiveSOS(activeRide || null)
      } catch (e) {
        if (!mounted) return
        setError(e instanceof Error ? e.message : 'Failed to fetch SOS list')
      }
    }

    void load()
    const intervalId = setInterval(load, 5000)
    return () => {
      mounted = false
      clearInterval(intervalId)
    }
  }, [realtimeTick, user?.id])

  useEffect(() => {
    if (!activeSOS?._id || typeof navigator === 'undefined' || !('geolocation' in navigator)) return
    if (rideStatusData?.triage?.helpingSomeoneElse) return

    let cancelled = false
    const token = getAccessToken()

    const send = async (lat, lng) => {
      if (cancelled) return
      const now = Date.now()
      if (locationSyncRef.current.inFlight || now - locationSyncRef.current.lastSentAt < 2500) return

      locationSyncRef.current.lastSentAt = now
      locationSyncRef.current.inFlight = true
      try {
        await fetch(`/api/sos/${activeSOS._id}/location`, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify({ lat, lng }),
        })

        setRideStatusData((current) =>
          current
            ? {
                ...current,
                userLocation: { lat, lng },
              }
            : current,
        )
      } catch {
        // Keep the polling flow as a safety net when location sync fails temporarily.
      } finally {
        locationSyncRef.current.inFlight = false
      }
    }

    const watchId = navigator.geolocation.watchPosition(
      (position) => {
        const lat = position.coords.latitude
        const lng = position.coords.longitude
        if (!Number.isFinite(lat) || !Number.isFinite(lng)) return
        void send(lat, lng)
      },
      () => {
        // Ignore background watch errors and keep the latest known SOS location.
      },
      { enableHighAccuracy: true, maximumAge: 0, timeout: 10000 },
    )

    return () => {
      cancelled = true
      navigator.geolocation.clearWatch(watchId)
    }
  }, [activeSOS?._id, realtimeTick, rideStatusData?.triage?.helpingSomeoneElse])

  useEffect(() => {
    if (!activeSOS?._id) {
      setRideStatusData(null)
      return
    }

    let mounted = true
    const token = getAccessToken()

    const load = async () => {
      try {
        const res = await fetch(`/api/sos/${activeSOS._id}/ride-status`, {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        })
        const data = await res.json()
        if (!res.ok) throw new Error(data?.error?.message || 'Failed to fetch ride status')
        if (!mounted) return
        setRideStatusData(data?.item || null)
      } catch (e) {
        if (!mounted) return
        setError(e instanceof Error ? e.message : 'Failed to fetch ride status')
      }
    }

    void load()
    const intervalId = setInterval(load, 3000)
    return () => {
      mounted = false
      clearInterval(intervalId)
    }
  }, [activeSOS?._id])

  const rideStatus = useMemo(
    () => normalizeSosStatus(rideStatusData?.status || activeSOS?.status) || 'pending',
    [rideStatusData?.status, activeSOS?.status],
  )

  const rideStatusLabel = useMemo(
    () => getSosStatusLabel(rideStatusData?.status || activeSOS?.status),
    [rideStatusData?.status, activeSOS?.status],
  )

  const patientPosition = useMemo(() => {
    const pinnedSceneLat =
      rideStatusData?.triage?.helpingSomeoneElse === true &&
      typeof rideStatusData?.triage?.location?.lat === 'number'
        ? rideStatusData.triage.location.lat
        : null
    const pinnedSceneLng =
      rideStatusData?.triage?.helpingSomeoneElse === true &&
      typeof rideStatusData?.triage?.location?.lng === 'number'
        ? rideStatusData.triage.location.lng
        : null
    const lat =
      typeof pinnedSceneLat === 'number'
        ? pinnedSceneLat
        : typeof rideStatusData?.userLocation?.lat === 'number'
        ? rideStatusData.userLocation.lat
        : typeof activeSOS?.lat === 'number'
          ? activeSOS.lat
          : typeof currentUserLocation?.lat === 'number'
            ? currentUserLocation.lat
          : null
    const lng =
      typeof pinnedSceneLng === 'number'
        ? pinnedSceneLng
        : typeof rideStatusData?.userLocation?.lng === 'number'
        ? rideStatusData.userLocation.lng
        : typeof activeSOS?.lng === 'number'
          ? activeSOS.lng
          : typeof currentUserLocation?.lng === 'number'
            ? currentUserLocation.lng
          : null

    return typeof lat === 'number' && typeof lng === 'number' ? [lat, lng] : null
  }, [rideStatusData, activeSOS, currentUserLocation])

  const rankedHospitals = useMemo(
    () => rankHospitalsForTriage(hospitals, rideStatusData?.triage || null, hospitalCompareMode),
    [hospitalCompareMode, hospitals, rideStatusData?.triage],
  )

  const responderPosition = useMemo(() => {
    if (
      typeof rideStatusData?.responderLocation?.lat === 'number' &&
      typeof rideStatusData?.responderLocation?.lng === 'number'
    ) {
      return [rideStatusData.responderLocation.lat, rideStatusData.responderLocation.lng]
    }
    return null
  }, [rideStatusData])

  useEffect(() => {
    if (!patientPosition) {
      setHospitals([])
      return
    }

    let cancelled = false
    const controller = new AbortController()

    ;(async () => {
      try {
        const results = await getNearbyHospitals({
          lat: patientPosition[0],
          lng: patientPosition[1],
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
  }, [patientPosition])

  useEffect(() => {
    if (!patientPosition) {
      setNearbyNetwork({ drivers: [], volunteers: [], users: [], summary: null })
      return
    }

    const controller = new AbortController()
    const params = new URLSearchParams({
      lat: String(patientPosition[0]),
      lng: String(patientPosition[1]),
      radius: '5000',
      limit: '6',
      excludeUserId: user?.id || '',
    })

    void (async () => {
      try {
        const response = await fetch(`/api/nearby-network?${params.toString()}`, {
          method: 'GET',
          signal: controller.signal,
        })
        if (!response.ok) {
          throw new Error(`Nearby network request failed with ${response.status}`)
        }
        const payload = await response.json()
        setNearbyNetwork({
          drivers: Array.isArray(payload?.drivers) ? payload.drivers : [],
          volunteers: Array.isArray(payload?.volunteers) ? payload.volunteers : [],
          users: Array.isArray(payload?.users) ? payload.users : [],
          summary: payload?.summary || null,
        })
      } catch {
        if (!controller.signal.aborted) {
          setNearbyNetwork({ drivers: [], volunteers: [], users: [], summary: null })
        }
      }
    })()

    return () => controller.abort()
  }, [patientPosition, realtimeTick, user?.id])

  const activeHospital = useMemo(() => {
    if (
      typeof rideStatusData?.hospital?.lat === 'number' &&
      typeof rideStatusData?.hospital?.lng === 'number'
    ) {
      return rideStatusData.hospital
    }
    if (selectedHospitalPreviewId) {
      const selected = rankedHospitals.find((hospital) => hospital.placeId === selectedHospitalPreviewId)
      if (selected) return selected
    }
    return rankedHospitals[0] || hospitals[0] || null
  }, [rideStatusData?.hospital, hospitals, rankedHospitals, selectedHospitalPreviewId])

  const routeDestination = useMemo(() => {
    if (
      rideStatus === 'en_route_hospital' &&
      typeof activeHospital?.lat === 'number' &&
      typeof activeHospital?.lng === 'number'
    ) {
      return [activeHospital.lat, activeHospital.lng]
    }
    if (
      !responderPosition &&
      typeof activeHospital?.lat === 'number' &&
      typeof activeHospital?.lng === 'number'
    ) {
      return [activeHospital.lat, activeHospital.lng]
    }
    return patientPosition
  }, [rideStatus, activeHospital, patientPosition, responderPosition])

  useEffect(() => {
    setRouteSummary(null)
  }, [activeSOS?._id, rideStatus, routeDestination?.[0], routeDestination?.[1], responderPosition?.[0], responderPosition?.[1]])

  const routeMetrics = useMemo(() => {
    if (routeSummary) return routeSummary
    const routeOrigin = responderPosition || patientPosition
    if (!routeOrigin || !routeDestination) return null

    const distanceKm = haversineKm(routeOrigin, routeDestination)
    const speedKmh = rideStatus === 'en_route_hospital' ? 32 : responderPosition ? 36 : 30

    return {
      distanceKm,
      etaMinutes: Math.max(1, Math.ceil((distanceKm / speedKmh) * 60)),
      mode: 'approx',
    }
  }, [responderPosition, patientPosition, rideStatus, routeDestination, routeSummary])

  const responder = rideStatusData?.responder || null
  const responderRoleLabel = responder?.role === 'driver' ? 'Driver' : responder?.role === 'volunteer' ? 'Volunteer' : 'Responder'
  const responderVehicle = responder?.vehicleType || null
  const responderVehicleNumber = responder?.vehicleNumber || null
  const lastResponderUpdate = rideStatusData?.responderLocation?.updatedAt || rideStatusData?.assignedAt || null
  const nearbyDrivers = nearbyNetwork.drivers.slice(0, 4)
  const nearbyVolunteers = nearbyNetwork.volunteers.slice(0, 4)
  const routePlaceMessage = useMemo(() => {
    if (rideStatus === 'en_route_hospital' && activeHospital?.name) {
      return `You are on the active hospital route to ${activeHospital.name}.`
    }
    if (rideStatusData?.triage?.helpingSomeoneElse && activeHospital?.name) {
      return `RapidAid pinned the reported incident scene and is comparing the best hospital route to ${activeHospital.name}.`
    }
    if (!responderPosition && activeHospital?.name) {
      return `Fastest route from your live location to ${activeHospital.name} is shown on the map.`
    }
    if (responderPosition) {
      return `${responderRoleLabel} is travelling toward your current location.`
    }
    return 'Nearby hospitals and responders refresh from your live location.'
  }, [rideStatus, rideStatusData?.triage?.helpingSomeoneElse, activeHospital, responderPosition, responderRoleLabel])

  const confirmPickup = async () => {
    if (!activeSOS?._id || isConfirmingPickup) return
    setIsConfirmingPickup(true)
    setError('')

    try {
      const token = getAccessToken()
      const hospitalPayload =
        activeHospital && typeof activeHospital.lat === 'number' && typeof activeHospital.lng === 'number'
          ? {
              placeId: activeHospital.placeId,
              name: activeHospital.name,
              address: activeHospital.address || activeHospital.vicinity,
              lat: activeHospital.lat,
              lng: activeHospital.lng,
            }
          : undefined

      const res = await fetch(`/api/sos/${activeSOS._id}/pickup-confirmed`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ hospital: hospitalPayload }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data?.error?.message || 'Failed to confirm pickup')

      setActiveSOS(data?.item || activeSOS)
      setRideStatusData((current) =>
        current
          ? {
              ...current,
              status: 'en_route_hospital',
              rawStatus: data?.item?.status || 'en_route_hospital',
              hospital: hospitalPayload || current.hospital,
              pickupConfirmedAt: data?.item?.pickup_confirmed_at || new Date().toISOString(),
              rideStartAt: data?.item?.ride_start_at || new Date().toISOString(),
            }
          : current,
      )
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to confirm pickup')
    } finally {
      setIsConfirmingPickup(false)
    }
  }

  const etaLabel = rideStatus === 'en_route_hospital' ? 'ETA to hospital' : 'ETA to pickup'
  const distanceLabel = rideStatus === 'en_route_hospital' ? 'Distance to hospital' : 'Distance to pickup'

  return (
    <DashboardShell
      eyebrow="RapidAid Passenger View"
      title="User Dashboard"
      description="Track your assigned driver or volunteer through pickup, route updates, and the hospital handoff with a calmer, cleaner live view."
      user={user}
      logout={logout}
    >
      {error ? <div className="ra-banner ra-banner-error">{error}</div> : null}

      <div className="ra-kpi-grid">
        <div className="ra-kpi-card">
          <p className="ra-kpi-label">Current ride state</p>
          <p className="ra-kpi-value">{rideStatusLabel}</p>
          <p className="ra-kpi-note">
            {activeSOS ? 'Your SOS remains live until pickup and hospital arrival are completed.' : 'No active SOS at the moment.'}
          </p>
        </div>
        <div className="ra-kpi-card">
          <p className="ra-kpi-label">{etaLabel}</p>
          <p className="ra-kpi-value">{routeMetrics?.etaMinutes ? `${routeMetrics.etaMinutes} min` : '--'}</p>
          <p className="ra-kpi-note">ETA updates automatically as the responder and route move.</p>
        </div>
        <div className="ra-kpi-card">
          <p className="ra-kpi-label">Hospitals ready</p>
          <p className="ra-kpi-value">{hospitals.length}</p>
          <p className="ra-kpi-note">Nearest hospital options stay available while your responder is assigned.</p>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[0.92fr_1.08fr]">
          <div className="space-y-4">
            <div className="ra-panel p-6">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs uppercase tracking-[0.24em] text-white/45">Ride status</p>
                  <h2 className="text-2xl font-semibold mt-2">{rideStatusLabel}</h2>
                </div>
                <div className={`rounded-full px-3 py-1 text-xs border ${
                  rideStatus === 'pending'
                    ? 'border-yellow-500/30 bg-yellow-500/10 text-yellow-300'
                    : 'border-green-500/30 bg-green-500/10 text-green-300'
                }`}>
                  {rideStatus === 'pending' ? 'Searching' : 'Live ride'}
                </div>
              </div>

              {!activeSOS ? (
                <div className="ra-empty-state mt-4">No active SOS right now. Start a new emergency request when you need live responder support.</div>
              ) : !rideStatusData ? (
                <div className="ra-empty-state mt-4">Loading your live ride status and responder assignment...</div>
              ) : !patientPosition ? (
                <div className="ra-empty-state mt-4">Waiting for your device location so the route and nearest hospitals stay accurate.</div>
              ) : (
                <div className="space-y-4 mt-4">
                  {responder ? (
                    <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                      <p className="text-sm text-white/60">{responderRoleLabel} assigned</p>
                      <p className="text-lg font-semibold mt-1">{responder.name || responderRoleLabel}</p>
                      <p className="text-sm text-white/60 mt-2">
                        {responderVehicle ? `${responderVehicle}` : 'Vehicle pending'}
                        {responderVehicleNumber ? ` | ${responderVehicleNumber}` : ''}
                      </p>
                      {responder?.phone ? (
                        <a
                          href={`tel:${responder.phone}`}
                          className="inline-flex items-center mt-3 px-3 py-2 rounded-lg bg-green-500/20 hover:bg-green-500/30 border border-green-500/40 text-green-200 text-sm"
                        >
                          Call {responderRoleLabel}: {responder.phone}
                        </a>
                      ) : (
                        <p className="text-white/50 text-sm mt-3">Call details will appear once the responder shares a phone number.</p>
                      )}
                    </div>
                  ) : (
                    <p className="text-yellow-300 text-sm">Searching nearby drivers and volunteers...</p>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="rounded-xl border border-white/10 bg-white/5 p-4">
                      <p className="text-xs text-white/55">{etaLabel}</p>
                      <p className="text-xl font-semibold mt-1">
                        {routeMetrics?.etaMinutes ? `${routeMetrics.etaMinutes} min` : '--'}
                      </p>
                      <p className="text-[11px] text-white/45 mt-1">
                        {routeMetrics?.mode === 'route' ? 'Driving route' : routeMetrics ? 'Approximate' : 'Waiting for map route'}
                      </p>
                    </div>
                    <div className="rounded-xl border border-white/10 bg-white/5 p-4">
                      <p className="text-xs text-white/55">{distanceLabel}</p>
                      <p className="text-xl font-semibold mt-1">
                        {routeMetrics?.distanceKm ? `${routeMetrics.distanceKm.toFixed(2)} km` : '--'}
                      </p>
                      <p className="text-[11px] text-white/45 mt-1">Route updates refresh as the ride moves.</p>
                    </div>
                    <div className="rounded-xl border border-white/10 bg-white/5 p-4">
                      <p className="text-xs text-white/55">Last ride update</p>
                      <p className="text-xl font-semibold mt-1">
                        {lastResponderUpdate ? new Date(lastResponderUpdate).toLocaleTimeString() : '--'}
                      </p>
                      <p className="text-[11px] text-white/45 mt-1">Live mutual tracking during active phases.</p>
                    </div>
                  </div>

                  {rideStatus === 'arrived_pickup' ? (
                    <div className="rounded-2xl border border-orange-500/30 bg-orange-500/10 p-4">
                      <p className="text-sm text-orange-200">Your responder has arrived at pickup.</p>
                      <button
                        type="button"
                        onClick={() => void confirmPickup()}
                        disabled={isConfirmingPickup}
                        className="mt-3 px-4 py-2 rounded-lg bg-orange-500/20 hover:bg-orange-500/30 border border-orange-500/40 text-orange-100 disabled:opacity-60"
                      >
                        {isConfirmingPickup ? 'Confirming pickup...' : 'Confirm Pickup'}
                      </button>
                    </div>
                  ) : null}

                  {activeHospital ? (
                    <div className="rounded-2xl border border-sky-500/20 bg-sky-500/10 p-4">
                      <p className="text-xs uppercase tracking-[0.22em] text-sky-100/70">Hospital route</p>
                      <p className="text-lg font-semibold mt-2">{activeHospital.name || 'Nearest hospital'}</p>
                      <p className="text-sm text-white/60 mt-1">
                        {activeHospital.address || activeHospital.vicinity || 'Hospital details will update once the route is confirmed.'}
                      </p>
                      <p className="mt-2 text-sm text-sky-100/80">{routePlaceMessage}</p>
                    </div>
                  ) : null}
                </div>
              )}
            </div>
          </div>

          <div className="space-y-4">
            <div className="ra-panel p-4">
              {!patientPosition ? (
                <div className="ra-empty-state">Waiting for map coordinates before the live tracking view can load.</div>
              ) : (
                <div className="rounded-2xl overflow-hidden border border-white/10">
                  <VolunteersMap
                    patient={patientPosition}
                    volunteer={responderPosition}
                    volunteerKey={`user-track-${activeSOS?._id || 'idle'}`}
                    volunteerPhone={responder?.phone || null}
                    hospitals={hospitals}
                    excludeUserId={user?.id || null}
                    routeDestination={routeDestination}
                    patientLabel={rideStatusData?.triage?.helpingSomeoneElse ? 'Pinned incident scene' : 'You'}
                    volunteerLabel={responderRoleLabel}
                    highlightHospitalPlaceId={activeHospital?.placeId || null}
                    onRouteUpdate={(nextRoute) => {
                      setRouteSummary(nextRoute)
                    }}
                  />
                </div>
              )}
            </div>

            <div className="ra-panel p-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h3 className="text-lg font-semibold">Nearby hospitals</h3>
                  <p className="text-sm text-white/55 mt-1">Shortest driving route will switch here automatically after pickup.</p>
                </div>
                <span className="text-sm text-white/45">{hospitals.length}</span>
              </div>

              <div className="mt-4 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setHospitalCompareMode('best_fit')}
                  className={`rounded-full border px-3 py-2 text-xs ${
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
                  className={`rounded-full border px-3 py-2 text-xs ${
                    hospitalCompareMode === 'shortest_distance'
                      ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-100'
                      : 'border-white/10 bg-white/[0.03] text-white/70'
                  }`}
                >
                  Shortest route
                </button>
              </div>

              {hospitals.length === 0 ? (
                <p className="text-white/55 text-sm mt-4">Hospital lookup is still loading.</p>
              ) : (
                <div className="space-y-3 mt-4">
                  {rankedHospitals.slice(0, 3).map((hospital) => {
                    const isAssigned = activeHospital?.placeId === hospital.placeId
                    return (
                      <div
                        key={hospital.placeId}
                        className={`rounded-xl border p-3 ${
                          isAssigned ? 'border-sky-400/40 bg-sky-500/10' : 'border-white/10 bg-white/[0.03]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <p className="font-semibold">{hospital.name}</p>
                            <p className="text-sm text-white/55 mt-1">{hospital.address || hospital.vicinity || 'Address unavailable'}</p>
                            <p className="mt-2 text-xs text-white/45">
                              {hospital.reason}
                            </p>
                          </div>
                          <div className="text-right text-sm text-white/60">
                            <p>{typeof hospital.distanceKm === 'number' ? `${hospital.distanceKm.toFixed(1)} km` : '--'}</p>
                            <p className="mt-1 text-xs text-white/45">{hospital.etaMinutes ? `${hospital.etaMinutes} min` : 'ETA --'}</p>
                          </div>
                        </div>
                        <div className="mt-3 flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => setSelectedHospitalPreviewId(hospital.placeId)}
                            className={`rounded-lg border px-3 py-2 text-sm ${
                              isAssigned
                                ? 'border-sky-400/40 bg-sky-500/10 text-sky-100'
                                : 'border-white/15 bg-white/5 text-white/75 hover:border-white/30'
                            }`}
                          >
                            {isAssigned ? 'Showing route' : 'Show route'}
                          </button>
                          {hospital.phone ? (
                            <a
                              href={`tel:${hospital.phone}`}
                              className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-200 hover:bg-emerald-500/20"
                            >
                              Call hospital
                            </a>
                          ) : null}
                          <a
                            href={`https://www.openstreetmap.org/directions?engine=fossgis_osrm_car&route=${patientPosition?.[0] ?? hospital.lat}%2C${patientPosition?.[1] ?? hospital.lng}%3B${hospital.lat}%2C${hospital.lng}`}
                            target="_blank"
                            rel="noreferrer"
                            className="rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm text-white/75 hover:border-white/30"
                          >
                            Open directions
                          </a>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>

            <div className="ra-panel p-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h3 className="text-lg font-semibold">Nearby drivers</h3>
                  <p className="text-sm text-white/55 mt-1">
                    Drivers closest to your live location appear here first and are mirrored on the live map.
                  </p>
                </div>
                <span className="text-sm text-white/45">{nearbyDrivers.length}</span>
              </div>

              {nearbyDrivers.length === 0 ? (
                <p className="mt-4 text-sm text-white/55">
                  Waiting for nearby driver locations. Keep location access on so RapidAid can track drivers around you.
                </p>
              ) : (
                <div className="mt-4 space-y-3">
                  {nearbyDrivers.map((driver) => (
                    <div
                      key={`driver-${driver.id}`}
                      className="rounded-xl border border-emerald-400/15 bg-emerald-500/[0.05] p-3"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="font-semibold">{driver.name}</p>
                          <p className="mt-1 text-sm text-white/55">
                            Driver • {driver.statusLabel}
                            {driver.vehicleType ? ` • ${driver.vehicleType}` : ''}
                            {driver.isDemo ? ' • Demo' : ''}
                          </p>
                          {driver.phone ? (
                            <a
                              href={`tel:${driver.phone}`}
                              className="mt-3 inline-flex rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-200 transition-colors hover:bg-emerald-500/20"
                            >
                              Call driver
                            </a>
                          ) : null}
                        </div>
                        <span className="text-sm text-white/60">{driver.distanceKm.toFixed(1)} km</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="ra-panel p-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h3 className="text-lg font-semibold">Nearby volunteers and registered people</h3>
                  <p className="text-sm text-white/55 mt-1">
                    Online drivers and volunteers are shown first. Offline nearby registrations stay visible with last saved location.
                  </p>
                </div>
                <span className="text-sm text-white/45">{nearbyVolunteers.length + nearbyNetwork.users.length}</span>
              </div>

              {nearbyVolunteers.length === 0 && nearbyNetwork.users.length === 0 ? (
                <p className="mt-4 text-sm text-white/55">Nearby registered people will appear here once location sync is available.</p>
              ) : (
                <div className="mt-4 space-y-3">
                  {nearbyVolunteers.map((person) => (
                    <div key={`${person.role}-${person.id}`} className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="font-semibold">{person.name}</p>
                          <p className="mt-1 text-sm text-white/55">
                            Volunteer • {person.statusLabel}
                            {person.vehicleType ? ` • ${person.vehicleType}` : ''}
                            {person.volunteerCode ? ` • Code ${person.volunteerCode}` : ''}
                            {person.isDemo ? ' • Demo' : ''}
                          </p>
                        </div>
                        <span className="text-sm text-white/60">{person.distanceKm.toFixed(1)} km</span>
                      </div>
                    </div>
                  ))}
                  {nearbyNetwork.users.slice(0, 3).map((person) => (
                    <div key={`user-${person.id}`} className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="font-semibold">{person.name}</p>
                          <p className="mt-1 text-sm text-white/55">Registered user • {person.statusLabel}</p>
                        </div>
                        <span className="text-sm text-white/60">{person.distanceKm.toFixed(1)} km</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
    </DashboardShell>
  )
}
