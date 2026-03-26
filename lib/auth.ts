export type UserRole = 'user' | 'admin' | 'volunteer'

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

// In a real app, do NOT store raw JWTs in localStorage due to XSS risk.
// For this frontend-only demo, we still use localStorage because there is no backend yet.
const STORAGE_KEY = 'rapidaid_auth' // legacy (user object)
const TOKEN_KEY = 'rapidaid_token'
const ROLE_KEY = 'rapidaid_role'
const ADMIN_VERIFICATION_KEY = 'rapidaid_admin_verification'

type TokenPayload = Pick<User, 'id' | 'email' | 'role' | 'name'>

function encodeToken(payload: TokenPayload): string {
  // "JWT-like" demo token (base64(JSON)). No cryptographic signing.
  const json = JSON.stringify(payload)
  const encoded = btoa(
    encodeURIComponent(json).replace(/%([0-9A-F]{2})/g, (_, p1) => String.fromCharCode(parseInt(p1, 16))),
  )
  return encoded
}

function decodeToken(token: string): TokenPayload {
  const json = decodeURIComponent(
    Array.prototype.map
      .call(atob(token), (c: string) => {
        const code = c.charCodeAt(0).toString(16).padStart(2, '0')
        return '%' + code
      })
      .join(''),
  )
  return JSON.parse(json) as TokenPayload
}

export function saveAuth(user: User) {
  if (typeof window !== 'undefined') {
    const payload: TokenPayload = { id: user.id, email: user.email, role: user.role, name: user.name }
    localStorage.setItem(TOKEN_KEY, encodeToken(payload))
    localStorage.setItem(ROLE_KEY, user.role)

    // Keep legacy storage so existing UI/components don't break during migration.
    localStorage.setItem(STORAGE_KEY, JSON.stringify(user))
  }
}

export function getAuth(): User | null {
  if (typeof window === 'undefined') return null

  const token = localStorage.getItem(TOKEN_KEY)
  const legacyStored = localStorage.getItem(STORAGE_KEY)

  if (token) {
    try {
      const payload = decodeToken(token)
      return payload as User
    } catch {
      // Fall back to legacy format if token decoding fails.
    }
  }

  const stored = legacyStored
  return stored ? (JSON.parse(stored) as User) : null
}

export function clearAuth() {
  if (typeof window !== 'undefined') {
    localStorage.removeItem(STORAGE_KEY)
    localStorage.removeItem(TOKEN_KEY)
    localStorage.removeItem(ROLE_KEY)
    localStorage.removeItem(ADMIN_VERIFICATION_KEY)
  }
}

export function saveAdminVerification(verification: AdminVerification) {
  if (typeof window !== 'undefined') {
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
