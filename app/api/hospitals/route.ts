import { NextRequest, NextResponse } from 'next/server'

type GooglePlaceResult = {
  place_id: string
  name: string
  vicinity?: string
  geometry?: {
    location?: { lat: number; lng: number }
  }
}

type OverpassElement = {
  type: 'node' | 'way' | 'relation'
  id: number
  lat?: number
  lon?: number
  center?: {
    lat: number
    lon: number
  }
  tags?: Record<string, string>
}

type NormalizedHospital = {
  distanceKm: number
  placeId: string
  name: string
  vicinity?: string
  lat: number
  lng: number
}
const MAX_RESULTS = 30

function error(status: number, code: string, message: string) {
  return NextResponse.json({ error: { code, message } }, { status })
}

function haversineKm(aLat: number, aLng: number, bLat: number, bLng: number) {
  const toRad = (value: number) => (value * Math.PI) / 180
  const earthRadiusKm = 6371
  const dLat = toRad(bLat - aLat)
  const dLng = toRad(bLng - aLng)
  const lat1 = toRad(aLat)
  const lat2 = toRad(bLat)
  const sinLat = Math.sin(dLat / 2)
  const sinLng = Math.sin(dLng / 2)
  const a =
    sinLat * sinLat +
    Math.cos(lat1) * Math.cos(lat2) * sinLng * sinLng

  return earthRadiusKm * (2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)))
}

function normalizeGoogleHospitals(
  results: GooglePlaceResult[],
  lat: number,
  lng: number,
  safeRadius: number,
) {
  return results
    .filter((r) => r.place_id && r.name && r.geometry?.location)
    .map((r) => ({
      distanceKm: haversineKm(lat, lng, r.geometry!.location!.lat, r.geometry!.location!.lng),
      placeId: r.place_id,
      name: r.name,
      vicinity: r.vicinity,
      lat: r.geometry!.location!.lat,
      lng: r.geometry!.location!.lng,
    }))
    .filter((hospital) => hospital.distanceKm <= safeRadius / 1000)
    .sort((a, b) => a.distanceKm - b.distanceKm)
}

function formatOsmVicinity(tags: Record<string, string> | undefined) {
  if (!tags) return undefined
  const parts = [
    tags['addr:housenumber'],
    tags['addr:street'],
    tags['addr:suburb'],
    tags['addr:city'],
  ].filter(Boolean)
  return parts.length ? parts.join(', ') : undefined
}

function normalizeOverpassHospitals(
  elements: OverpassElement[],
  lat: number,
  lng: number,
  safeRadius: number,
) {
  const dedupe = new Set<string>()
  const hospitals: NormalizedHospital[] = []

  for (const element of elements) {
    const rawLat = typeof element.lat === 'number' ? element.lat : element.center?.lat
    const rawLng = typeof element.lon === 'number' ? element.lon : element.center?.lon
    if (typeof rawLat !== 'number' || typeof rawLng !== 'number') continue

    const hLat = rawLat
    const hLng = rawLng

    const tags = element.tags || {}
    const name = tags.name?.trim() || 'Hospital'
    const placeId = `osm-${element.type}-${element.id}`
    const key = `${name.toLowerCase()}::${hLat.toFixed(6)}::${hLng.toFixed(6)}`
    if (dedupe.has(key)) continue
    dedupe.add(key)

    const distanceKm = haversineKm(lat, lng, hLat, hLng)
    if (distanceKm > safeRadius / 1000) continue

    hospitals.push({
      placeId,
      name,
      vicinity: formatOsmVicinity(tags),
      lat: hLat,
      lng: hLng,
      distanceKm,
    })
  }

  return hospitals.sort((a, b) => a.distanceKm - b.distanceKm)
}

async function fetchFromOverpass(lat: number, lng: number, safeRadius: number) {
  const query =
    `[out:json][timeout:15];` +
    `(` +
    `node(around:${safeRadius},${lat},${lng})["amenity"="hospital"];` +
    `way(around:${safeRadius},${lat},${lng})["amenity"="hospital"];` +
    `relation(around:${safeRadius},${lat},${lng})["amenity"="hospital"];` +
    `);` +
    `out center tags;`

  const endpoints = [
    'https://overpass-api.de/api/interpreter',
    'https://overpass.kumi.systems/api/interpreter',
  ]

  let lastError: string | null = null

  for (const endpoint of endpoints) {
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
        body: query,
      })

      if (!res.ok) {
        throw new Error(`OSM server returned ${res.status}`)
      }

      const payload = (await res.json()) as { elements?: OverpassElement[] }
      const elements = Array.isArray(payload?.elements) ? payload.elements : []
      return normalizeOverpassHospitals(elements, lat, lng, safeRadius)
    } catch (e) {
      lastError = e instanceof Error ? e.message : 'Unknown OSM error'
    }
  }

  throw new Error(lastError || 'Unable to fetch nearby hospitals from OSM.')
}

/**
 * GET /api/hospitals?lat=...&lng=...&radius=...
 *
 * Server proxy for Google Places nearbySearch (type=hospital).
 * Keeps the API key off the frontend.
 */
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url)
  const latRaw = searchParams.get('lat')
  const lngRaw = searchParams.get('lng')
  const radiusRaw = searchParams.get('radius')

  const lat = Number(latRaw)
  const lng = Number(lngRaw)
  const radius = radiusRaw ? Number(radiusRaw) : 5000

  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    return error(400, 'BAD_REQUEST', 'Query params `lat` and `lng` are required.')
  }

  // Basic bounding / sanitization to reduce abuse.
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) {
    return error(400, 'BAD_REQUEST', 'Latitude/longitude out of range.')
  }

  const safeRadius = Math.max(1, Math.min(radius || 5000, 5000))
  const apiKey = process.env.GOOGLE_PLACES_API_KEY || process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY

  try {
    if (apiKey) {
      const googleUrl = new URL('https://maps.googleapis.com/maps/api/place/nearbysearch/json')
      googleUrl.searchParams.set('location', `${lat},${lng}`)
      googleUrl.searchParams.set('rankby', 'distance')
      googleUrl.searchParams.set('type', 'hospital')
      googleUrl.searchParams.set('key', apiKey)

      const googleRes = await fetch(googleUrl.toString(), { method: 'GET' })
      const payload = await googleRes.json()
      const status = payload?.status

      if (status === 'OK' || status === 'ZERO_RESULTS') {
        const results = (payload?.results || []) as GooglePlaceResult[]
        const hospitals = normalizeGoogleHospitals(results, lat, lng, safeRadius).slice(0, MAX_RESULTS)
        return NextResponse.json({ hospitals, source: 'google' })
      }

      // If Google is misconfigured (key/billing/referer), automatically fall back to OSM.
      const osmHospitals = (await fetchFromOverpass(lat, lng, safeRadius)).slice(0, MAX_RESULTS)
      return NextResponse.json({
        hospitals: osmHospitals,
        source: 'osm',
        warning: `Google Places error: ${status || 'UNKNOWN'}. Using OSM fallback.`,
      })
    }

    const osmHospitals = (await fetchFromOverpass(lat, lng, safeRadius)).slice(0, MAX_RESULTS)
    return NextResponse.json({ hospitals: osmHospitals, source: 'osm' })
  } catch (e) {
    const message = e instanceof Error ? e.message : 'Unknown error'
    return error(502, 'HOSPITAL_LOOKUP_FAILED', message)
  }
}
