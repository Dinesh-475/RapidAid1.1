'use client'

import { useEffect, useMemo, useState } from 'react'
import { useAuth } from '@/hooks/useAuth'
import { VolunteersMap } from '@/components/emergency/VolunteersMap'

export default function UserDashboard() {
  const { user, logout } = useAuth()
  const [activeSOS, setActiveSOS] = useState(null)
  const [tracking, setTracking] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let mounted = true
    const token = typeof window !== 'undefined' ? localStorage.getItem('rapidaid_token') : null

    const load = async () => {
      try {
        const res = await fetch('/api/sos?limit=1', {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        })
        const data = await res.json()
        if (!res.ok) throw new Error(data?.error?.message || 'Failed to fetch SOS list')
        const current = (data.items || []).find((x) => x.status === 'accepted' || x.status === 'arrived')
        if (!mounted) return
        setActiveSOS(current || null)
      } catch (e) {
        if (!mounted) return
        setError(e instanceof Error ? e.message : 'Failed to fetch SOS list')
      }
    }

    load()
    const i = setInterval(load, 5000)
    return () => {
      mounted = false
      clearInterval(i)
    }
  }, [])

  useEffect(() => {
    if (!activeSOS?._id) {
      setTracking(null)
      return
    }

    let mounted = true
    const token = typeof window !== 'undefined' ? localStorage.getItem('rapidaid_token') : null

    const load = async () => {
      try {
        const res = await fetch(`/api/sos/${activeSOS._id}/tracking`, {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        })
        const data = await res.json()
        if (!res.ok) throw new Error(data?.error?.message || 'Failed to fetch tracking')
        if (!mounted) return
        setTracking(data.item || null)
      } catch (e) {
        if (!mounted) return
        setError(e instanceof Error ? e.message : 'Failed to fetch tracking')
      }
    }

    load()
    const i = setInterval(load, 3000)
    return () => {
      mounted = false
      clearInterval(i)
    }
  }, [activeSOS?._id])

  const volunteerPosition = useMemo(() => {
    if (
      typeof tracking?.volunteerLocation?.lat === 'number' &&
      typeof tracking?.volunteerLocation?.lng === 'number'
    ) {
      return [tracking.volunteerLocation.lat, tracking.volunteerLocation.lng]
    }
    if (
      typeof tracking?.userLocation?.lat === 'number' &&
      typeof tracking?.userLocation?.lng === 'number'
    ) {
      return [tracking.userLocation.lat + 0.003, tracking.userLocation.lng + 0.003]
    }
    return null
  }, [tracking])

  return (
    <div className="min-h-screen bg-black text-white">
      <div className="max-w-4xl mx-auto p-6">
        <div className="flex items-center justify-between gap-4 mb-8">
          <div>
            <h1 className="text-3xl font-bold">User Dashboard</h1>
            <p className="text-white/60 mt-1">Role-gated landing page for User accounts.</p>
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

        <div className="bg-white/5 border border-white/10 rounded-2xl p-6 mt-4">
          <h2 className="text-xl font-semibold mb-2">Volunteer Tracking</h2>
          {!activeSOS ? (
            <p className="text-white/60 text-sm">No active accepted SOS right now.</p>
          ) : !tracking ? (
            <p className="text-white/60 text-sm">Loading tracking...</p>
          ) : volunteerPosition ? (
            <div className="space-y-3">
              <p className="text-white/70 text-sm">
                Status: <span className="text-white">{tracking.status}</span>
              </p>
              {tracking?.volunteerVehicleType || tracking?.volunteerVehicleNumber ? (
                <p className="text-white/60 text-sm">
                  Driver: {tracking?.volunteerVehicleType || 'Vehicle'}{' '}
                  {tracking?.volunteerVehicleNumber ? `(${tracking.volunteerVehicleNumber})` : ''}
                </p>
              ) : null}
              {tracking?.volunteerPhone ? (
                <a
                  href={`tel:${tracking.volunteerPhone}`}
                  className="inline-flex items-center px-3 py-2 rounded-lg bg-green-500/20 hover:bg-green-500/30 border border-green-500/40 text-green-200 text-sm"
                >
                  Call Driver: {tracking.volunteerPhone}
                </a>
              ) : (
                <p className="text-white/60 text-sm">Driver phone not shared yet.</p>
              )}
              <div className="rounded-2xl overflow-hidden border border-white/10">
                <VolunteersMap
                  patient={[tracking.userLocation.lat, tracking.userLocation.lng]}
                  volunteer={volunteerPosition}
                  volunteerKey={`user-track-${activeSOS._id}`}
                  hospitals={[]}
                />
              </div>
            </div>
          ) : (
            <p className="text-white/60 text-sm">Volunteer has not shared live location yet.</p>
          )}
        </div>
      </div>
    </div>
  )
}
