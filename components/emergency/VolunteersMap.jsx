'use client'

import { useEffect, useRef, useState } from 'react'
import { importLibrary, setOptions } from '@googlemaps/js-api-loader'

export function VolunteersMap({ patient, volunteer, volunteerKey, hospitals }) {
  const mapRef = useRef(null)
  const mapInstanceRef = useRef(null)
  const markersRef = useRef([])
  const mapReadyRef = useRef(false)
  const [mapError, setMapError] = useState('')

  useEffect(() => {
    const key = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY
    if (!mapRef.current) return
    if (!key) {
      setMapError('Missing Google Maps API key.')
      return
    }

    let cancelled = false

    ;(async () => {
      try {
        setOptions({ apiKey: key, version: 'weekly' })
        await importLibrary('maps')
        await importLibrary('marker')

        if (cancelled || !mapRef.current) return
        const center = { lat: patient[0], lng: patient[1] }

        if (!mapInstanceRef.current) {
          mapInstanceRef.current = new google.maps.Map(mapRef.current, {
            center,
            zoom: 14,
            mapTypeControl: false,
            streetViewControl: false,
            fullscreenControl: false,
            gestureHandling: 'greedy',
          })
        } else {
          mapInstanceRef.current.setCenter(center)
        }

        mapReadyRef.current = true
        setMapError('')
      } catch (e) {
        if (cancelled) return
        setMapError(e instanceof Error ? e.message : 'Unable to load Google Maps.')
      }
    })()

    return () => {
      cancelled = true
    }
  }, [patient[0], patient[1]])

  useEffect(() => {
    const map = mapInstanceRef.current
    if (!map || !window.google || !mapReadyRef.current) return

    markersRef.current.forEach((m) => m.setMap(null))
    markersRef.current = []

    const patientMarker = new google.maps.Marker({
      map,
      position: { lat: patient[0], lng: patient[1] },
      title: 'User',
      icon: {
        path: google.maps.SymbolPath.CIRCLE,
        scale: 9,
        fillColor: '#ef4444',
        fillOpacity: 1,
        strokeColor: '#fff',
        strokeWeight: 2,
      },
    })
    const volunteerMarker = new google.maps.Marker({
      map,
      position: { lat: volunteer[0], lng: volunteer[1] },
      title: 'Volunteer / Driver',
      icon: {
        path: google.maps.SymbolPath.CIRCLE,
        scale: 9,
        fillColor: '#22c55e',
        fillOpacity: 1,
        strokeColor: '#fff',
        strokeWeight: 2,
      },
    })

    const hospitalMarkers = (hospitals || []).slice(0, 5).map(
      (h) =>
        new google.maps.Marker({
          map,
          position: { lat: h.lat, lng: h.lng },
          title: h.name,
          icon: {
            path: google.maps.SymbolPath.BACKWARD_CLOSED_ARROW,
            scale: 5,
            fillColor: '#3b82f6',
            fillOpacity: 1,
            strokeColor: '#fff',
            strokeWeight: 1.5,
          },
        }),
    )

    markersRef.current = [patientMarker, volunteerMarker, ...hospitalMarkers]

    const bounds = new google.maps.LatLngBounds()
    bounds.extend({ lat: patient[0], lng: patient[1] })
    bounds.extend({ lat: volunteer[0], lng: volunteer[1] })
    ;(hospitals || []).slice(0, 5).forEach((h) => bounds.extend({ lat: h.lat, lng: h.lng }))
    map.fitBounds(bounds, 60)
  }, [patient[0], patient[1], volunteer[0], volunteer[1], volunteerKey, hospitals])

  if (mapError) {
    return (
      <div className="h-[26rem] w-full bg-black flex items-center justify-center text-center px-4">
        <p className="text-red-300 text-sm">{mapError}</p>
      </div>
    )
  }

  return <div ref={mapRef} className="h-[26rem] w-full bg-black" />
}

