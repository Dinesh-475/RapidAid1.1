export type UserRole = 'user' | 'admin'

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

const STORAGE_KEY = 'rapidaid_auth'
const ADMIN_VERIFICATION_KEY = 'rapidaid_admin_verification'

export function saveAuth(user: User) {
  if (typeof window !== 'undefined') {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(user))
  }
}

export function getAuth(): User | null {
  if (typeof window === 'undefined') return null
  const stored = localStorage.getItem(STORAGE_KEY)
  return stored ? JSON.parse(stored) : null
}

export function clearAuth() {
  if (typeof window !== 'undefined') {
    localStorage.removeItem(STORAGE_KEY)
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

export function validatePassword(password: string): boolean {
  return password.length >= 6
}

export function generateUserId(): string {
  return `user_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
}
