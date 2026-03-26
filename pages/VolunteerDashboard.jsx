'use client'

import { useEffect, useState } from 'react'
import { useAuth } from '@/hooks/useAuth'
import { VolunteersMap } from '@/components/emergency/VolunteersMap'

export default function VolunteerDashboard() {
  const { user, logout } = useAuth()
  const [assignedSOS, setAssignedSOS] = useState(null)
  const [openSOS, setOpenSOS] = useState(null)
  const [error, setError] = useState('')
  const [myLocation, setMyLocation] = useState(null)

  useEffect(() => {
    let mounted = true
    const token = typeof window !== 'undefined' ? localStorage.getItem('rapidaid_token') : null

    const load = async () => {
      try {
        const assignedRes = await fetch('/api/sos?limit=1', {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        })
        const assignedData = await assignedRes.json()
        if (!assignedRes.ok) throw new Error(assignedData?.error?.message || 'Failed to fetch assigned SOS')
        const openRes = await fetch('/api/sos?status=open&limit=1', {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        })
        const openData = await openRes.json()
        if (!openRes.ok) throw new Error(openData?.error?.message || 'Failed to fetch open SOS')
        if (!mounted) return
        setAssignedSOS((assignedData.items || [])[0] || null)
        setOpenSOS((openData.items || [])[0] || null)
      } catch (e) {
        if (!mounted) return
        setError(e instanceof Error ? e.message : 'Failed to fetch assigned SOS')
      }
    }

    load()
    const i = setInterval(load, 5000)
    return () => {
      mounted = false
      clearInterval(i)
    }
  }, [])

  const acceptOpenSOS = async () => {
    if (!openSOS?._id) return
    const token = typeof window !== 'undefined' ? localStorage.getItem('rapidaid_token') : null
    const driverProfileRaw = typeof window !== 'undefined' ? localStorage.getItem('rapidaid_driver_profile') : null
    const driverProfile = driverProfileRaw ? JSON.parse(driverProfileRaw) : {}
    const res = await fetch(`/api/sos/${openSOS._id}/accept`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({
        phone: driverProfile?.phone,
        vehicleType: driverProfile?.vehicleType,
        vehicleNumber: driverProfile?.vehicleNumber,
      }),
    })
    const data = await res.json()
    if (!res.ok) throw new Error(data?.error?.message || 'Failed to accept SOS')
    setAssignedSOS(data.item)
    setOpenSOS(null)
  }

  const updateStage = async (stage) => {
    if (!assignedSOS?._id) return
    const token = typeof window !== 'undefined' ? localStorage.getItem('rapidaid_token') : null
    const res = await fetch(`/api/sos/${assignedSOS._id}/complete`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ stage }),
    })
    const data = await res.json()
    if (!res.ok) throw new Error(data?.error?.message || 'Failed to update SOS status')
    if (stage === 'completed') {
      setAssignedSOS(null)
      return
    }
    setAssignedSOS(data.item)
  }

  useEffect(() => {
    if (!assignedSOS?._id || typeof navigator === 'undefined') return

    const token = typeof window !== 'undefined' ? localStorage.getItem('rapidaid_token') : null
    const postLocation = async (lat, lng) => {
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
        // ignore noisy background errors; UI still shows latest local position
      }
    }

    const watchId = navigator.geolocation.watchPosition(
      (position) => {
        const next = {
          lat: position.coords.latitude,
          lng: position.coords.longitude,
        }
        setMyLocation(next)
        postLocation(next.lat, next.lng)
      },
      () => {
        setError('Unable to read device location. Please allow location access.')
      },
      { enableHighAccuracy: true, maximumAge: 2000, timeout: 10000 },
    )

    return () => navigator.geolocation.clearWatch(watchId)
  }, [assignedSOS?._id])

  return (
    <div className="min-h-screen bg-black text-white">
      <div className="max-w-4xl mx-auto p-6">
        <div className="flex items-center justify-between gap-4 mb-8">
          <div>
            <h1 className="text-3xl font-bold">Volunteer Dashboard</h1>
            <p className="text-white/60 mt-1">Role-gated landing page for Volunteer accounts.</p>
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
          <h2 className="text-xl font-semibold mb-2">Assigned Patient Location</h2>
          {!assignedSOS && openSOS ? (
            <div className="space-y-3">
              <p className="text-white/70 text-sm">New SOS available at {openSOS.lat.toFixed(4)}, {openSOS.lng.toFixed(4)}</p>
              <button
                onClick={() => acceptOpenSOS().catch((e) => setError(e instanceof Error ? e.message : 'Accept failed'))}
                className="px-4 py-2 rounded-lg bg-green-500/20 hover:bg-green-500/30 border border-green-500/40 text-green-200 transition-colors"
              >
                Accept SOS
              </button>
            </div>
          ) : !assignedSOS ? (
            <p className="text-white/60 text-sm">No SOS assigned right now.</p>
          ) : !myLocation ? (
            <p className="text-white/60 text-sm">Waiting for your live location...</p>
          ) : (
            <div className="space-y-3">
              <p className="text-white/70 text-sm">
                Status: <span className="text-white">{assignedSOS.status}</span>
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={() => updateStage('arrived').catch((e) => setError(e instanceof Error ? e.message : 'Update failed'))}
                  className="px-3 py-2 rounded-lg bg-blue-500/20 hover:bg-blue-500/30 border border-blue-500/40 text-blue-200 text-sm"
                >
                  Mark Arrived
                </button>
                <button
                  onClick={() => updateStage('completed').catch((e) => setError(e instanceof Error ? e.message : 'Update failed'))}
                  className="px-3 py-2 rounded-lg bg-green-500/20 hover:bg-green-500/30 border border-green-500/40 text-green-200 text-sm"
                >
                  Mark Completed
                </button>
              </div>
              <div className="rounded-2xl overflow-hidden border border-white/10">
                <VolunteersMap
                  patient={[assignedSOS.lat, assignedSOS.lng]}
                  volunteer={[myLocation.lat, myLocation.lng]}
                  volunteerKey={`volunteer-live-${assignedSOS._id}`}
                  hospitals={[]}
                />
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

