'use client'

import { useEffect, useState } from 'react'
import { useAuth } from '@/hooks/useAuth'
import { VolunteersMap } from '@/components/emergency/VolunteersMap'

export default function AdminDashboard() {
  const { user, logout } = useAuth()
  const [activeSOS, setActiveSOS] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let mounted = true
    const token = typeof window !== 'undefined' ? localStorage.getItem('rapidaid_token') : null
    const load = async () => {
      try {
        const res = await fetch('/api/sos?status=open&limit=1', {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        })
        const data = await res.json()
        if (!res.ok) throw new Error(data?.error?.message || 'Failed to load active SOS')
        if (!mounted) return
        setActiveSOS((data.items || [])[0] || null)
      } catch (e) {
        if (!mounted) return
        setError(e instanceof Error ? e.message : 'Failed to load active SOS')
      }
    }
    load()
    const i = setInterval(load, 5000)
    return () => {
      mounted = false
      clearInterval(i)
    }
  }, [])

  return (
    <div className="min-h-screen bg-black text-white">
      <div className="max-w-4xl mx-auto p-6">
        <div className="flex items-center justify-between gap-4 mb-8">
          <div>
            <h1 className="text-3xl font-bold">Admin Dashboard</h1>
            <p className="text-white/60 mt-1">Role-gated landing page for Admin accounts.</p>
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
          <h2 className="text-xl font-semibold mb-2">Live User Location (Admin)</h2>
          {!activeSOS ? (
            <p className="text-white/60 text-sm">No open SOS currently.</p>
          ) : (
            <div className="space-y-3">
              <p className="text-white/70 text-sm">
                SOS status: <span className="text-white">{activeSOS.status}</span>
              </p>
              <div className="rounded-2xl overflow-hidden border border-white/10">
                <VolunteersMap
                  patient={[activeSOS.lat, activeSOS.lng]}
                  volunteer={[activeSOS.lat + 0.001, activeSOS.lng + 0.001]}
                  volunteerKey={`admin-sos-${activeSOS._id}`}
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

