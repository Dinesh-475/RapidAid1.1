import { NextRequest, NextResponse } from 'next/server'

type GooglePlaceResult = {
  place_id: string
  name: string
  vicinity?: string
  geometry?: {
    location?: { lat: number; lng: number }
  }
}

function error(status: number, code: string, message: string) {
  return NextResponse.json({ error: { code, message } }, { status })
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

  const apiKey = process.env.GOOGLE_PLACES_API_KEY
  if (!apiKey) {
    return error(500, 'SERVER_MISCONFIGURED', 'Missing GOOGLE_PLACES_API_KEY.')
  }

  const googleUrl = new URL('https://maps.googleapis.com/maps/api/place/nearbysearch/json')
  googleUrl.searchParams.set('location', `${lat},${lng}`)
  googleUrl.searchParams.set('radius', String(safeRadius))
  googleUrl.searchParams.set('type', 'hospital')
  googleUrl.searchParams.set('key', apiKey)

  try {
    const googleRes = await fetch(googleUrl.toString(), { method: 'GET' })
    const payload = await googleRes.json()

    const status = payload?.status
    if (status !== 'OK' && status !== 'ZERO_RESULTS') {
      return error(502, 'GOOGLE_PLACES_ERROR', `Google Places error: ${status || 'UNKNOWN'}`)
    }

    const results = (payload?.results || []) as GooglePlaceResult[]
    const hospitals = results
      .filter((r) => r.place_id && r.name && r.geometry?.location)
      .map((r) => ({
        placeId: r.place_id,
        name: r.name,
        vicinity: r.vicinity,
        lat: r.geometry!.location!.lat,
        lng: r.geometry!.location!.lng,
      }))

    return NextResponse.json({ hospitals })
  } catch (e) {
    const message = e instanceof Error ? e.message : 'Unknown error'
    return error(502, 'GOOGLE_PLACES_ERROR', message)
  }
}

