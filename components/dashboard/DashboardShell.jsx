'use client'

import Link from 'next/link'
import { LogOut, ShieldCheck, Siren } from 'lucide-react'

export default function DashboardShell({
  eyebrow = 'RapidAid Control',
  title,
  description,
  user,
  logout,
  profileActions = null,
  children,
}) {
  return (
    <div className="ra-dashboard-page">
      <div className="ra-dashboard-shell">
        <div className="ra-topbar">
          <Link href="/" className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-white/15 bg-white/10 shadow-[0_0_40px_rgba(255,72,72,0.15)]">
              <Siren className="h-5 w-5 text-red-300" />
            </div>
            <div>
              <p className="font-syne text-xl uppercase tracking-[0.28em] text-white">RapidAid</p>
              <p className="font-dm-sans text-xs uppercase tracking-[0.24em] text-white/45">Live emergency operations</p>
            </div>
          </Link>

          <button type="button" onClick={() => logout()} className="ra-button ra-button-danger">
            <LogOut className="h-4 w-4" />
            Logout
          </button>
        </div>

        <div className="ra-hero-panel">
          <div className="ra-panel ra-hero-copy">
            <p className="ra-eyebrow">{eyebrow}</p>
            <h1 className="ra-title">{title}</h1>
            <p className="ra-description">{description}</p>
          </div>

          <div className="ra-panel ra-profile-card">
            <div className="ra-badge">
              <ShieldCheck className="h-3.5 w-3.5" />
              Verified session
            </div>

            <div>
              <p className="text-sm text-white/55">Signed in as</p>
              <p className="mt-2 text-xl font-semibold text-white">{user?.name || 'Unknown user'}</p>
              <p className="mt-1 text-sm text-white/60">{user?.email || 'No email available'}</p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="ra-badge">{String(user?.role || 'guest')}</span>
            </div>

            {profileActions ? <div className="flex flex-wrap gap-2">{profileActions}</div> : null}
          </div>
        </div>

        {children}
      </div>
    </div>
  )
}
