'use client'

import { useEffect, useRef, useState } from 'react'
import dynamic from 'next/dynamic'
import { importLibrary, setOptions } from '@googlemaps/js-api-loader'

const LiveIncidentMapFallback = dynamic(
  () => import('./live-incident-map').then((module) => module.LiveIncidentMap),
  {
    ssr: false,
    loading: () => (
      <div className="h-[26rem] w-full bg-black flex items-center justify-center text-center px-4">
        <p className="text-white/70 text-sm">Loading backup map...</p>
      </div>
    ),
  },
)

function isFiniteCoordinate(value) {
  return typeof value === 'number' && Number.isFinite(value)
}

function buildLatLng(lat, lng) {
  return { lat, lng }
}

function haversineKm(aLat, aLng, bLat, bLng) {
  const toRad = (value) => (value * Math.PI) / 180
  const earthRadiusKm = 6371
  const dLat = toRad(bLat - aLat)
  const dLng = toRad(bLng - aLng)
  const lat1 = toRad(aLat)
  const lat2 = toRad(bLat)
  const sinLat = Math.sin(dLat / 2)
  const sinLng = Math.sin(dLng / 2)
  const a = sinLat * sinLat + Math.cos(lat1) * Math.cos(lat2) * sinLng * sinLng
  return earthRadiusKm * (2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)))
}

export function VolunteersMap({
  patient,
  volunteer = null,
  volunteerKey,
  hospitals,
  onRouteUpdate,
  onHospitalsUpdate,
  routeDestination = null,
  patientLabel = 'User / Patient',
  volunteerLabel = 'Volunteer / Driver',
  highlightHospitalPlaceId = null,
}) {
  const mapRef = useRef(null)
  const mapInstanceRef = useRef(null)
  const markersRef = useRef([])
  const directionsRendererRef = useRef(null)
  const lastRouteRequestRef = useRef({
    requestedAt: 0,
    origin: null,
    destination: null,
    summary: null,
  })
  const onRouteUpdateRef = useRef(onRouteUpdate)
  const onHospitalsUpdateRef = useRef(onHospitalsUpdate)
  const mapReadyRef = useRef(false)
  const [useFallbackMap, setUseFallbackMap] = useState(false)
  const [mapError, setMapError] = useState('')
  const activeRouteDestination =
    Array.isArray(routeDestination) &&
    isFiniteCoordinate(routeDestination[0]) &&
    isFiniteCoordinate(routeDestination[1])
      ? routeDestination
      : patient

  useEffect(() => {
    onRouteUpdateRef.current = onRouteUpdate
  }, [onRouteUpdate])

  useEffect(() => {
    onHospitalsUpdateRef.current = onHospitalsUpdate
  }, [onHospitalsUpdate])

  useEffect(() => {
    if (!mapError) return
    setUseFallbackMap(true)
    onRouteUpdateRef.current?.(null)
  }, [mapError])

  useEffect(() => {
    const googleMapsEnabled = process.env.NEXT_PUBLIC_ENABLE_GOOGLE_MAPS === 'true'
    const key = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY?.trim()
    if (!mapRef.current) return
    if (!googleMapsEnabled || !key) {
      setUseFallbackMap(true)
      onRouteUpdateRef.current?.(null)
      setMapError(
        !googleMapsEnabled
          ? 'Google Maps disabled. Using backup map.'
          : 'Missing Google Maps API key. Using backup map.',
      )
      return
    }

    let cancelled = false
    const previousAuthFailure = window.gm_authFailure
    window.gm_authFailure = () => {
      if (cancelled) return
      setUseFallbackMap(true)
      onRouteUpdateRef.current?.(null)
      setMapError('Google Maps authentication failed. Using backup map.')
    }

    ;(async () => {
      try {
        setOptions({ apiKey: key, version: 'weekly' })
        await importLibrary('maps')
        await importLibrary('marker')
        await importLibrary('routes').catch(() => null)
        await importLibrary('places').catch(() => null)

        if (cancelled || !mapRef.current) return
        const center = buildLatLng(patient[0], patient[1])

        if (!mapInstanceRef.current) {
          mapInstanceRef.current = new google.maps.Map(mapRef.current, {
            center,
            zoom: 14,
            mapTypeControl: false,
            streetViewControl: false,
            fullscreenControl: false,
            gestureHandling: 'greedy',
            clickableIcons: false,
          })
        } else {
          mapInstanceRef.current.setCenter(center)
        }

        mapReadyRef.current = true
        setUseFallbackMap(false)
        setMapError('')
      } catch (e) {
        if (cancelled) return
        setUseFallbackMap(true)
        onRouteUpdateRef.current?.(null)
        const message = e instanceof Error ? e.message : 'Unable to load Google Maps.'
        setMapError(`${message} Using backup map.`)
      }
    })()

    return () => {
      cancelled = true
      window.gm_authFailure = previousAuthFailure
    }
  }, [patient[0], patient[1]])

  useEffect(() => {
    if (useFallbackMap) return
    const map = mapInstanceRef.current
    if (!map || !window.google?.maps?.places || !mapReadyRef.current) return
    if (!isFiniteCoordinate(patient[0]) || !isFiniteCoordinate(patient[1])) return

    const service = new google.maps.places.PlacesService(map)
    service.nearbySearch(
      {
        location: buildLatLng(patient[0], patient[1]),
        radius: 5000,
        type: 'hospital',
      },
      (results, status) => {
        const placesStatus = google.maps.places.PlacesServiceStatus
        if (status !== placesStatus.OK && status !== placesStatus.ZERO_RESULTS) {
          return
        }

        const normalized = (results || [])
          .filter((place) => place.place_id && place.name && place.geometry?.location)
          .map((place) => {
            const lat = place.geometry.location.lat()
            const lng = place.geometry.location.lng()
            return {
              placeId: place.place_id,
              name: place.name,
              vicinity: place.vicinity,
              lat,
              lng,
              distanceKm: haversineKm(patient[0], patient[1], lat, lng),
            }
          })
          .filter((place) => place.distanceKm <= 5)
          .sort((a, b) => a.distanceKm - b.distanceKm)
          .slice(0, 5)

        onHospitalsUpdateRef.current?.(normalized)
      },
    )
  }, [patient[0], patient[1]])

  useEffect(() => {
    if (useFallbackMap) return
    const map = mapInstanceRef.current
    if (!map || !window.google || !mapReadyRef.current) return
    if (
      !isFiniteCoordinate(patient[0]) ||
      !isFiniteCoordinate(patient[1]) ||
      (volunteer !== null &&
        (!isFiniteCoordinate(volunteer[0]) || !isFiniteCoordinate(volunteer[1])))
    ) {
      setMapError('Unable to render map because one or more coordinates are invalid.')
      setUseFallbackMap(true)
      onRouteUpdateRef.current?.(null)
      return
    }

    setMapError('')

    markersRef.current.forEach((m) => m.setMap(null))
    markersRef.current = []

    const patientMarker = new google.maps.Marker({
      map,
      position: buildLatLng(patient[0], patient[1]),
      title: patientLabel,
      icon: {
        path: google.maps.SymbolPath.CIRCLE,
        scale: 9,
        fillColor: '#ef4444',
        fillOpacity: 1,
        strokeColor: '#fff',
        strokeWeight: 2,
      },
    })
    const volunteerMarker =
      volunteer !== null
        ? new google.maps.Marker({
            map,
            position: buildLatLng(volunteer[0], volunteer[1]),
            title: volunteerLabel,
            icon: {
              path: google.maps.SymbolPath.CIRCLE,
              scale: 9,
              fillColor: '#22c55e',
              fillOpacity: 1,
              strokeColor: '#fff',
              strokeWeight: 2,
            },
          })
        : null

    const hospitalMarkers = (hospitals || []).slice(0, 5).map((h) => {
      const isHighlighted = highlightHospitalPlaceId && highlightHospitalPlaceId === h.placeId
      return new google.maps.Marker({
          map,
          position: buildLatLng(h.lat, h.lng),
          title: h.name,
          icon: {
            path: google.maps.SymbolPath.BACKWARD_CLOSED_ARROW,
            scale: isHighlighted ? 6 : 5,
            fillColor: isHighlighted ? '#38bdf8' : '#3b82f6',
            fillOpacity: 1,
            strokeColor: '#fff',
            strokeWeight: 1.5,
          },
      })
    })

    markersRef.current = [patientMarker, ...(volunteerMarker ? [volunteerMarker] : []), ...hospitalMarkers]

    const bounds = new google.maps.LatLngBounds()
    bounds.extend(buildLatLng(patient[0], patient[1]))
    if (volunteer !== null) {
      bounds.extend(buildLatLng(volunteer[0], volunteer[1]))
    }
    if (
      activeRouteDestination &&
      (activeRouteDestination[0] !== patient[0] || activeRouteDestination[1] !== patient[1])
    ) {
      bounds.extend(buildLatLng(activeRouteDestination[0], activeRouteDestination[1]))
    }
    ;(hospitals || []).slice(0, 5).forEach((h) => bounds.extend(buildLatLng(h.lat, h.lng)))

    const directionsService =
      typeof google.maps.DirectionsService === 'function' ? new google.maps.DirectionsService() : null
    const directionsRenderer =
      typeof google.maps.DirectionsRenderer === 'function'
        ? directionsRendererRef.current ||
          new google.maps.DirectionsRenderer({
            suppressMarkers: true,
            preserveViewport: false,
            polylineOptions: {
              strokeColor: '#ef4444',
              strokeOpacity: 0.9,
              strokeWeight: 5,
            },
          })
        : null

    if (directionsRenderer) {
      directionsRendererRef.current = directionsRenderer
      directionsRenderer.setMap(map)
    }

    if (!directionsService || !directionsRenderer || volunteer === null) {
      if (directionsRendererRef.current) {
        directionsRendererRef.current.setMap(null)
        directionsRendererRef.current = null
      }
      lastRouteRequestRef.current = {
        requestedAt: 0,
        origin: null,
        destination: null,
        summary: null,
      }
      map.fitBounds(bounds, 60)
      onRouteUpdateRef.current?.(null)
      return
    }

    const now = Date.now()
    const lastRequest = lastRouteRequestRef.current
    const movedOriginMeters = lastRequest.origin
      ? haversineKm(lastRequest.origin.lat, lastRequest.origin.lng, volunteer[0], volunteer[1]) * 1000
      : Number.POSITIVE_INFINITY
    const movedDestinationMeters = lastRequest.destination
      ? haversineKm(
          lastRequest.destination.lat,
          lastRequest.destination.lng,
          activeRouteDestination[0],
          activeRouteDestination[1],
        ) * 1000
      : Number.POSITIVE_INFINITY
    const shouldRecompute =
      now - lastRequest.requestedAt >= 10000 ||
      movedOriginMeters > 100 ||
      movedDestinationMeters > 100 ||
      !lastRequest.summary

    if (!shouldRecompute && lastRequest.summary) {
      map.fitBounds(bounds, 60)
      onRouteUpdateRef.current?.(lastRequest.summary)
      return
    }

    directionsService.route(
      {
        origin: buildLatLng(volunteer[0], volunteer[1]),
        destination: buildLatLng(activeRouteDestination[0], activeRouteDestination[1]),
        travelMode: google.maps.TravelMode.DRIVING,
        provideRouteAlternatives: false,
      },
      (result, status) => {
        if (status === 'OK' && result?.routes?.[0]?.legs?.[0]) {
          directionsRenderer.setDirections(result)
          const leg = result.routes[0].legs[0]
          const distanceKm =
            typeof leg.distance?.value === 'number' ? leg.distance.value / 1000 : null
          const durationMinutes =
            typeof leg.duration?.value === 'number' ? Math.max(1, Math.ceil(leg.duration.value / 60)) : null
          const summary =
            distanceKm && durationMinutes
              ? {
                  distanceKm,
                  etaMinutes: durationMinutes,
                  mode: 'route',
                }
              : null

          lastRouteRequestRef.current = {
            requestedAt: Date.now(),
            origin: { lat: volunteer[0], lng: volunteer[1] },
            destination: { lat: activeRouteDestination[0], lng: activeRouteDestination[1] },
            summary,
          }
          onRouteUpdateRef.current?.(summary)
          return
        }

        directionsRenderer.setMap(null)
        directionsRendererRef.current = null
        lastRouteRequestRef.current = {
          requestedAt: Date.now(),
          origin: { lat: volunteer[0], lng: volunteer[1] },
          destination: { lat: activeRouteDestination[0], lng: activeRouteDestination[1] },
          summary: null,
        }
        map.fitBounds(bounds, 60)
        onRouteUpdateRef.current?.(null)
      },
    )
  }, [
    patient[0],
    patient[1],
    volunteer?.[0],
    volunteer?.[1],
    volunteerKey,
    hospitals,
    volunteer,
    activeRouteDestination?.[0],
    activeRouteDestination?.[1],
    patientLabel,
    volunteerLabel,
    highlightHospitalPlaceId,
  ])

  useEffect(() => {
    return () => {
      markersRef.current.forEach((marker) => marker.setMap(null))
      markersRef.current = []
      if (directionsRendererRef.current) {
        directionsRendererRef.current.setMap(null)
      }
    }
  }, [])

  if (useFallbackMap) {
    return (
      <div className="relative h-[26rem] w-full bg-black">
        <LiveIncidentMapFallback
          patient={[patient[0], patient[1]]}
          volunteer={volunteer ? [volunteer[0], volunteer[1]] : null}
          volunteerKey={volunteerKey}
          hospitals={hospitals}
        />
        <div className="pointer-events-none absolute left-3 top-3 rounded-md border border-white/20 bg-black/65 px-2 py-1">
          <p className="text-[10px] text-white/75">Backup map active</p>
        </div>
      </div>
    )
  }

  return <div ref={mapRef} className="h-[26rem] w-full bg-black" />
}
