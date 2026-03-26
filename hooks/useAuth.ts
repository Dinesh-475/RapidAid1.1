'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  User,
  AuthState,
  saveAuth,
  getAuth,
  clearAuth,
  validateIdentifier,
  validatePassword,
  generateUserId,
  normalizeRole,
} from '@/lib/auth'

export function useAuth() {
  const [auth, setAuth] = useState<AuthState>({
    user: null,
    isAuthenticated: false,
    isLoading: true,
  })
  const router = useRouter()

  // Load auth from storage on mount
  useEffect(() => {
    const user = getAuth()
    setAuth({
      user,
      isAuthenticated: !!user,
      isLoading: false,
    })
  }, [])

  const login = async (identifier: string, password: string, role: User['role']) => {
    const selectedRole = normalizeRole(role)
    if (!selectedRole) {
      throw new Error('Invalid role selected')
    }

    if (!validateIdentifier(identifier)) {
      throw new Error('Enter a valid email address or phone number')
    }
    if (!validatePassword(password)) {
      throw new Error('Password must be at least 6 characters')
    }

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier, password, role: selectedRole }),
      })
      const data = await res.json()

      if (!res.ok) {
        throw new Error(data?.error?.message || 'Login failed')
      }

      const apiRole = normalizeRole(data?.role)
      if (!apiRole) {
        throw new Error('Invalid role returned by server')
      }

      const userFromApi: User = {
        id: data?.user?.id || generateUserId(),
        email: data?.user?.email || identifier,
        name: data?.user?.name || (identifier.includes('@') ? identifier.split('@')[0] : identifier),
        role: apiRole,
      }

      saveAuth(userFromApi)
      if (data?.accessToken && typeof window !== 'undefined') {
        localStorage.setItem('rapidaid_token', data.accessToken)
      }

      setAuth({
        user: userFromApi,
        isAuthenticated: true,
        isLoading: false,
      })

      return userFromApi
    } catch (error) {
      // fallback to local-mode login if API is unavailable
      if (!(error instanceof TypeError)) {
        throw error
      }
    }

    const user: User = {
      id: generateUserId(),
      email: identifier,
      role: selectedRole,
      name: identifier.includes('@') ? identifier.split('@')[0] : identifier,
    }

    saveAuth(user)
    setAuth({
      user,
      isAuthenticated: true,
      isLoading: false,
    })

    return user
  }

  const logout = () => {
    clearAuth()
    setAuth({
      user: null,
      isAuthenticated: false,
      isLoading: false,
    })
    router.push('/auth/login')
  }

  const updateUser = (updates: Partial<User>) => {
    if (auth.user) {
      const updated = { ...auth.user, ...updates }
      saveAuth(updated)
      setAuth({
        user: updated,
        isAuthenticated: true,
        isLoading: false,
      })
    }
  }

  const requireAdmin = () => {
    if (!auth.user || auth.user.role !== 'admin') {
      router.push('/auth/login')
      return false
    }
    return true
  }

  const requireAuth = () => {
    if (!auth.user) {
      router.push('/auth/login')
      return false
    }
    return true
  }

  return {
    ...auth,
    role: auth.user?.role ?? null,
    login,
    logout,
    updateUser,
    requireAdmin,
    requireAuth,
  }
}
