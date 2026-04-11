export type RegistrationRole = 'User' | 'Driver' | 'Volunteer' | 'Admin'
export type ApprovalStatus = 'pending' | 'approved' | 'rejected' | 'blocked'

export function normalizeRoleInput(input: string | null | undefined): RegistrationRole {
  const value = String(input || 'user').trim().toLowerCase()
  if (value === 'driver') return 'Driver'
  if (value === 'volunteer') return 'Volunteer'
  if (value === 'admin') return 'Admin'
  return 'User'
}

export function normalizeIndianPhone(input: string | null | undefined) {
  const digits = String(input || '').replace(/[^\d]/g, '')
  if (digits.length === 12 && digits.startsWith('91')) {
    return digits.slice(2)
  }
  if (digits.length === 11 && digits.startsWith('0')) {
    return digits.slice(1)
  }
  return digits
}

export function isValidIndianPhone(phone: string) {
  return /^[6-9]\d{9}$/.test(phone)
}

export function isValidEmail(email: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
}

export function normalizeVehicleNumber(input: string | null | undefined) {
  return String(input || '')
    .trim()
    .toUpperCase()
    .replace(/\s+/g, ' ')
}

export function isValidVehicleNumber(input: string) {
  const normalized = normalizeVehicleNumber(input)
  return /^[A-Z0-9 -]{6,16}$/.test(normalized)
}

export function escapeRegex(input: string) {
  return String(input || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

export function buildUserId(role: string, phone: string, date = new Date()) {
  const yyyy = String(date.getFullYear())
  const mm = String(date.getMonth() + 1).padStart(2, '0')
  const dd = String(date.getDate()).padStart(2, '0')
  return `${String(role).toLowerCase()}_${phone}_${yyyy}${mm}${dd}`
}

export function generateVolunteerCode() {
  return String(Math.floor(100000 + Math.random() * 900000))
}

export function getInitialStatus(role: RegistrationRole): ApprovalStatus {
  return role === 'Admin' ? 'approved' : 'pending'
}

export function getApprovalFlags(status: ApprovalStatus) {
  return {
    approved: status === 'approved',
    approvalStatus: status === 'approved' ? 'approved' : status === 'blocked' ? 'rejected' : status,
  }
}

export function getLoginBlockMessage(status: string | null | undefined) {
  if (status === 'approved') return null
  if (status === 'blocked') return 'Account blocked. Contact admin.'
  if (status === 'rejected') return 'Account rejected. Contact admin.'
  return 'Account pending approval. Contact admin.'
}
