export type UserRole = 'user' | 'admin' | 'volunteer' | 'driver'

export interface User {
  id: string
  email: string
  role: UserRole
  name: string
}

export interface AuthState {
  user: User | null
  isAuthenticated: boolean
  isLoading: boolean
}

export interface AdminVerification {
  idNumber?: string
  idDocument?: File | null
  licenseDocument?: File | null
  driverType?: 'standard' | 'delivery' // delivery for Ola/Uber drivers
  verificationComplete: boolean
}

const STORAGE_KEY = 'rapidaid_auth' // legacy (user object)
const TOKEN_KEY = 'rapidaid_token'
const ROLE_KEY = 'rapidaid_role'
const ADMIN_VERIFICATION_KEY = 'rapidaid_admin_verification'
const STORAGE_RESET_MARKER_KEY = 'rapidaid_storage_reset_version'
const STORAGE_RESET_VERSION = '2026-03-27-full-reset-1'
const LAST_KNOWN_LOCATION_KEY = 'rapidaid_last_known_location'
const JWT_PATTERN = /^[A-Za-z0-9-_]+\.[A-Za-z0-9-_]+\.[A-Za-z0-9-_]+$/

function clearClientDataKeys() {
  if (typeof window === 'undefined') return

  localStorage.removeItem(STORAGE_KEY)
  localStorage.removeItem(TOKEN_KEY)
  localStorage.removeItem(ROLE_KEY)
  localStorage.removeItem(ADMIN_VERIFICATION_KEY)
  localStorage.removeItem('rapidaid_driver_profile')
  localStorage.removeItem('rapidaid_user_phone')
  localStorage.removeItem(LAST_KNOWN_LOCATION_KEY)
}

function ensureStorageReset() {
  if (typeof window === 'undefined') return
  const currentVersion = localStorage.getItem(STORAGE_RESET_MARKER_KEY)
  if (currentVersion === STORAGE_RESET_VERSION) return

  clearClientDataKeys()
  localStorage.setItem(STORAGE_RESET_MARKER_KEY, STORAGE_RESET_VERSION)
}

export function normalizeRole(role: string | null | undefined): UserRole | null {
  if (!role) return null
  const normalized = role.toLowerCase().trim()
  if (normalized === 'user' || normalized === 'admin' || normalized === 'volunteer' || normalized === 'driver') {
    return normalized
  }
  return null
}

export function getRoleHomePath(role: string | null | undefined): string {
  const normalized = normalizeRole(role)
  if (normalized === 'admin') return '/admin-dashboard'
  if (normalized === 'volunteer') return '/volunteer-dashboard'
  if (normalized === 'driver') return '/driver-dashboard'
  if (normalized === 'user') return '/user-dashboard'
  return '/auth/login'
}

export function getAccessToken(): string | null {
  if (typeof window === 'undefined') return null
  ensureStorageReset()

  const token = localStorage.getItem(TOKEN_KEY)?.trim() || ''
  if (!token) return null

  if (!JWT_PATTERN.test(token)) {
    localStorage.removeItem(TOKEN_KEY)
    return null
  }

  return token
}

export function saveAuth(user: User) {
  if (typeof window !== 'undefined') {
    ensureStorageReset()
    const role = normalizeRole(user.role)
    if (!role) {
      throw new Error('Invalid user role')
    }
    localStorage.setItem(ROLE_KEY, role)

    // Keep legacy storage so existing UI/components don't break during migration.
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...user, role }))
  }
}

export function getAuth(): User | null {
  if (typeof window === 'undefined') return null
  ensureStorageReset()

  const token = getAccessToken()
  const stored = localStorage.getItem(STORAGE_KEY)
  if (!stored) return null
  if (!token) {
    clearAuth()
    return null
  }

  try {
    const parsed = JSON.parse(stored) as Partial<User>
    const role = normalizeRole(parsed.role)
    if (!parsed.id || !parsed.email || !parsed.name || !role) return null
    return { id: parsed.id, email: parsed.email, name: parsed.name, role }
  } catch {
    return null
  }
}

export function clearAuth() {
  if (typeof window !== 'undefined') {
    clearClientDataKeys()
  }
}

export function saveAdminVerification(verification: AdminVerification) {
  if (typeof window !== 'undefined') {
    ensureStorageReset()
    // Store only serializable data
    localStorage.setItem(
      ADMIN_VERIFICATION_KEY,
      JSON.stringify({
        idNumber: verification.idNumber,
        driverType: verification.driverType,
        verificationComplete: verification.verificationComplete,
        timestamp: new Date().toISOString(),
      })
    )
  }
}

export function getAdminVerification(): Partial<AdminVerification> | null {
  if (typeof window === 'undefined') return null
  ensureStorageReset()
  const stored = localStorage.getItem(ADMIN_VERIFICATION_KEY)
  return stored ? JSON.parse(stored) : null
}

export function clearAdminVerification() {
  if (typeof window !== 'undefined') {
    localStorage.removeItem(ADMIN_VERIFICATION_KEY)
  }
}

export function validateEmail(email: string): boolean {
  const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
  return re.test(email)
}

export function validateIdentifier(identifier: string): boolean {
  const trimmed = identifier.trim()
  if (!trimmed) return false
  // Accept either email or a plausible phone number.
  if (validateEmail(trimmed)) return true

  const digits = trimmed.replace(/[^\d]/g, '')
  return digits.length >= 10 && digits.length <= 15
}

export function validatePassword(password: string): boolean {
  return password.length >= 6
}

export function generateUserId(): string {
  return `user_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
}
