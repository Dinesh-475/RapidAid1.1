/**
 * HospitalService
 *
 * Production note:
 * - We call our own proxy endpoint (`/api/hospitals`) so the Google API key is never exposed in the browser.
 * - This service returns only the data we need to render hospital markers (id/name + lat/lng geometry).
 */

/**
 * @typedef {Object} Hospital
 * @property {string} placeId
 * @property {string} name
 * @property {number} lat
 * @property {number} lng
 * @property {number} distanceKm
 * @property {string | undefined} vicinity
 */

/**
 * Fetch nearby hospitals via Google Places (proxied).
 *
 * @param {{lat: number, lng: number, radius?: number, limit?: number, signal?: AbortSignal}} params
 * @returns {Promise<Hospital[]>}
 */
export async function getNearbyHospitals({ lat, lng, radius = 5000, limit = 5, signal }) {
  const searchRadius = Math.max(1, Math.min(radius, 5000)) // keep within requirement + avoid abuse

  const url = new URL('/api/hospitals', typeof window !== 'undefined' ? window.location.origin : 'http://localhost')
  url.searchParams.set('lat', String(lat))
  url.searchParams.set('lng', String(lng))
  url.searchParams.set('radius', String(searchRadius))

  const res = await fetch(url.toString(), {
    method: 'GET',
    headers: { 'Content-Type': 'application/json' },
    signal,
  })

  if (!res.ok) {
    // Try to read the structured error produced by the API route.
    let payload = null
    try {
      payload = await res.json()
    } catch {
      // ignore
    }
    const message = payload?.error?.message || `Hospitals lookup failed (${res.status}).`
    throw new Error(message)
  }

  /** @type {{hospitals: Hospital[]}} */
  const data = await res.json()
  return (data.hospitals || []).slice(0, limit)
}
