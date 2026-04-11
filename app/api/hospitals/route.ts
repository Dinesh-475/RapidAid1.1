import { NextRequest, NextResponse } from 'next/server'

type NominatimResult = {
  place_id?: number | string
  lat?: string
  lon?: string
  display_name?: string
  name?: string
  type?: string
  class?: string
  address?: Record<string, string>
  extratags?: Record<string, string>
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
  address?: string
  phone?: string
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
  const distance =
    sinLat * sinLat + Math.cos(lat1) * Math.cos(lat2) * sinLng * sinLng

  return earthRadiusKm * (2 * Math.atan2(Math.sqrt(distance), Math.sqrt(1 - distance)))
}

function formatAddress(address: Record<string, string> | undefined) {
  if (!address) return undefined
  const parts = [
    address.house_number,
    address.road,
    address.suburb,
    address.city || address.town || address.village,
    address.state,
  ].filter(Boolean)
  return parts.length > 0 ? parts.join(', ') : undefined
}

function normalizeName(value: string | undefined) {
  const trimmed = String(value || '').trim()
  if (!trimmed) return 'Hospital'
  const [firstPart] = trimmed.split(',')
  return firstPart.trim() || 'Hospital'
}

function pickPhone(tags: Record<string, string> | undefined) {
  if (!tags) return undefined
  const rawPhone =
    tags.phone ||
    tags['contact:phone'] ||
    tags['phone:mobile'] ||
    tags.mobile

  const trimmed = String(rawPhone || '').trim()
  return trimmed || undefined
}

function buildSearchBounds(lat: number, lng: number, radiusMeters: number) {
  const latDelta = radiusMeters / 111_320
  const lngDelta = radiusMeters / (111_320 * Math.max(Math.cos((lat * Math.PI) / 180), 0.2))

  return {
    minLat: lat - latDelta,
    maxLat: lat + latDelta,
    minLng: lng - lngDelta,
    maxLng: lng + lngDelta,
  }
}

function normalizeNominatimHospitals(
  results: NominatimResult[],
  lat: number,
  lng: number,
  safeRadius: number,
) {
  const dedupe = new Set<string>()
  const hospitals: NormalizedHospital[] = []

  for (const result of results) {
    const hLat = Number(result.lat)
    const hLng = Number(result.lon)
    if (!Number.isFinite(hLat) || !Number.isFinite(hLng)) continue

    const distanceKm = haversineKm(lat, lng, hLat, hLng)
    if (distanceKm > safeRadius / 1000) continue

    const name = normalizeName(result.name || result.display_name)
    const key = `${name.toLowerCase()}::${hLat.toFixed(6)}::${hLng.toFixed(6)}`
    if (dedupe.has(key)) continue
    dedupe.add(key)

    hospitals.push({
      placeId: `nominatim-${String(result.place_id || key)}`,
      name,
      vicinity: formatAddress(result.address) || result.display_name,
      address: formatAddress(result.address) || result.display_name,
      phone: pickPhone(result.extratags),
      lat: hLat,
      lng: hLng,
      distanceKm: Number(distanceKm.toFixed(2)),
    })
  }

  return hospitals.sort((a, b) => a.distanceKm - b.distanceKm)
}

function formatOsmVicinity(tags: Record<string, string> | undefined) {
  if (!tags) return undefined
  const parts = [
    tags['addr:housenumber'],
    tags['addr:street'],
    tags['addr:suburb'],
    tags['addr:city'],
    tags['addr:state'],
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

    const tags = element.tags || {}
    const name = tags.name?.trim() || 'Hospital'
    const key = `${name.toLowerCase()}::${rawLat.toFixed(6)}::${rawLng.toFixed(6)}`
    if (dedupe.has(key)) continue
    dedupe.add(key)

    const distanceKm = haversineKm(lat, lng, rawLat, rawLng)
    if (distanceKm > safeRadius / 1000) continue

    hospitals.push({
      placeId: `osm-${element.type}-${element.id}`,
      name,
      vicinity: formatOsmVicinity(tags),
      address: formatOsmVicinity(tags),
      phone: pickPhone(tags),
      lat: rawLat,
      lng: rawLng,
      distanceKm: Number(distanceKm.toFixed(2)),
    })
  }

  return hospitals.sort((a, b) => a.distanceKm - b.distanceKm)
}

async function fetchFromNominatim(lat: number, lng: number, safeRadius: number) {
  const bounds = buildSearchBounds(lat, lng, safeRadius)
  const url = new URL('https://nominatim.openstreetmap.org/search')
  url.searchParams.set('q', 'hospital')
  url.searchParams.set('format', 'jsonv2')
  url.searchParams.set('limit', String(MAX_RESULTS))
  url.searchParams.set('bounded', '1')
  url.searchParams.set('addressdetails', '1')
  url.searchParams.set('extratags', '1')
  url.searchParams.set(
    'viewbox',
    `${bounds.minLng},${bounds.maxLat},${bounds.maxLng},${bounds.minLat}`,
  )

  const res = await fetch(url.toString(), {
    method: 'GET',
    headers: {
      Accept: 'application/json',
      'User-Agent': 'RapidAid/1.0 (hospital lookup)',
      'Accept-Language': 'en',
    },
  })

  if (!res.ok) {
    throw new Error(`Nominatim returned ${res.status}`)
  }

  const payload = (await res.json()) as NominatimResult[]
  return normalizeNominatimHospitals(Array.isArray(payload) ? payload : [], lat, lng, safeRadius)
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
        headers: {
          'Content-Type': 'text/plain;charset=UTF-8',
          'User-Agent': 'RapidAid/1.0 (hospital lookup fallback)',
        },
        body: query,
      })

      if (!res.ok) {
        throw new Error(`OSM server returned ${res.status}`)
      }

      const payload = (await res.json()) as { elements?: OverpassElement[] }
      return normalizeOverpassHospitals(Array.isArray(payload?.elements) ? payload.elements : [], lat, lng, safeRadius)
    } catch (error) {
      lastError = error instanceof Error ? error.message : 'Unknown OSM error'
    }
  }

  throw new Error(lastError || 'Unable to fetch nearby hospitals from OSM.')
}

// ✅ PHASE 1 – BUGS FIXED + GOOGLE REMOVED + FREE LEAFLET ADDED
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

  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) {
    return error(400, 'BAD_REQUEST', 'Latitude/longitude out of range.')
  }

  const safeRadius = Math.max(250, Math.min(radius || 5000, 10000))

  try {
    const nominatimHospitals = await fetchFromNominatim(lat, lng, safeRadius)
    if (nominatimHospitals.length > 0) {
      return NextResponse.json({
        hospitals: nominatimHospitals.slice(0, MAX_RESULTS),
        source: 'nominatim',
      })
    }

    const overpassHospitals = await fetchFromOverpass(lat, lng, safeRadius)
    return NextResponse.json({
      hospitals: overpassHospitals.slice(0, MAX_RESULTS),
      source: 'overpass',
    })
  } catch (nominatimError) {
    try {
      const overpassHospitals = await fetchFromOverpass(lat, lng, safeRadius)
      return NextResponse.json({
        hospitals: overpassHospitals.slice(0, MAX_RESULTS),
        source: 'overpass',
        warning:
          nominatimError instanceof Error
            ? `Nominatim lookup failed: ${nominatimError.message}. Using Overpass fallback.`
            : 'Nominatim lookup failed. Using Overpass fallback.',
      })
    } catch (overpassError) {
      const message =
        overpassError instanceof Error
          ? overpassError.message
          : nominatimError instanceof Error
            ? nominatimError.message
            : 'Unknown hospital lookup error'
      return error(502, 'HOSPITAL_LOOKUP_FAILED', message)
    }
  }
}
