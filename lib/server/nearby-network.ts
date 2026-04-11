import { User } from '@/lib/server/models/User'

type NearbyNetworkRole = 'user' | 'driver' | 'volunteer'

type NearbyNetworkItem = {
  id: string
  userId: string | null
  volunteerCode: string | null
  role: NearbyNetworkRole
  name: string
  phone: string | null
  vehicleType: string | null
  lat: number
  lng: number
  distanceKm: number
  availability: 'online' | 'offline'
  statusLabel: string
  lastSeen: string | null
  isDemo?: boolean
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

function pickCoordinates(item: any): [number, number] | null {
  if (
    Array.isArray(item?.currentLocation?.coordinates) &&
    item.currentLocation.coordinates.length === 2 &&
    Number.isFinite(item.currentLocation.coordinates[0]) &&
    Number.isFinite(item.currentLocation.coordinates[1])
  ) {
    return [Number(item.currentLocation.coordinates[1]), Number(item.currentLocation.coordinates[0])]
  }

  if (Number.isFinite(item?.currentLat) && Number.isFinite(item?.currentLng)) {
    return [Number(item.currentLat), Number(item.currentLng)]
  }

  if (
    Number.isFinite(item?.volunteerProfile?.latitude) &&
    Number.isFinite(item?.volunteerProfile?.longitude)
  ) {
    return [Number(item.volunteerProfile.latitude), Number(item.volunteerProfile.longitude)]
  }

  return null
}

function toRole(value: unknown): NearbyNetworkRole | null {
  const role = String(value || '').toLowerCase()
  if (role === 'driver' || role === 'volunteer' || role === 'user') return role
  return null
}

function isOnline(item: any, role: NearbyNetworkRole) {
  if (role === 'driver' || role === 'volunteer') {
    return item?.available === true
  }

  const lastSeenTime = item?.lastSeen ? new Date(item.lastSeen).getTime() : 0
  return Number.isFinite(lastSeenTime) && Date.now() - lastSeenTime < 15 * 60 * 1000
}

function buildStatusLabel(role: NearbyNetworkRole, online: boolean) {
  if (role === 'driver') return online ? 'Online driver' : 'Offline driver'
  if (role === 'volunteer') return online ? 'Online volunteer' : 'Offline volunteer'
  return online ? 'Online registered user' : 'Offline registered user'
}

export async function findNearbyNetwork({
  lat,
  lng,
  radiusMeters = 5000,
  limitPerRole = 6,
  excludeUserId,
}: {
  lat: number
  lng: number
  radiusMeters?: number
  limitPerRole?: number
  excludeUserId?: string | null
}) {
  const candidates = await User.find({
    role: { $in: ['User', 'Driver', 'Volunteer'] },
    status: { $in: ['approved', 'pending'] },
    email: { $ne: 'anonymous.sos@rapidaid.local' },
  })
    .select(
      'userId volunteerCode role name phone vehicleType status approvalStatus available currentLat currentLng currentLocation volunteerProfile lastSeen',
    )
    .lean()

  const buckets: Record<NearbyNetworkRole, NearbyNetworkItem[]> = {
    user: [],
    driver: [],
    volunteer: [],
  }

  for (const candidate of candidates) {
    const role = toRole(candidate.role)
    if (!role) continue
    if (excludeUserId && String(candidate._id) === excludeUserId) continue
    if ((role === 'driver' || role === 'volunteer') && candidate.approvalStatus !== 'approved') continue

    const coordinates = pickCoordinates(candidate)
    if (!coordinates) continue

    const distanceKm = haversineKm(lat, lng, coordinates[0], coordinates[1])
    if (distanceKm > radiusMeters / 1000) continue

    const online = isOnline(candidate, role)
    buckets[role].push({
      id: String(candidate._id),
      userId: candidate.userId || null,
      volunteerCode: candidate.volunteerCode || null,
      role,
      name: candidate.name || (role === 'driver' ? 'SOS Driver' : role === 'volunteer' ? 'Volunteer' : 'Registered user'),
      phone: candidate.phone || null,
      vehicleType: candidate.vehicleType || null,
      lat: coordinates[0],
      lng: coordinates[1],
      distanceKm: Number(distanceKm.toFixed(2)),
      availability: online ? 'online' : 'offline',
      statusLabel: buildStatusLabel(role, online),
      lastSeen: candidate.lastSeen ? new Date(candidate.lastSeen).toISOString() : null,
    })
  }

  const sortBucket = (items: NearbyNetworkItem[]) =>
    items
      .sort((a, b) => {
        if (a.availability !== b.availability) return a.availability === 'online' ? -1 : 1
        return a.distanceKm - b.distanceKm
      })
      .slice(0, limitPerRole)

  const drivers = sortBucket(buckets.driver)
  const volunteers = sortBucket(buckets.volunteer)
  const users = sortBucket(buckets.user)

  return {
    drivers,
    volunteers,
    users,
    summary: {
      driversOnline: drivers.filter((item) => item.availability === 'online').length,
      volunteersOnline: volunteers.filter((item) => item.availability === 'online').length,
      usersOnline: users.filter((item) => item.availability === 'online').length,
      driversOffline: drivers.filter((item) => item.availability === 'offline').length,
      volunteersOffline: volunteers.filter((item) => item.availability === 'offline').length,
      usersOffline: users.filter((item) => item.availability === 'offline').length,
    },
  }
}
