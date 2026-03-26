'use client'

import { useEffect, useState } from 'react'
import { MapContainer, TileLayer, useMap } from 'react-leaflet'
import 'leaflet/dist/leaflet.css'
import { motion } from 'framer-motion'
import type { LatLngExpression } from 'leaflet'

export function LiveIncidentMap({
  patient,
  volunteer,
  volunteerKey,
}: {
  patient: LatLngExpression
  volunteer: LatLngExpression
  volunteerKey: string
}) {
  return (
    <MapContainer
      center={patient}
      zoom={13}
      scrollWheelZoom={false}
      style={{ height: '26rem', width: '100%' }}
    >
      <TileLayer
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        attribution="&copy; OpenStreetMap contributors"
      />

      <MapOverlayPin variant="patient" latLng={patient} label="Patient" pinColor="red" />
      <MapOverlayPin
        key={volunteerKey}
        variant="volunteer"
        latLng={volunteer}
        label="Volunteer"
        pinColor="brighter"
      />

      {/* Soft red ops glow */}
      <motion.div aria-hidden className="absolute inset-0 pointer-events-none">
        <div className="absolute left-1/2 top-1/2 w-[120%] h-[120%] -translate-x-1/2 -translate-y-1/2 border border-red-primary/15 rounded-full" />
      </motion.div>
    </MapContainer>
  )
}

function MapOverlayPin({
  latLng,
  label,
  pinColor,
  variant,
}: {
  latLng: LatLngExpression
  label: string
  pinColor: 'red' | 'brighter'
  variant: 'patient' | 'volunteer'
}) {
  const map = useMap()
  const [point, setPoint] = useState({ x: 0, y: 0 })

  useEffect(() => {
    const update = () => {
      const p = map.latLngToContainerPoint(latLng)
      setPoint({ x: p.x, y: p.y })
    }

    update()
    map.on('move', update)
    map.on('zoomend', update)
    return () => {
      map.off('move', update)
      map.off('zoomend', update)
    }
  }, [latLng, map])

  const isVolunteer = variant === 'volunteer'
  const pinBg = pinColor === 'brighter' ? 'rgba(255,90,90,0.25)' : 'rgba(255,45,45,0.25)'
  const pinBorder = pinColor === 'brighter' ? 'rgba(255,90,90,0.9)' : 'rgba(255,45,45,0.9)'

  return (
    <motion.div
      initial={{ scale: 0.75, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ type: 'spring', stiffness: 300, damping: 20 }}
      style={{
        position: 'absolute',
        left: point.x,
        top: point.y,
        transform: 'translate(-50%,-100%)',
        zIndex: 500,
      }}
      aria-label={label}
    >
      <div className="relative">
        {isVolunteer ? (
          <motion.div
            aria-hidden
            className="absolute inset-0 rounded-full"
            initial={{ opacity: 0.75, scale: 0.95 }}
            animate={{ opacity: [0.8, 0, 0.8], scale: [0.95, 1.35, 0.95] }}
            transition={{ repeat: Infinity, duration: 1.4, ease: 'easeOut' }}
            style={{
              border: `2px solid ${pinBorder}`,
            }}
          />
        ) : null}
        <div
          className="w-5 h-5 rounded-full"
          style={{
            background: pinBg,
            border: `2px solid ${pinBorder}`,
            boxShadow: '0 0 24px rgba(255,45,45,0.45)',
          }}
        />
        <div className="absolute left-1/2 -top-9 -translate-x-1/2 whitespace-nowrap">
          <div className="px-2 py-1 rounded-lg border border-[rgba(255,255,255,0.07)] bg-black/70">
            <p className="font-dm-sans text-[10px] text-white/70">{label}</p>
          </div>
        </div>
      </div>
    </motion.div>
  )
}

