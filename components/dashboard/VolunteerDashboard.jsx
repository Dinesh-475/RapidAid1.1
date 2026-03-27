'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { toast } from 'sonner'
import { useAuth } from '@/hooks/useAuth'
import { VolunteersMap } from '@/components/emergency/VolunteersMap'
import { getNearbyHospitals } from '@/lib/HospitalService'
import { getAccessToken } from '@/lib/auth'
import {
  getBrowserNotificationPermission,
  requestBrowserNotificationPermission,
  showBrowserNotification,
} from '@/lib/browser-notifications'
import { playEmergencyBeep, primeEmergencyAudio } from '@/lib/emergency-alert'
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

export default function VolunteerDashboard() {
  const { user, logout } = useAuth()
  const [assignedSOS, setAssignedSOS] = useState(null)
  const [openSOS, setOpenSOS] = useState(null)
  const [error, setError] = useState('')
  const [myLocation, setMyLocation] = useState(null)
  const [hospitals, setHospitals] = useState([])
  const [profile, setProfile] = useState(null)
  const [isAvailable, setIsAvailable] = useState(true)
  const [isSavingAvailability, setIsSavingAvailability] = useState(false)
  const [routeSummary, setRouteSummary] = useState(null)
  const [selectedHospital, setSelectedHospital] = useState(null)
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false)
  const [notificationPermission, setNotificationPermission] = useState('default')
  const [isArmingAlerts, setIsArmingAlerts] = useState(false)
  const locationPostRef = useRef({ inFlight: false })
  const latestLocationRef = useRef(null)
  const driverPresenceRef = useRef({ lastSentAt: 0, inFlight: false })
  const alertedOpenSosIdRef = useRef(null)
  const ignoredSosIdsRef = useRef(new Set())

  const responderLabel = user?.role === 'driver' ? 'Driver' : 'Volunteer'
  const responderDescription =
    user?.role === 'driver'
      ? 'Accept nearby SOS pickup rides, reach the patient, and take them to hospital fast.'
      : 'Accept nearby SOS alerts, reach the patient, and coordinate the hospital handoff.'

  useEffect(() => {
    latestLocationRef.current = myLocation
  }, [myLocation])

  useEffect(() => {
    setNotificationPermission(getBrowserNotificationPermission())
  }, [])

  useEffect(() => {
    let mounted = true
    const token = getAccessToken()

    const loadProfile = async () => {
      try {
        const res = await fetch('/api/auth/me', {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        })
        const data = await res.json()
        if (!res.ok) throw new Error(data?.error?.message || 'Failed to fetch responder profile')
        if (!mounted) return
        setProfile(data?.user || null)
        setIsAvailable(data?.user?.available !== false)
      } catch (e) {
        if (!mounted) return
        setError(e instanceof Error ? e.message : 'Failed to fetch responder profile')
      }
    }

    void loadProfile()
    return () => {
      mounted = false
    }
  }, [])

  useEffect(() => {
    let mounted = true
    const token = getAccessToken()

    const load = async () => {
      try {
        const assignedRes = await fetch('/api/sos?limit=1', {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        })
        const assignedData = await assignedRes.json()
        if (!assignedRes.ok) throw new Error(assignedData?.error?.message || 'Failed to fetch assigned SOS')

        const assignedItem = (assignedData.items || [])[0] || null
        if (!mounted) return
        setAssignedSOS(assignedItem)

        if (assignedItem || isAvailable === false) {
          setOpenSOS(null)
          return
        }

        const openRes = await fetch('/api/sos?status=pending&limit=20', {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        })
        const openData = await openRes.json()
        if (!openRes.ok) throw new Error(openData?.error?.message || 'Failed to fetch open SOS')

        let items = Array.isArray(openData?.items) ? openData.items : []
        const currentLocation = latestLocationRef.current
        if (currentLocation) {
          items = items
            .map((item) => ({
              ...item,
              distanceKm: haversineKm([currentLocation.lat, currentLocation.lng], [item.lat, item.lng]),
            }))
            .filter((item) => !ignoredSosIdsRef.current.has(item._id))
            .sort((a, b) => a.distanceKm - b.distanceKm)
        }

        if (!mounted) return
        setOpenSOS(items[0] || null)
      } catch (e) {
        if (!mounted) return
        setError(e instanceof Error ? e.message : 'Failed to fetch responder rides')
      }
    }

    void load()
    const intervalId = setInterval(load, 5000)
    return () => {
      mounted = false
      clearInterval(intervalId)
    }
  }, [isAvailable])

  const armEmergencyAlerts = async () => {
    setIsArmingAlerts(true)
    try {
      const [permission] = await Promise.all([
        requestBrowserNotificationPermission(),
        primeEmergencyAudio(),
      ])
      setNotificationPermission(permission)
      if (permission === 'granted') {
        toast.success(`${responderLabel} alerts are ready`, {
          description: 'You will hear a beep and receive a browser notification for nearby SOS requests.',
        })
        return
      }

      toast.message('Browser alerts were not enabled', {
        description: 'You can still accept SOS requests on this screen, but system notifications may stay muted.',
      })
    } finally {
      setIsArmingAlerts(false)
    }
  }

  useEffect(() => {
    if (!openSOS?._id || isAvailable === false) return
    if (alertedOpenSosIdRef.current === openSOS._id) return

    alertedOpenSosIdRef.current = openSOS._id

    void (async () => {
      const isDriver = user?.role === 'driver'
      await playEmergencyBeep({ repeat: isDriver ? 4 : 2, frequency: isDriver ? 980 : 820 })

      const distanceLabel =
        typeof openSOS.distanceKm === 'number' ? `${openSOS.distanceKm.toFixed(2)} km away` : 'near your live location'

      const notified = showBrowserNotification({
        title: isDriver ? 'EMERGENCY RIDE REQUEST' : 'New SOS assist request',
        body: `Patient needs help ${distanceLabel}. Open RapidAid to accept now.`,
        tag: `rapid-aid-sos-${openSOS._id}`,
        url: user?.role === 'driver' ? '/driver-dashboard' : '/volunteer-dashboard',
      })

      if (notified) {
        toast.warning(isDriver ? 'Emergency ride request received' : 'New SOS request received', {
          description: `A nearby patient is requesting help ${distanceLabel}.`,
        })
      }
    })()
  }, [isAvailable, openSOS, responderLabel, user?.role])

  const ignoreOpenSOS = () => {
    if (openSOS?._id) {
      ignoredSosIdsRef.current.add(openSOS._id)
      toast.message('Request ignored for now', {
        description: 'RapidAid will keep watching for the next nearby emergency.',
      })
    }
    setOpenSOS(null)
  }

  useEffect(() => {
    if (typeof navigator === 'undefined') return

    const token = getAccessToken()
    const syncDriverPresence = async (lat, lng) => {
      if (user?.role !== 'driver' || !isAvailable) return
      const now = Date.now()
      if (driverPresenceRef.current.inFlight || now - driverPresenceRef.current.lastSentAt < 3000) return

      driverPresenceRef.current.inFlight = true
      driverPresenceRef.current.lastSentAt = now
      try {
        await fetch('/api/driver/availability', {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify({ available: true, currentLat: lat, currentLng: lng }),
        })
      } catch {
        // Keep the dashboard usable even if the driver presence sync drops temporarily.
      } finally {
        driverPresenceRef.current.inFlight = false
      }
    }

    const postLocation = async (lat, lng) => {
      if (!assignedSOS?._id || locationPostRef.current.inFlight) return

      locationPostRef.current.inFlight = true
      try {
        await fetch('/api/volunteer/location', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify({ sosId: assignedSOS._id, lat, lng }),
        })
      } catch {
        // Keep local map updates even if network sync is temporarily noisy.
      } finally {
        locationPostRef.current.inFlight = false
      }
    }

    const watchId = navigator.geolocation.watchPosition(
      (position) => {
        const next = {
          lat: position.coords.latitude,
          lng: position.coords.longitude,
        }
        setMyLocation(next)
        void syncDriverPresence(next.lat, next.lng)
        void postLocation(next.lat, next.lng)
      },
      () => {
        setError('Unable to read device location. Please allow location access.')
      },
      { enableHighAccuracy: true, maximumAge: 2000, timeout: 10000 },
    )

    return () => navigator.geolocation.clearWatch(watchId)
  }, [assignedSOS?._id, isAvailable, user?.role])

  useEffect(() => {
    const normalizedStatus = normalizeSosStatus(assignedSOS?.status)
    const referenceLat =
      normalizedStatus === 'en_route_hospital' && typeof myLocation?.lat === 'number'
        ? myLocation.lat
        : assignedSOS?.lat
    const referenceLng =
      normalizedStatus === 'en_route_hospital' && typeof myLocation?.lng === 'number'
        ? myLocation.lng
        : assignedSOS?.lng

    if (typeof referenceLat !== 'number' || typeof referenceLng !== 'number') {
      setHospitals([])
      return
    }

    let cancelled = false
    const controller = new AbortController()
    ;(async () => {
      try {
        const results = await getNearbyHospitals({
          lat: referenceLat,
          lng: referenceLng,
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
  }, [assignedSOS?.lat, assignedSOS?.lng, assignedSOS?.status, myLocation?.lat, myLocation?.lng])

  useEffect(() => {
    if (
      typeof assignedSOS?.hospital_lat === 'number' &&
      typeof assignedSOS?.hospital_lng === 'number'
    ) {
      setSelectedHospital({
        placeId: assignedSOS.hospital_place_id || 'assigned-hospital',
        name: assignedSOS.hospital_name || 'Assigned hospital',
        vicinity: assignedSOS.hospital_address || '',
        address: assignedSOS.hospital_address || '',
        lat: assignedSOS.hospital_lat,
        lng: assignedSOS.hospital_lng,
      })
      return
    }

    if (hospitals.length > 0) {
      setSelectedHospital((current) => current || hospitals[0])
      return
    }

    setSelectedHospital(null)
  }, [
    assignedSOS?.hospital_address,
    assignedSOS?.hospital_lat,
    assignedSOS?.hospital_lng,
    assignedSOS?.hospital_name,
    assignedSOS?.hospital_place_id,
    hospitals,
  ])

  const normalizedStatus = normalizeSosStatus(assignedSOS?.status)
  const rideStatusLabel = getSosStatusLabel(assignedSOS?.status)
  const routeDestination =
    normalizedStatus === 'en_route_hospital' &&
    typeof selectedHospital?.lat === 'number' &&
    typeof selectedHospital?.lng === 'number'
      ? [selectedHospital.lat, selectedHospital.lng]
      : assignedSOS && typeof assignedSOS.lat === 'number' && typeof assignedSOS.lng === 'number'
        ? [assignedSOS.lat, assignedSOS.lng]
        : null

  useEffect(() => {
    setRouteSummary(null)
  }, [assignedSOS?._id, normalizedStatus, routeDestination?.[0], routeDestination?.[1], myLocation?.lat, myLocation?.lng])

  const routeMetrics = useMemo(() => {
    if (routeSummary) return routeSummary
    if (!myLocation || !routeDestination) return null

    const distanceKm = haversineKm([myLocation.lat, myLocation.lng], routeDestination)
    const speedKmh = normalizedStatus === 'en_route_hospital' ? 32 : 36

    return {
      distanceKm,
      etaMinutes: Math.max(1, Math.ceil((distanceKm / speedKmh) * 60)),
      mode: 'approx',
    }
  }, [myLocation, normalizedStatus, routeDestination, routeSummary])

  const toggleAvailability = async () => {
    const nextValue = !isAvailable
    setIsSavingAvailability(true)
    setError('')

    try {
      const token = getAccessToken()
      const endpoint = user?.role === 'driver' ? '/api/driver/availability' : '/api/auth/me'
      const body =
        user?.role === 'driver'
          ? {
              available: nextValue,
              ...(nextValue && myLocation
                ? { currentLat: myLocation.lat, currentLng: myLocation.lng }
                : {}),
            }
          : { available: nextValue }
      const res = await fetch(endpoint, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(body),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data?.error?.message || 'Unable to update availability')

      const nextProfile = data?.user || profile
      const nextAvailable = (data?.item?.available ?? data?.user?.available) !== false
      setIsAvailable(nextAvailable)
      if (nextProfile) setProfile(nextProfile)
      if (nextValue === false) {
        setOpenSOS(null)
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to update availability')
    } finally {
      setIsSavingAvailability(false)
    }
  }

  const acceptOpenSOS = async () => {
    if (!openSOS?._id || isAvailable === false) return
    const token = getAccessToken()
    const res = await fetch(`/api/sos/${openSOS._id}/accept`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({
        phone: profile?.phone,
        vehicleType: profile?.vehicleType,
        vehicleNumber: profile?.vehicleNumber,
      }),
    })
    const data = await res.json()
    if (!res.ok) throw new Error(data?.error?.message || 'Failed to accept SOS')
    setAssignedSOS(data.item)
    setOpenSOS(null)
    toast.success(`${responderLabel} assigned`, {
      description: 'Live navigation is ready and the patient can now track your arrival.',
    })
  }

  const updateRideStatus = async (endpoint, body, fallbackMessage) => {
    if (!assignedSOS?._id || isUpdatingStatus) return

    setIsUpdatingStatus(true)
    setError('')
    try {
      const token = getAccessToken()
      const res = await fetch(`/api/sos/${assignedSOS._id}/${endpoint}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: body ? JSON.stringify(body) : undefined,
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data?.error?.message || fallbackMessage)
      setAssignedSOS(data.item)
    } catch (e) {
      setError(e instanceof Error ? e.message : fallbackMessage)
    } finally {
      setIsUpdatingStatus(false)
    }
  }

  const markArrivedPickup = async () => {
    await updateRideStatus('arrived-pickup', undefined, 'Failed to mark arrival at pickup')
  }

  const confirmPickup = async () => {
    const hospitalPayload =
      selectedHospital && typeof selectedHospital.lat === 'number' && typeof selectedHospital.lng === 'number'
        ? {
            placeId: selectedHospital.placeId,
            name: selectedHospital.name,
            address: selectedHospital.address || selectedHospital.vicinity,
            lat: selectedHospital.lat,
            lng: selectedHospital.lng,
          }
        : undefined

    await updateRideStatus(
      'pickup-confirmed',
      { hospital: hospitalPayload },
      'Failed to confirm pickup',
    )
  }

  const changeHospital = async (hospital) => {
    setSelectedHospital(hospital)
    if (normalizedStatus !== 'en_route_hospital') return

    await updateRideStatus(
      'hospital',
      {
        hospital: {
          placeId: hospital.placeId,
          name: hospital.name,
          address: hospital.address || hospital.vicinity,
          lat: hospital.lat,
          lng: hospital.lng,
        },
      },
      'Failed to change hospital',
    )
  }

  const markArrivedHospital = async () => {
    await updateRideStatus('arrived-hospital', undefined, 'Failed to mark hospital arrival')
  }

  return (
    <div className="min-h-screen bg-black text-white">
      <div className="max-w-5xl mx-auto px-4 py-6 sm:px-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between mb-8">
          <div>
            <h1 className="text-3xl font-bold">{responderLabel} Dashboard</h1>
            <p className="text-white/60 mt-1">{responderDescription}</p>
          </div>
          <button
            type="button"
            onClick={() => logout()}
            className="px-4 py-2 rounded-lg bg-red-500/20 hover:bg-red-500/30 border border-red-500/50 transition-colors"
          >
            Logout
          </button>
        </div>

        <div className="grid gap-4 lg:grid-cols-[0.92fr_1.08fr]">
          <div className="space-y-4">
            <div className="bg-white/5 border border-white/10 rounded-2xl p-6">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-sm text-white/60">Signed in as</p>
                  <p className="text-lg font-semibold">
                    {user?.name ?? 'Unknown'} ({user?.email ?? '—'})
                  </p>
                  <p className="text-white/60 mt-2">Role: {user?.role}</p>
                  {profile?.vehicleType ? (
                    <p className="text-white/50 text-sm mt-1">
                      Vehicle: {profile.vehicleType}
                      {profile?.vehicleNumber ? ` | ${profile.vehicleNumber}` : ''}
                    </p>
                  ) : null}
                </div>
                <div className="flex flex-col items-end gap-2">
                  <button
                    type="button"
                    onClick={() => void toggleAvailability()}
                    disabled={isSavingAvailability}
                    className={`rounded-full border px-4 py-2 text-sm transition-colors ${
                      isAvailable
                        ? 'border-green-500/40 bg-green-500/10 text-green-200'
                        : 'border-white/15 bg-white/5 text-white/70'
                    }`}
                  >
                    {isSavingAvailability ? 'Saving...' : isAvailable ? 'Available for SOS' : 'Off duty'}
                  </button>
                  <button
                    type="button"
                    onClick={() => void armEmergencyAlerts()}
                    disabled={isArmingAlerts}
                    className="rounded-full border border-sky-500/35 bg-sky-500/10 px-4 py-2 text-xs text-sky-100 transition-colors hover:bg-sky-500/20 disabled:opacity-60"
                  >
                    {isArmingAlerts
                      ? 'Enabling alerts...'
                      : notificationPermission === 'granted'
                        ? 'Alerts enabled'
                        : 'Enable alerts'}
                  </button>
                </div>
              </div>
            </div>

            {!myLocation ? (
              <div className="rounded-2xl border border-sky-500/30 bg-sky-500/10 p-4 text-sm text-sky-100">
                Live location is still syncing. Keep this dashboard open and allow precise location access so nearby SOS requests and ETA routing stay accurate.
              </div>
            ) : null}

            {error ? (
              <div className="bg-red-500/10 border border-red-500/30 rounded-2xl p-4 text-red-300 text-sm">
                {error}
              </div>
            ) : null}

            {!assignedSOS && openSOS ? (
              <div className="rounded-2xl border border-amber-400/30 bg-gradient-to-br from-amber-500/12 via-red-500/10 to-white/5 p-6 shadow-[0_18px_60px_rgba(249,115,22,0.12)]">
                <p className="text-xs uppercase tracking-[0.24em] text-amber-100/80">
                  {user?.role === 'driver' ? 'Emergency ride request' : 'Nearby emergency assist'}
                </p>
                <h2 className="mt-2 text-xl font-semibold">
                  {user?.role === 'driver' ? 'EMERGENCY RIDE REQUEST' : 'SOS ready for pickup'}
                </h2>
                <p className="text-white/60 text-sm mt-3">
                  Patient location: {openSOS.lat.toFixed(5)}, {openSOS.lng.toFixed(5)}
                </p>
                <p className="text-white/60 text-sm mt-1">
                  Distance: {typeof openSOS.distanceKm === 'number' ? `${openSOS.distanceKm.toFixed(2)} km away` : 'Calculating from your live location'}
                </p>
                <p className="mt-2 text-xs text-amber-100/70">
                  {notificationPermission === 'granted'
                    ? 'Browser notification and alert beep are active for this request.'
                    : 'Enable alerts above to get browser notifications and the emergency beep.'}
                </p>
                <div className="mt-4 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => acceptOpenSOS().catch((e) => setError(e instanceof Error ? e.message : 'Accept failed'))}
                    className="rounded-lg border border-green-500/40 bg-green-500/20 px-4 py-2 text-green-200 transition-colors hover:bg-green-500/30"
                  >
                    Accept SOS
                  </button>
                  <button
                    type="button"
                    onClick={ignoreOpenSOS}
                    className="rounded-lg border border-white/15 bg-white/5 px-4 py-2 text-white/75 transition-colors hover:border-white/30"
                  >
                    Ignore for now
                  </button>
                </div>
              </div>
            ) : !assignedSOS ? (
              <div className="bg-white/5 border border-white/10 rounded-2xl p-6">
                <h2 className="text-xl font-semibold">Active rides</h2>
                <p className="text-white/60 text-sm mt-3">
                  {isAvailable ? 'Waiting for a nearby SOS request.' : 'You are off duty, so new SOS requests are paused.'}
                </p>
              </div>
            ) : (
              <div className="bg-white/5 border border-white/10 rounded-2xl p-6">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-xs uppercase tracking-[0.24em] text-white/45">Active ride</p>
                    <h2 className="text-2xl font-semibold mt-2">{rideStatusLabel}</h2>
                  </div>
                  <div className="rounded-full border border-green-500/30 bg-green-500/10 px-3 py-1 text-xs text-green-300">
                    Live tracking
                  </div>
                </div>

                {!myLocation ? (
                  <p className="text-white/60 text-sm mt-4">Waiting for your live location...</p>
                ) : (
                  <div className="space-y-4 mt-4">
                    {assignedSOS?.user_phone ? (
                      <a
                        href={`tel:${assignedSOS.user_phone}`}
                        className="inline-flex items-center px-3 py-2 rounded-lg bg-green-500/20 hover:bg-green-500/30 border border-green-500/40 text-green-200 text-sm"
                      >
                        Call Patient: {assignedSOS.user_phone}
                      </a>
                    ) : (
                      <p className="text-white/60 text-sm">User phone not available yet.</p>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="rounded-xl border border-white/10 bg-white/5 p-4">
                        <p className="text-xs text-white/55">
                          {normalizedStatus === 'en_route_hospital' ? 'ETA to hospital' : 'ETA to pickup'}
                        </p>
                        <p className="text-xl font-semibold mt-1">
                          {routeMetrics?.etaMinutes ? `${routeMetrics.etaMinutes} min` : '--'}
                        </p>
                        <p className="text-[11px] text-white/45 mt-1">
                          {routeMetrics?.mode === 'route' ? 'Driving route' : routeMetrics ? 'Approximate' : 'Waiting for route'}
                        </p>
                      </div>
                      <div className="rounded-xl border border-white/10 bg-white/5 p-4">
                        <p className="text-xs text-white/55">
                          {normalizedStatus === 'en_route_hospital' ? 'Distance to hospital' : 'Distance to pickup'}
                        </p>
                        <p className="text-xl font-semibold mt-1">
                          {routeMetrics?.distanceKm ? `${routeMetrics.distanceKm.toFixed(2)} km` : '--'}
                        </p>
                        <p className="text-[11px] text-white/45 mt-1">Updated as you and the patient move.</p>
                      </div>
                      <div className="rounded-xl border border-white/10 bg-white/5 p-4">
                        <p className="text-xs text-white/55">Assigned at</p>
                        <p className="text-xl font-semibold mt-1">
                          {assignedSOS?.assigned_at ? new Date(assignedSOS.assigned_at).toLocaleTimeString() : '--'}
                        </p>
                        <p className="text-[11px] text-white/45 mt-1">Pickup and hospital timers follow this ride.</p>
                      </div>
                    </div>

                    {selectedHospital ? (
                      <div className="rounded-2xl border border-sky-500/20 bg-sky-500/10 p-4">
                        <p className="text-xs uppercase tracking-[0.22em] text-sky-100/70">
                          {normalizedStatus === 'en_route_hospital' ? 'Selected hospital' : 'Nearest hospital preview'}
                        </p>
                        <p className="text-lg font-semibold mt-2">{selectedHospital.name}</p>
                        <p className="text-sm text-white/60 mt-1">
                          {selectedHospital.address || selectedHospital.vicinity || 'Address unavailable'}
                        </p>
                      </div>
                    ) : null}

                    <div className="flex flex-wrap gap-2">
                      {normalizedStatus === 'assigned' || normalizedStatus === null ? (
                        <button
                          type="button"
                          onClick={() => void markArrivedPickup()}
                          disabled={isUpdatingStatus}
                          className="px-3 py-2 rounded-lg bg-blue-500/20 hover:bg-blue-500/30 border border-blue-500/40 text-blue-200 text-sm disabled:opacity-60"
                        >
                          {isUpdatingStatus ? 'Updating...' : 'Arrived at Pickup'}
                        </button>
                      ) : null}
                      {normalizedStatus === 'arrived_pickup' ? (
                        <button
                          type="button"
                          onClick={() => void confirmPickup()}
                          disabled={isUpdatingStatus}
                          className="px-3 py-2 rounded-lg bg-orange-500/20 hover:bg-orange-500/30 border border-orange-500/40 text-orange-200 text-sm disabled:opacity-60"
                        >
                          {isUpdatingStatus ? 'Confirming...' : 'Confirm Pickup'}
                        </button>
                      ) : null}
                      {normalizedStatus === 'en_route_hospital' ? (
                        <button
                          type="button"
                          onClick={() => void markArrivedHospital()}
                          disabled={isUpdatingStatus}
                          className="px-3 py-2 rounded-lg bg-green-500/20 hover:bg-green-500/30 border border-green-500/40 text-green-200 text-sm disabled:opacity-60"
                        >
                          {isUpdatingStatus ? 'Updating...' : 'Arrived at Hospital'}
                        </button>
                      ) : null}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="space-y-4">
            <div className="bg-white/5 border border-white/10 rounded-2xl p-4">
              {assignedSOS && myLocation ? (
                <div className="rounded-2xl overflow-hidden border border-white/10">
                  <VolunteersMap
                    patient={[assignedSOS.lat, assignedSOS.lng]}
                    volunteer={[myLocation.lat, myLocation.lng]}
                    volunteerKey={`responder-live-${assignedSOS._id}`}
                    hospitals={hospitals}
                    routeDestination={routeDestination}
                    patientLabel="Patient"
                    volunteerLabel={responderLabel}
                    highlightHospitalPlaceId={selectedHospital?.placeId || null}
                    onRouteUpdate={(nextRoute) => {
                      setRouteSummary(nextRoute)
                    }}
                  />
                </div>
              ) : (
                <p className="text-white/60 text-sm">Accept a ride to unlock live navigation.</p>
              )}
            </div>

            <div className="bg-white/5 border border-white/10 rounded-2xl p-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h3 className="text-lg font-semibold">Hospital options</h3>
                  <p className="text-sm text-white/55 mt-1">
                    Choose the hospital before pickup confirmation, or switch it while en route if conditions change.
                  </p>
                </div>
                <span className="text-sm text-white/45">{hospitals.length}</span>
              </div>

              {hospitals.length === 0 ? (
                <p className="text-white/55 text-sm mt-4">Hospital lookup is still loading.</p>
              ) : (
                <div className="space-y-3 mt-4">
                  {hospitals.slice(0, 4).map((hospital) => {
                    const isSelected = selectedHospital?.placeId === hospital.placeId
                    return (
                      <div
                        key={hospital.placeId}
                        className={`rounded-xl border p-3 ${
                          isSelected ? 'border-sky-400/40 bg-sky-500/10' : 'border-white/10 bg-white/[0.03]'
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
                        <button
                          type="button"
                          onClick={() => void changeHospital(hospital)}
                          disabled={isUpdatingStatus && normalizedStatus === 'en_route_hospital'}
                          className={`mt-3 px-3 py-2 rounded-lg border text-sm ${
                            isSelected
                              ? 'border-sky-400/40 bg-sky-500/10 text-sky-100'
                              : 'border-white/15 bg-white/5 text-white/75 hover:border-white/30'
                          }`}
                        >
                          {isSelected ? 'Selected hospital' : normalizedStatus === 'en_route_hospital' ? 'Change hospital' : 'Use this hospital'}
                        </button>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
