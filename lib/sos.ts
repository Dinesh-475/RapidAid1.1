export const LEGACY_TO_MODERN_SOS_STATUS = {
  open: 'pending',
  accepted: 'assigned',
  arrived: 'arrived_pickup',
  completed: 'completed',
} as const

export const MODERN_SOS_STATUSES = [
  'pending',
  'assigned',
  'arrived_pickup',
  'en_route_hospital',
  'completed',
  'cancelled',
] as const

export const SOS_STATUS_VALUES = [
  ...MODERN_SOS_STATUSES,
  'open',
  'accepted',
  'arrived',
] as const

export type SosStatus = (typeof SOS_STATUS_VALUES)[number]
export type ModernSosStatus = (typeof MODERN_SOS_STATUSES)[number]
export type ResponderRole = 'volunteer' | 'driver'

export function normalizeSosStatus(status: string | null | undefined): ModernSosStatus | null {
  if (!status) return null
  const normalized = status.toLowerCase().trim()
  if (normalized in LEGACY_TO_MODERN_SOS_STATUS) {
    return LEGACY_TO_MODERN_SOS_STATUS[normalized as keyof typeof LEGACY_TO_MODERN_SOS_STATUS]
  }
  if ((MODERN_SOS_STATUSES as readonly string[]).includes(normalized)) {
    return normalized as ModernSosStatus
  }
  return null
}

export function isActiveSosStatus(status: string | null | undefined) {
  const normalized = normalizeSosStatus(status)
  return normalized !== null && ['pending', 'assigned', 'arrived_pickup', 'en_route_hospital'].includes(normalized)
}

export function isAssignedSosStatus(status: string | null | undefined) {
  const normalized = normalizeSosStatus(status)
  return normalized !== null && ['assigned', 'arrived_pickup', 'en_route_hospital'].includes(normalized)
}

export function getSosStatusLabel(status: string | null | undefined) {
  const normalized = normalizeSosStatus(status)
  if (normalized === 'pending') return 'Searching for help'
  if (normalized === 'assigned') return 'Responder assigned'
  if (normalized === 'arrived_pickup') return 'Responder at pickup'
  if (normalized === 'en_route_hospital') return 'En route to hospital'
  if (normalized === 'completed') return 'Hospital reached'
  if (normalized === 'cancelled') return 'Cancelled'
  return 'Unknown'
}

export function expandSosStatusFilter(status: string | null | undefined) {
  const normalized = normalizeSosStatus(status)
  if (!normalized) return null

  if (normalized === 'pending') return ['pending', 'open']
  if (normalized === 'assigned') return ['assigned', 'accepted']
  if (normalized === 'arrived_pickup') return ['arrived_pickup', 'arrived']
  return [normalized]
}
