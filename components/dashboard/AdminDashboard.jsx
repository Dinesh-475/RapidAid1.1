'use client'

import { useEffect, useMemo, useState } from 'react'
import { useAuth } from '@/hooks/useAuth'
import DashboardShell from '@/components/dashboard/DashboardShell'
import { VolunteersMap } from '@/components/emergency/VolunteersMap'
import { getNearbyHospitals } from '@/lib/HospitalService'
import { getAccessToken } from '@/lib/auth'
import { subscribeToRealtime } from '@/lib/realtime-client'
import { getSosStatusLabel } from '@/lib/sos'

function formatLabel(value) {
  return String(value || '')
    .split('_')
    .filter(Boolean)
    .map((segment) => segment.charAt(0).toUpperCase() + segment.slice(1))
    .join(' ')
}

function buildVolunteerAddress(profile) {
  if (!profile) return '—'
  return [profile.addressLine1, profile.addressLine2, profile.city, profile.state, profile.postalCode].filter(Boolean).join(', ') || '—'
}

export default function AdminDashboard() {
  const { user, logout } = useAuth()
  const [activeSOS, setActiveSOS] = useState(null)
  const [tracking, setTracking] = useState(null)
  const [hospitals, setHospitals] = useState([])
  const [drivers, setDrivers] = useState([])
  const [volunteers, setVolunteers] = useState([])
  const [directoryItems, setDirectoryItems] = useState([])
  const [directorySearch, setDirectorySearch] = useState('')
  const [directoryRoleFilter, setDirectoryRoleFilter] = useState('all')
  const [directoryStatusFilter, setDirectoryStatusFilter] = useState('all')
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [volunteerSearch, setVolunteerSearch] = useState('')
  const [volunteerStatusFilter, setVolunteerStatusFilter] = useState('all')
  const [error, setError] = useState('')
  const [isSavingDriver, setIsSavingDriver] = useState('')
  const [isSavingVolunteer, setIsSavingVolunteer] = useState('')
  const [isSavingDirectoryRecord, setIsSavingDirectoryRecord] = useState('')
  const [selectedVolunteerId, setSelectedVolunteerId] = useState('')
  const [isDirectoryLoading, setIsDirectoryLoading] = useState(false)
  const [realtimeTick, setRealtimeTick] = useState(0)

  useEffect(() => {
    return subscribeToRealtime({
      userId: user?.id,
      role: user?.role,
      sosId: activeSOS?._id,
      onStatusChange: () => {
        setRealtimeTick((current) => current + 1)
      },
      onLocationChange: (payload) => {
        if (!activeSOS?._id || payload?.sosId === activeSOS._id) {
          setRealtimeTick((current) => current + 1)
        }
      },
      onNewSOS: () => {
        setRealtimeTick((current) => current + 1)
      },
      onDriverAvailability: () => {
        setRealtimeTick((current) => current + 1)
      },
    })
  }, [activeSOS?._id, user?.id, user?.role])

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
  }, [realtimeTick, user?.id])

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
  }, [realtimeTick, search, statusFilter])

  useEffect(() => {
    let mounted = true
    const token = getAccessToken()
    const query = new URLSearchParams({ role: 'volunteer' })
    if (volunteerSearch.trim()) query.set('search', volunteerSearch.trim())
    if (volunteerStatusFilter !== 'all') query.set('status', volunteerStatusFilter)

    const loadVolunteers = async () => {
      try {
        const res = await fetch(`/api/admin/users?${query.toString()}`, {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        })
        const data = await res.json()
        if (!res.ok) throw new Error(data?.error?.message || 'Failed to load volunteers')
        if (!mounted) return
        setVolunteers(Array.isArray(data?.items) ? data.items : [])
      } catch (e) {
        if (!mounted) return
        setError(e instanceof Error ? e.message : 'Failed to load volunteers')
      }
    }

    void loadVolunteers()
    const intervalId = setInterval(loadVolunteers, 10000)
    return () => {
      mounted = false
      clearInterval(intervalId)
    }
  }, [realtimeTick, volunteerSearch, volunteerStatusFilter])

  useEffect(() => {
    let mounted = true
    const token = getAccessToken()
    const controller = new AbortController()
    const query = new URLSearchParams()

    if (directorySearch.trim()) query.set('search', directorySearch.trim())
    if (directoryRoleFilter !== 'all') query.set('role', directoryRoleFilter)
    if (directoryStatusFilter !== 'all') query.set('status', directoryStatusFilter)

    const timeoutId = window.setTimeout(async () => {
      try {
        if (!mounted) return
        setIsDirectoryLoading(true)
        const res = await fetch(`/api/admin/users?${query.toString()}`, {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
          signal: controller.signal,
        })
        const data = await res.json()
        if (!res.ok) throw new Error(data?.error?.message || 'Failed to search admin records')
        if (!mounted) return
        setDirectoryItems(Array.isArray(data?.items) ? data.items : [])
      } catch (e) {
        if (!mounted || controller.signal.aborted) return
        setError(e instanceof Error ? e.message : 'Failed to search admin records')
      } finally {
        if (mounted && !controller.signal.aborted) {
          setIsDirectoryLoading(false)
        }
      }
    }, 250)

    return () => {
      mounted = false
      controller.abort()
      window.clearTimeout(timeoutId)
    }
  }, [directoryRoleFilter, directorySearch, directoryStatusFilter, realtimeTick])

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
  }, [activeSOS?._id, realtimeTick])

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

  useEffect(() => {
    if (volunteers.length === 0) {
      setSelectedVolunteerId('')
      return
    }

    const exists = volunteers.some((volunteer) => volunteer.id === selectedVolunteerId)
    if (!exists) {
      setSelectedVolunteerId(volunteers[0].id)
    }
  }, [selectedVolunteerId, volunteers])

  const stats = useMemo(() => {
    const total = drivers.length
    const approved = drivers.filter((driver) => driver.approvalStatus === 'approved').length
    const pending = drivers.filter((driver) => driver.approvalStatus === 'pending').length
    const online = drivers.filter((driver) => driver.available).length

    return { total, approved, pending, online }
  }, [drivers])

  const selectedVolunteer = useMemo(
    () => volunteers.find((volunteer) => volunteer.id === selectedVolunteerId) || null,
    [selectedVolunteerId, volunteers],
  )

  const syncDirectoryRecord = (payload) => {
    if (!payload?.id) return
    setDirectoryItems((current) =>
      current.map((item) =>
        item.id === payload.id
          ? {
              ...item,
              ...payload,
            }
          : item,
      ),
    )
  }

  const syncManagedRecord = (payload) => {
    if (!payload?.id) return

    syncDirectoryRecord(payload)
    setDrivers((current) =>
      current.map((driver) =>
        driver.id === payload.id
          ? {
              ...driver,
              ...payload,
            }
          : driver,
      ),
    )
    setVolunteers((current) =>
      current.map((volunteer) =>
        volunteer.id === payload.id
          ? {
              ...volunteer,
              ...payload,
            }
          : volunteer,
      ),
    )
  }

  const updateDriverStatus = async (id, action) => {
    setIsSavingDriver(id)
    setError('')
    try {
      const token = getAccessToken()
      const res = await fetch('/api/admin/users', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ id, action }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data?.error?.message || 'Failed to update driver')

      syncManagedRecord(data?.item || {})
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to update driver')
    } finally {
      setIsSavingDriver('')
    }
  }

  const updateVolunteerStatus = async (id, action) => {
    setIsSavingVolunteer(id)
    setError('')
    try {
      const token = getAccessToken()
      const res = await fetch('/api/admin/users', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ id, action }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data?.error?.message || 'Failed to update volunteer')

      syncManagedRecord(data?.item || {})
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to update volunteer')
    } finally {
      setIsSavingVolunteer('')
    }
  }

  const updateDirectoryStatus = async (item, action) => {
    if (!item?.id || item.role === 'admin') return
    if (item.role === 'driver') {
      await updateDriverStatus(item.id, action)
      return
    }

    setIsSavingDirectoryRecord(item.id)
    setError('')
    try {
      const token = getAccessToken()
      const res = await fetch('/api/admin/users', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ id: item.id, action }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data?.error?.message || 'Failed to update account')

      syncManagedRecord(data?.item || {})
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to update account')
    } finally {
      setIsSavingDirectoryRecord('')
    }
  }

  return (
    <DashboardShell
      eyebrow="RapidAid Operations"
      title="Admin Dashboard"
      description="Review registrations, monitor the live SOS network, and keep responder coverage healthy from one cleaner control surface."
      user={user}
      logout={logout}
    >
      {error ? <div className="ra-banner ra-banner-error">{error}</div> : null}

      <div className="grid gap-4 md:grid-cols-4 mt-4">
          {[
            { label: 'Drivers registered', value: stats.total },
            { label: 'Approved drivers', value: stats.approved },
            { label: 'Pending approval', value: stats.pending },
            { label: 'Online now', value: stats.online },
          ].map((stat) => (
            <div key={stat.label} className="ra-kpi-card">
              <p className="text-sm text-white/55">{stat.label}</p>
              <p className="text-3xl font-semibold mt-2">{stat.value}</p>
            </div>
          ))}
        </div>

        <div className="ra-panel p-6 mt-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <h2 className="text-xl font-semibold">Admin Search Console</h2>
              <p className="text-white/60 text-sm mt-1">
                Search users, drivers, volunteers, and admins by name, email, phone, user ID, or vehicle details.
              </p>
            </div>
            <div className="text-sm text-white/50">
              {isDirectoryLoading ? 'Searching...' : `${directoryItems.length} result${directoryItems.length === 1 ? '' : 's'}`}
            </div>
          </div>

          <div className="grid gap-3 mt-5 lg:grid-cols-[1.6fr_0.8fr_0.8fr]">
            <input
              type="text"
              value={directorySearch}
              onChange={(event) => setDirectorySearch(event.target.value)}
              placeholder="Search by name, email, phone, user ID, vehicle type"
              className="ra-input"
            />
            <select
              value={directoryRoleFilter}
              onChange={(event) => setDirectoryRoleFilter(event.target.value)}
              className="ra-input"
            >
              <option value="all">All roles</option>
              <option value="user">Users</option>
              <option value="driver">Drivers</option>
              <option value="volunteer">Volunteers</option>
              <option value="admin">Admins</option>
            </select>
            <select
              value={directoryStatusFilter}
              onChange={(event) => setDirectoryStatusFilter(event.target.value)}
              className="ra-input"
            >
              <option value="all">All statuses</option>
              <option value="pending">Pending</option>
              <option value="approved">Approved</option>
              <option value="rejected">Rejected</option>
              <option value="blocked">Blocked</option>
            </select>
          </div>

          {directoryItems.length === 0 ? (
            <p className="text-white/55 text-sm mt-6">
              {directorySearch || directoryRoleFilter !== 'all' || directoryStatusFilter !== 'all'
                ? 'No records match this search yet.'
                : 'Start typing to search the full admin directory.'}
            </p>
          ) : (
            <div className="space-y-3 mt-6">
              {directoryItems.map((item) => (
                <div key={item.id} className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                  <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-lg font-semibold">{item.name || 'Unnamed record'}</p>
                        <span className="rounded-full border border-white/15 bg-white/5 px-2.5 py-1 text-xs text-white/75">
                          {item.role}
                        </span>
                        <span className={`rounded-full px-2.5 py-1 text-xs border ${
                          item.status === 'approved'
                            ? 'border-green-500/30 bg-green-500/10 text-green-200'
                            : item.status === 'rejected' || item.status === 'blocked'
                              ? 'border-red-500/30 bg-red-500/10 text-red-200'
                              : 'border-yellow-500/30 bg-yellow-500/10 text-yellow-200'
                        }`}>
                          {item.status}
                        </span>
                      </div>
                      <p className="text-white/60 text-sm mt-2">{item.email} | {item.phone || 'No phone added'}</p>
                      <p className="text-white/50 text-sm mt-1">
                        {item.userId || 'No user ID'}{item.vehicleType ? ` | Vehicle: ${item.vehicleType}` : ''}
                        {item.licenseNumber ? ` | License: ${item.licenseNumber}` : ''}
                      </p>
                      {item.volunteerProfile ? (
                        <p className="text-white/50 text-sm mt-1">
                          Volunteer: {formatLabel(item.volunteerProfile.category)} | Blood group:{' '}
                          {String(item.volunteerProfile.bloodGroup || '').toUpperCase() || '—'} | Occupation:{' '}
                          {formatLabel(item.volunteerProfile.occupation)}
                        </p>
                      ) : null}
                    </div>
                    <div className="flex flex-col gap-3 lg:items-end">
                      <div className="text-sm text-white/45 lg:text-right">
                        <p>Created: {item.createdAt ? new Date(item.createdAt).toLocaleDateString() : '—'}</p>
                        <p className="mt-1">Last seen: {item.lastSeen ? new Date(item.lastSeen).toLocaleString() : 'Never'}</p>
                      </div>
                      {item.role !== 'admin' ? (
                        <div className="flex flex-wrap gap-2 lg:justify-end">
                          <button
                            type="button"
                            onClick={() => updateDirectoryStatus(item, 'approve')}
                            disabled={
                              isSavingDirectoryRecord === item.id ||
                              isSavingDriver === item.id ||
                              item.status === 'approved'
                            }
                            className="px-3 py-2 rounded-lg bg-green-500/20 hover:bg-green-500/30 border border-green-500/40 text-green-200 text-sm disabled:opacity-50"
                          >
                            {isSavingDirectoryRecord === item.id || isSavingDriver === item.id ? 'Saving...' : 'Approve'}
                          </button>
                          <button
                            type="button"
                            onClick={() => updateDirectoryStatus(item, 'reject')}
                            disabled={
                              isSavingDirectoryRecord === item.id ||
                              isSavingDriver === item.id ||
                              item.status === 'rejected'
                            }
                            className="px-3 py-2 rounded-lg bg-red-500/20 hover:bg-red-500/30 border border-red-500/40 text-red-200 text-sm disabled:opacity-50"
                          >
                            {isSavingDirectoryRecord === item.id || isSavingDriver === item.id ? 'Saving...' : 'Reject'}
                          </button>
                          {item.role !== 'driver' ? (
                            <button
                              type="button"
                              onClick={() => updateDirectoryStatus(item, 'block')}
                              disabled={isSavingDirectoryRecord === item.id || item.status === 'blocked'}
                              className="px-3 py-2 rounded-lg bg-red-500/10 hover:bg-red-500/20 border border-red-500/25 text-red-100 text-sm disabled:opacity-50"
                            >
                              {isSavingDirectoryRecord === item.id ? 'Saving...' : 'Block'}
                            </button>
                          ) : null}
                        </div>
                      ) : null}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="ra-panel p-6 mt-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <h2 className="text-xl font-semibold">Volunteer Approval Queue</h2>
              <p className="text-white/60 text-sm mt-1">
                Review volunteer type, credentials, documents, emergency contact, address, blood group, and live location before approval.
              </p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:w-[420px]">
              <input
                type="text"
                value={volunteerSearch}
                onChange={(event) => setVolunteerSearch(event.target.value)}
                placeholder="Search volunteer name, phone, ID, category"
                className="ra-input"
              />
              <select
                value={volunteerStatusFilter}
                onChange={(event) => setVolunteerStatusFilter(event.target.value)}
                className="ra-input"
              >
                <option value="all">All statuses</option>
                <option value="pending">Pending</option>
                <option value="approved">Approved</option>
                <option value="rejected">Rejected</option>
                <option value="blocked">Blocked</option>
              </select>
            </div>
          </div>

          {volunteers.length === 0 ? (
            <p className="text-white/55 text-sm mt-6">No volunteer records match this filter yet.</p>
          ) : (
            <div className="grid gap-4 mt-6 xl:grid-cols-[1.2fr_0.8fr]">
              <div className="space-y-3">
                {volunteers.map((volunteer) => (
                  <div key={volunteer.id} className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                    <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-lg font-semibold">{volunteer.name || 'Unnamed volunteer'}</p>
                          <span className={`rounded-full px-2.5 py-1 text-xs border ${
                            volunteer.status === 'approved'
                              ? 'border-green-500/30 bg-green-500/10 text-green-200'
                              : volunteer.status === 'rejected' || volunteer.status === 'blocked'
                                ? 'border-red-500/30 bg-red-500/10 text-red-200'
                                : 'border-yellow-500/30 bg-yellow-500/10 text-yellow-200'
                          }`}>
                            {volunteer.status}
                          </span>
                          <span className="rounded-full border border-white/15 bg-white/5 px-2.5 py-1 text-xs text-white/75">
                            {formatLabel(volunteer.volunteerProfile?.category)}
                          </span>
                        </div>
                        <p className="text-white/60 text-sm mt-2">{volunteer.email} | {volunteer.phone || 'No phone'}</p>
                        {volunteer.volunteerCode ? (
                          <p className="text-white/50 text-sm mt-1">
                            Volunteer code: <span className="font-semibold tracking-[0.16em] text-white">{volunteer.volunteerCode}</span>
                          </p>
                        ) : null}
                        <p className="text-white/50 text-sm mt-1">
                          Emergency contact: {volunteer.emergencyContact || 'Not added'} | Blood group:{' '}
                          {String(volunteer.volunteerProfile?.bloodGroup || '').toUpperCase() || '—'}
                        </p>
                        <p className="text-white/50 text-sm mt-1">
                          Occupation: {formatLabel(volunteer.volunteerProfile?.occupation)} | Credential:{' '}
                          {volunteer.volunteerProfile?.credentialNumber || '—'}
                        </p>
                        <p className="text-white/50 text-sm mt-1">Address: {buildVolunteerAddress(volunteer.volunteerProfile)}</p>
                      </div>

                      <div className="flex flex-wrap gap-2 lg:max-w-[280px] lg:justify-end">
                        <button
                          type="button"
                          onClick={() => setSelectedVolunteerId(volunteer.id)}
                          className="px-4 py-2 rounded-lg bg-white/10 hover:bg-white/15 border border-white/10 text-sm"
                        >
                          View details
                        </button>
                        <button
                          type="button"
                          onClick={() => updateVolunteerStatus(volunteer.id, 'approve')}
                          disabled={isSavingVolunteer === volunteer.id || volunteer.status === 'approved'}
                          className="px-4 py-2 rounded-lg bg-green-500/20 hover:bg-green-500/30 border border-green-500/40 text-green-200 text-sm disabled:opacity-50"
                        >
                          {isSavingVolunteer === volunteer.id ? 'Saving...' : 'Approve'}
                        </button>
                        <button
                          type="button"
                          onClick={() => updateVolunteerStatus(volunteer.id, 'reject')}
                          disabled={isSavingVolunteer === volunteer.id || volunteer.status === 'rejected'}
                          className="px-4 py-2 rounded-lg bg-red-500/20 hover:bg-red-500/30 border border-red-500/40 text-red-200 text-sm disabled:opacity-50"
                        >
                          {isSavingVolunteer === volunteer.id ? 'Saving...' : 'Reject'}
                        </button>
                        <button
                          type="button"
                          onClick={() => updateVolunteerStatus(volunteer.id, 'block')}
                          disabled={isSavingVolunteer === volunteer.id || volunteer.status === 'blocked'}
                          className="px-4 py-2 rounded-lg bg-red-500/10 hover:bg-red-500/20 border border-red-500/25 text-red-100 text-sm disabled:opacity-50"
                        >
                          {isSavingVolunteer === volunteer.id ? 'Saving...' : 'Block'}
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
                <h3 className="text-lg font-semibold">Volunteer Details</h3>
                {!selectedVolunteer ? (
                  <p className="text-white/55 text-sm mt-3">Select a volunteer to review the full profile.</p>
                ) : (
                  <div className="space-y-4 mt-4 text-sm">
                    <div>
                      <p className="text-white/45">Name</p>
                      <p className="text-white mt-1">{selectedVolunteer.name || '—'}</p>
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <p className="text-white/45">Volunteer ID</p>
                        <p className="text-white mt-1">{selectedVolunteer.userId || '—'}</p>
                      </div>
                      <div>
                        <p className="text-white/45">Volunteer code</p>
                        <p className="text-white mt-1">{selectedVolunteer.volunteerCode || '—'}</p>
                      </div>
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <p className="text-white/45">Status</p>
                        <p className="text-white mt-1">{selectedVolunteer.status || 'pending'}</p>
                      </div>
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <p className="text-white/45">Email</p>
                        <p className="text-white mt-1">{selectedVolunteer.email || '—'}</p>
                      </div>
                      <div>
                        <p className="text-white/45">Phone</p>
                        <p className="text-white mt-1">{selectedVolunteer.phone || '—'}</p>
                      </div>
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <p className="text-white/45">Emergency mobile</p>
                        <p className="text-white mt-1">{selectedVolunteer.emergencyContact || '—'}</p>
                      </div>
                      <div>
                        <p className="text-white/45">Password</p>
                        <p className="text-white mt-1">{selectedVolunteer.passwordStatus || 'Stored securely and not viewable'}</p>
                      </div>
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <p className="text-white/45">Volunteer type</p>
                        <p className="text-white mt-1">{formatLabel(selectedVolunteer.volunteerProfile?.category)}</p>
                      </div>
                      <div>
                        <p className="text-white/45">Occupation</p>
                        <p className="text-white mt-1">{formatLabel(selectedVolunteer.volunteerProfile?.occupation)}</p>
                      </div>
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <p className="text-white/45">Qualification / degree</p>
                        <p className="text-white mt-1">{selectedVolunteer.volunteerProfile?.qualificationTitle || '—'}</p>
                      </div>
                      <div>
                        <p className="text-white/45">Specialization</p>
                        <p className="text-white mt-1">
                          {selectedVolunteer.volunteerProfile?.specialization
                            ? formatLabel(selectedVolunteer.volunteerProfile.specialization)
                            : '—'}
                        </p>
                      </div>
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <p className="text-white/45">Credential number</p>
                        <p className="text-white mt-1">{selectedVolunteer.volunteerProfile?.credentialNumber || '—'}</p>
                      </div>
                      <div>
                        <p className="text-white/45">ID number</p>
                        <p className="text-white mt-1">{selectedVolunteer.volunteerProfile?.idNumber || '—'}</p>
                      </div>
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <p className="text-white/45">Organization / workplace</p>
                        <p className="text-white mt-1">{selectedVolunteer.volunteerProfile?.organizationName || '—'}</p>
                      </div>
                      <div>
                        <p className="text-white/45">Blood group</p>
                        <p className="text-white mt-1">
                          {String(selectedVolunteer.volunteerProfile?.bloodGroup || '').toUpperCase() || '—'}
                        </p>
                      </div>
                    </div>
                    <div>
                      <p className="text-white/45">Address</p>
                      <p className="text-white mt-1">{buildVolunteerAddress(selectedVolunteer.volunteerProfile)}</p>
                    </div>
                    <div>
                      <p className="text-white/45">Registered location</p>
                      <p className="text-white mt-1">
                        {typeof selectedVolunteer.volunteerProfile?.latitude === 'number' &&
                        typeof selectedVolunteer.volunteerProfile?.longitude === 'number'
                          ? `${selectedVolunteer.volunteerProfile.latitude.toFixed(5)}, ${selectedVolunteer.volunteerProfile.longitude.toFixed(5)}`
                          : 'No captured location'}
                      </p>
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <p className="text-white/45">Submitted at</p>
                        <p className="text-white mt-1">
                          {selectedVolunteer.volunteerProfile?.submittedAt
                            ? new Date(selectedVolunteer.volunteerProfile.submittedAt).toLocaleString()
                            : '—'}
                        </p>
                      </div>
                      <div>
                        <p className="text-white/45">Live location</p>
                        <p className="text-white mt-1">
                          {selectedVolunteer.available &&
                          typeof selectedVolunteer.currentLat === 'number' &&
                          typeof selectedVolunteer.currentLng === 'number'
                            ? `${selectedVolunteer.currentLat.toFixed(5)}, ${selectedVolunteer.currentLng.toFixed(5)}`
                            : 'Offline / hidden'}
                        </p>
                      </div>
                    </div>
                    <div>
                      <p className="text-white/45">Uploaded documents</p>
                      {selectedVolunteer.volunteerProfile?.documentUrls?.length ? (
                        <div className="mt-2 flex flex-wrap gap-2">
                          {selectedVolunteer.volunteerProfile.documentUrls.map((url) => (
                            <a
                              key={url}
                              href={url}
                              target="_blank"
                              rel="noreferrer"
                              className="rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-xs text-white/78 hover:bg-white/10"
                            >
                              Open document
                            </a>
                          ))}
                        </div>
                      ) : (
                        <p className="text-white mt-1">No documents uploaded</p>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        <div className="ra-panel p-6 mt-4">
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
                className="ra-input"
              />
              <select
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value)}
                className="ra-input"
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

        <div className="ra-panel p-6 mt-4">
          <h2 className="text-xl font-semibold mb-2">Live SOS Map</h2>
          {!activeSOS ? (
            <div className="ra-empty-state">No active SOS currently. Live maps will appear here as soon as an emergency is opened.</div>
          ) : !patientPosition ? (
            <div className="ra-empty-state">Waiting for patient location before the live tracking map can render.</div>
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
                  patientPhone={activeSOS?.user_phone || tracking?.userPhone || null}
                  volunteer={
                    tracking?.responderLocation
                      ? [tracking.responderLocation.lat, tracking.responderLocation.lng]
                      : null
                  }
                  volunteerKey={`admin-sos-${activeSOS._id}`}
                  volunteerPhone={tracking?.responder?.phone || null}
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
    </DashboardShell>
  )
}
