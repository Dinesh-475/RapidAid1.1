import { User } from '@/lib/server/models/User'

export function normalizePhone(value: string | null | undefined) {
  return String(value || '').replace(/[^\d]/g, '')
}

export function haversineMeters(aLat: number, aLng: number, bLat: number, bLng: number) {
  const toRad = (value: number) => (value * Math.PI) / 180
  const earthRadiusMeters = 6371000
  const dLat = toRad(bLat - aLat)
  const dLng = toRad(bLng - aLng)
  const lat1 = toRad(aLat)
  const lat2 = toRad(bLat)
  const sinLat = Math.sin(dLat / 2)
  const sinLng = Math.sin(dLng / 2)
  const a = sinLat * sinLat + Math.cos(lat1) * Math.cos(lat2) * sinLng * sinLng

  return earthRadiusMeters * (2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)))
}

export async function findNearbyAvailableDrivers({
  lat,
  lng,
  radiusMeters = 5000,
  limit = 5,
}: {
  lat: number
  lng: number
  radiusMeters?: number
  limit?: number
}) {
  try {
    const geoDrivers = await User.find({
      role: 'Driver',
      approved: true,
      approvalStatus: 'approved',
      available: true,
      currentLocation: {
        $near: {
          $geometry: {
            type: 'Point',
            coordinates: [lng, lat],
          },
          $maxDistance: radiusMeters,
        },
      },
    } as any)
      .select(
        'name phone vehicleType vehicleNumber currentLat currentLng currentLocation lastSeen available approved approvalStatus driverProfile',
      )
      .limit(limit)
      .lean()

    if (geoDrivers.length > 0) {
      return geoDrivers.map((driver) => {
        const locationCoordinates = Array.isArray(driver.currentLocation?.coordinates)
          ? driver.currentLocation.coordinates
          : null
        const currentLng = Number(locationCoordinates?.[0] ?? driver.currentLng)
        const currentLat = Number(locationCoordinates?.[1] ?? driver.currentLat)
        const distanceMeters = haversineMeters(lat, lng, currentLat, currentLng)

        return {
          id: String(driver._id),
          name: driver.name || 'SOS Driver',
          phone: driver.phone || null,
          vehicleType: driver.vehicleType || driver.driverProfile?.vehicleCategory || null,
          vehicleNumber: driver.vehicleNumber || driver.driverProfile?.vehicleNumber || null,
          currentLat,
          currentLng,
          lastSeen: driver.lastSeen || null,
          distanceMeters,
        }
      })
    }
  } catch {
    // Fall back to legacy latitude/longitude fields when geo queries are unavailable.
  }

  const drivers = await User.find({
    role: 'Driver',
    approved: true,
    approvalStatus: 'approved',
    available: true,
    currentLat: { $type: 'number' },
    currentLng: { $type: 'number' },
  } as any)
    .select('name phone vehicleType vehicleNumber currentLat currentLng lastSeen available approved approvalStatus driverProfile')
    .lean()

  return drivers
    .map((driver) => {
      const currentLat = Number(driver.currentLat)
      const currentLng = Number(driver.currentLng)
      const distanceMeters = haversineMeters(lat, lng, currentLat, currentLng)

      return {
        id: String(driver._id),
        name: driver.name || 'SOS Driver',
        phone: driver.phone || null,
        vehicleType: driver.vehicleType || driver.driverProfile?.vehicleCategory || null,
        vehicleNumber: driver.vehicleNumber || driver.driverProfile?.vehicleNumber || null,
        currentLat,
        currentLng,
        lastSeen: driver.lastSeen || null,
        distanceMeters,
      }
    })
    .filter((driver) => Number.isFinite(driver.distanceMeters) && driver.distanceMeters <= radiusMeters)
    .sort((a, b) => a.distanceMeters - b.distanceMeters)
    .slice(0, limit)
}
