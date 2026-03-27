'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { useAuth } from '@/hooks/useAuth'
import DashboardShell from '@/components/dashboard/DashboardShell'
import { VolunteersMap } from '@/components/emergency/VolunteersMap'
import { getNearbyHospitals } from '@/lib/HospitalService'
import { getAccessToken } from '@/lib/auth'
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
  const [rideStatusData, setRideStatusData] = useState(null)
  const [hospitals, setHospitals] = useState([])
  const [error, setError] = useState('')
  const [routeSummary, setRouteSummary] = useState(null)
  const [isConfirmingPickup, setIsConfirmingPickup] = useState(false)
  const locationSyncRef = useRef({ lastSentAt: 0, inFlight: false })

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
  }, [])

  useEffect(() => {
    if (!activeSOS?._id || typeof navigator === 'undefined' || !('geolocation' in navigator)) return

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
  }, [activeSOS?._id])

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
    const lat =
      typeof rideStatusData?.userLocation?.lat === 'number'
        ? rideStatusData.userLocation.lat
        : typeof activeSOS?.lat === 'number'
          ? activeSOS.lat
          : null
    const lng =
      typeof rideStatusData?.userLocation?.lng === 'number'
        ? rideStatusData.userLocation.lng
        : typeof activeSOS?.lng === 'number'
          ? activeSOS.lng
          : null

    return typeof lat === 'number' && typeof lng === 'number' ? [lat, lng] : null
  }, [rideStatusData, activeSOS])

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

  const assignedHospital = useMemo(() => {
    if (
      typeof rideStatusData?.hospital?.lat === 'number' &&
      typeof rideStatusData?.hospital?.lng === 'number'
    ) {
      return rideStatusData.hospital
    }
    return hospitals[0] || null
  }, [rideStatusData?.hospital, hospitals])

  const routeDestination = useMemo(() => {
    if (
      rideStatus === 'en_route_hospital' &&
      typeof assignedHospital?.lat === 'number' &&
      typeof assignedHospital?.lng === 'number'
    ) {
      return [assignedHospital.lat, assignedHospital.lng]
    }
    return patientPosition
  }, [rideStatus, assignedHospital, patientPosition])

  useEffect(() => {
    setRouteSummary(null)
  }, [activeSOS?._id, rideStatus, routeDestination?.[0], routeDestination?.[1], responderPosition?.[0], responderPosition?.[1]])

  const routeMetrics = useMemo(() => {
    if (routeSummary) return routeSummary
    if (!responderPosition || !routeDestination) return null

    const distanceKm = haversineKm(responderPosition, routeDestination)
    const speedKmh = rideStatus === 'en_route_hospital' ? 32 : 36

    return {
      distanceKm,
      etaMinutes: Math.max(1, Math.ceil((distanceKm / speedKmh) * 60)),
      mode: 'approx',
    }
  }, [responderPosition, rideStatus, routeDestination, routeSummary])

  const responder = rideStatusData?.responder || null
  const responderRoleLabel = responder?.role === 'driver' ? 'Driver' : responder?.role === 'volunteer' ? 'Volunteer' : 'Responder'
  const responderVehicle = responder?.vehicleType || null
  const responderVehicleNumber = responder?.vehicleNumber || null
  const lastResponderUpdate = rideStatusData?.responderLocation?.updatedAt || rideStatusData?.assignedAt || null

  const confirmPickup = async () => {
    if (!activeSOS?._id || isConfirmingPickup) return
    setIsConfirmingPickup(true)
    setError('')

    try {
      const token = getAccessToken()
      const hospitalPayload =
        assignedHospital && typeof assignedHospital.lat === 'number' && typeof assignedHospital.lng === 'number'
          ? {
              placeId: assignedHospital.placeId,
              name: assignedHospital.name,
              address: assignedHospital.address || assignedHospital.vicinity,
              lat: assignedHospital.lat,
              lng: assignedHospital.lng,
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

                  {assignedHospital ? (
                    <div className="rounded-2xl border border-sky-500/20 bg-sky-500/10 p-4">
                      <p className="text-xs uppercase tracking-[0.22em] text-sky-100/70">Hospital route</p>
                      <p className="text-lg font-semibold mt-2">{assignedHospital.name || 'Nearest hospital'}</p>
                      <p className="text-sm text-white/60 mt-1">
                        {assignedHospital.address || assignedHospital.vicinity || 'Hospital details will update once the route is confirmed.'}
                      </p>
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
                    hospitals={hospitals}
                    routeDestination={routeDestination}
                    patientLabel="You"
                    volunteerLabel={responderRoleLabel}
                    highlightHospitalPlaceId={assignedHospital?.placeId || null}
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

              {hospitals.length === 0 ? (
                <p className="text-white/55 text-sm mt-4">Hospital lookup is still loading.</p>
              ) : (
                <div className="space-y-3 mt-4">
                  {hospitals.slice(0, 3).map((hospital) => {
                    const isAssigned = assignedHospital?.placeId === hospital.placeId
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
                            <p className="text-sm text-white/55 mt-1">{hospital.vicinity || 'Address unavailable'}</p>
                          </div>
                          <span className="text-sm text-white/60">
                            {typeof hospital.distanceKm === 'number' ? `${hospital.distanceKm.toFixed(1)} km` : '--'}
                          </span>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
    </DashboardShell>
  )
}
