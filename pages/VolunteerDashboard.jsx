'use client'

import { useAuth } from '@/hooks/useAuth'

export default function VolunteerDashboard() {
  const { user, logout } = useAuth()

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
      </div>
    </div>
  )
}

