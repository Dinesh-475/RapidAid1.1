'use client'

import { useEffect, useMemo, useState } from 'react'
import { useAuth } from '@/hooks/useAuth'
import { VolunteersMap } from '@/components/emergency/VolunteersMap'
import { getNearbyHospitals } from '@/lib/HospitalService'
import { getAccessToken } from '@/lib/auth'
import { getSosStatusLabel } from '@/lib/sos'

export default function AdminDashboard() {
  const { user, logout } = useAuth()
  const [activeSOS, setActiveSOS] = useState(null)
  const [tracking, setTracking] = useState(null)
  const [hospitals, setHospitals] = useState([])
  const [drivers, setDrivers] = useState([])
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [error, setError] = useState('')
  const [isSavingDriver, setIsSavingDriver] = useState('')

  useEffect(() => {
    let mounted = true
    const token = getAccessToken()

    const load = async () => {
      try {
        const res = await fetch('/api/sos?limit=25', {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        })
        const data = await res.json()
        if (!res.ok) throw new Error(data?.error?.message || 'Failed to load active SOS')
        if (!mounted) return
        const active = (data.items || []).find((item) =>
          ['pending', 'assigned', 'arrived_pickup', 'en_route_hospital', 'open', 'accepted', 'arrived'].includes(
            String(item.status || '').toLowerCase(),
          ),
        )
        setActiveSOS(active || null)
      } catch (e) {
        if (!mounted) return
        setError(e instanceof Error ? e.message : 'Failed to load active SOS')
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
    let mounted = true
    const token = getAccessToken()

    const query = new URLSearchParams()
    if (search.trim()) query.set('search', search.trim())
    if (statusFilter !== 'all') query.set('status', statusFilter)

    const loadDrivers = async () => {
      try {
        const res = await fetch(`/api/admin/drivers?${query.toString()}`, {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        })
        const data = await res.json()
        if (!res.ok) throw new Error(data?.error?.message || 'Failed to load drivers')
        if (!mounted) return
        setDrivers(Array.isArray(data?.items) ? data.items : [])
      } catch (e) {
        if (!mounted) return
        setError(e instanceof Error ? e.message : 'Failed to load drivers')
      }
    }

    void loadDrivers()
    const intervalId = setInterval(loadDrivers, 10000)
    return () => {
      mounted = false
      clearInterval(intervalId)
    }
  }, [search, statusFilter])

  useEffect(() => {
    if (!activeSOS?._id) {
      setTracking(null)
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
        if (!res.ok) throw new Error(data?.error?.message || 'Failed to load tracking data')
        if (!mounted) return
        setTracking(data.item || null)
      } catch (e) {
        if (!mounted) return
        setError(e instanceof Error ? e.message : 'Failed to load tracking data')
      }
    }

    void load()
    const intervalId = setInterval(load, 3000)
    return () => {
      mounted = false
      clearInterval(intervalId)
    }
  }, [activeSOS?._id])

  const patientPosition = useMemo(() => {
    const lat =
      typeof tracking?.userLocation?.lat === 'number'
        ? tracking.userLocation.lat
        : typeof activeSOS?.lat === 'number'
          ? activeSOS.lat
          : null
    const lng =
      typeof tracking?.userLocation?.lng === 'number'
        ? tracking.userLocation.lng
        : typeof activeSOS?.lng === 'number'
          ? activeSOS.lng
          : null
    return typeof lat === 'number' && typeof lng === 'number' ? [lat, lng] : null
  }, [tracking, activeSOS])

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

  const stats = useMemo(() => {
    const total = drivers.length
    const approved = drivers.filter((driver) => driver.approvalStatus === 'approved').length
    const pending = drivers.filter((driver) => driver.approvalStatus === 'pending').length
    const online = drivers.filter((driver) => driver.available).length

    return { total, approved, pending, online }
  }, [drivers])

  const updateDriverStatus = async (id, action) => {
    setIsSavingDriver(id)
    setError('')
    try {
      const token = getAccessToken()
      const res = await fetch('/api/admin/drivers', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ id, action }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data?.error?.message || 'Failed to update driver')

      setDrivers((current) =>
        current.map((driver) =>
          driver.id === id
            ? {
                ...driver,
                approved: data?.item?.approved,
                approvalStatus: data?.item?.approvalStatus,
                available: data?.item?.available,
              }
            : driver,
        ),
      )
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to update driver')
    } finally {
      setIsSavingDriver('')
    }
  }

  return (
    <div className="min-h-screen bg-black text-white">
      <div className="max-w-6xl mx-auto px-4 py-6 sm:px-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between mb-8">
          <div>
            <h1 className="text-3xl font-bold">Admin Dashboard</h1>
            <p className="text-white/60 mt-1">Approve SOS drivers, watch online coverage, and monitor the active ride lifecycle.</p>
          </div>
          <button
            type="button"
            onClick={() => logout()}
            className="px-4 py-2 rounded-lg bg-red-500/20 hover:bg-red-500/30 border border-red-500/50 transition-colors"
          >
            Logout
          </button>
        </div>

        <div className="bg-white/5 border border-white/10 rounded-2xl p-6">
          <p className="text-sm text-white/60">Signed in as</p>
          <p className="text-lg font-semibold">
            {user?.name ?? 'Unknown'} ({user?.email ?? '—'})
          </p>
          <p className="text-white/60 mt-2">Role: {user?.role}</p>
        </div>

        {error ? (
          <div className="mt-4 bg-red-500/10 border border-red-500/30 rounded-2xl p-4 text-red-300 text-sm">
            {error}
          </div>
        ) : null}

        <div className="grid gap-4 md:grid-cols-4 mt-4">
          {[
            { label: 'Drivers registered', value: stats.total },
            { label: 'Approved drivers', value: stats.approved },
            { label: 'Pending approval', value: stats.pending },
            { label: 'Online now', value: stats.online },
          ].map((stat) => (
            <div key={stat.label} className="rounded-2xl border border-white/10 bg-white/5 p-4">
              <p className="text-sm text-white/55">{stat.label}</p>
              <p className="text-3xl font-semibold mt-2">{stat.value}</p>
            </div>
          ))}
        </div>

        <div className="bg-white/5 border border-white/10 rounded-2xl p-6 mt-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-xl font-semibold">SOS Driver Network</h2>
              <p className="text-white/60 text-sm mt-1">Approve or reject new SOS driver signups. Live coordinates are only visible when drivers are online.</p>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row">
              <input
                type="text"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search name, email, phone"
                className="rounded-xl border border-white/10 bg-black/40 px-4 py-2 text-white"
              />
              <select
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value)}
                className="rounded-xl border border-white/10 bg-black/40 px-4 py-2 text-white"
              >
                <option value="all">All</option>
                <option value="pending">Pending</option>
                <option value="approved">Approved</option>
                <option value="rejected">Rejected</option>
              </select>
            </div>
          </div>

          {drivers.length === 0 ? (
            <p className="text-white/55 text-sm mt-6">No driver records match this filter yet.</p>
          ) : (
            <div className="space-y-3 mt-6">
              {drivers.map((driver) => (
                <div key={driver.id} className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-lg font-semibold">{driver.name}</p>
                        <span className={`rounded-full px-2.5 py-1 text-xs border ${
                          driver.approvalStatus === 'approved'
                            ? 'border-green-500/30 bg-green-500/10 text-green-200'
                            : driver.approvalStatus === 'rejected'
                              ? 'border-red-500/30 bg-red-500/10 text-red-200'
                              : 'border-yellow-500/30 bg-yellow-500/10 text-yellow-200'
                        }`}>
                          {driver.approvalStatus}
                        </span>
                        <span className={`rounded-full px-2.5 py-1 text-xs border ${
                          driver.available
                            ? 'border-green-500/30 bg-green-500/10 text-green-200'
                            : 'border-white/15 bg-white/5 text-white/60'
                        }`}>
                          {driver.available ? 'Online' : 'Offline'}
                        </span>
                      </div>
                      <p className="text-white/60 text-sm mt-2">{driver.email} | {driver.phone || 'No phone'}</p>
                      <p className="text-white/50 text-sm mt-1">
                        Vehicle: {driver.vehicleType || 'Unknown'} | Emergency contact: {driver.emergencyContact || 'Not added'}
                      </p>
                      <p className="text-white/50 text-sm mt-1">
                        Last seen: {driver.lastSeen ? new Date(driver.lastSeen).toLocaleString() : 'Never'}
                      </p>
                      {driver.available && typeof driver.currentLat === 'number' && typeof driver.currentLng === 'number' ? (
                        <p className="text-sky-200 text-sm mt-2">
                          Online location: {driver.currentLat.toFixed(5)}, {driver.currentLng.toFixed(5)}
                        </p>
                      ) : null}
                    </div>

                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => updateDriverStatus(driver.id, 'approve')}
                        disabled={isSavingDriver === driver.id || driver.approvalStatus === 'approved'}
                        className="px-4 py-2 rounded-lg bg-green-500/20 hover:bg-green-500/30 border border-green-500/40 text-green-200 text-sm disabled:opacity-50"
                      >
                        {isSavingDriver === driver.id ? 'Saving...' : 'Approve'}
                      </button>
                      <button
                        type="button"
                        onClick={() => updateDriverStatus(driver.id, 'reject')}
                        disabled={isSavingDriver === driver.id || driver.approvalStatus === 'rejected'}
                        className="px-4 py-2 rounded-lg bg-red-500/20 hover:bg-red-500/30 border border-red-500/40 text-red-200 text-sm disabled:opacity-50"
                      >
                        {isSavingDriver === driver.id ? 'Saving...' : 'Reject'}
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white/5 border border-white/10 rounded-2xl p-6 mt-4">
          <h2 className="text-xl font-semibold mb-2">Live SOS Map</h2>
          {!activeSOS ? (
            <p className="text-white/60 text-sm">No active SOS currently.</p>
          ) : !patientPosition ? (
            <p className="text-white/60 text-sm">Waiting for patient location...</p>
          ) : (
            <div className="space-y-3">
              <p className="text-white/70 text-sm">
                SOS status: <span className="text-white">{getSosStatusLabel(tracking?.status || activeSOS.status)}</span>
              </p>
              {!tracking?.responderLocation ? (
                <p className="text-yellow-300 text-sm">
                  No live volunteer/driver location received yet.
                </p>
              ) : null}
              <p className="text-white/60 text-sm">
                Nearby hospitals detected: {hospitals.length}
              </p>
              <div className="rounded-2xl overflow-hidden border border-white/10">
                <VolunteersMap
                  patient={patientPosition}
                  volunteer={
                    tracking?.responderLocation
                      ? [tracking.responderLocation.lat, tracking.responderLocation.lng]
                      : null
                  }
                  volunteerKey={`admin-sos-${activeSOS._id}`}
                  hospitals={hospitals}
                  routeDestination={
                    tracking?.hospital?.lat && tracking?.hospital?.lng
                      ? [tracking.hospital.lat, tracking.hospital.lng]
                      : patientPosition
                  }
                  patientLabel="Patient"
                  volunteerLabel={tracking?.responder?.role === 'driver' ? 'Driver' : 'Volunteer'}
                  highlightHospitalPlaceId={tracking?.hospital?.placeId || null}
                />
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
