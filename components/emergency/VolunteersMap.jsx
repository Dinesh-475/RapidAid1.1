'use client'

import dynamic from 'next/dynamic'

// ✅ PHASE 1 – BUGS FIXED + GOOGLE REMOVED + FREE LEAFLET ADDED
const LiveIncidentMap = dynamic(
  () => import('./live-incident-map').then((module) => module.LiveIncidentMap),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[26rem] w-full items-center justify-center bg-black px-4 text-center">
        <p className="text-sm text-white/70">Loading live OpenStreetMap view...</p>
      </div>
    ),
  },
)

export function VolunteersMap(props) {
  return <LiveIncidentMap {...props} />
}
