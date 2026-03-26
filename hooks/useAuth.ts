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

  const login = (identifier: string, password: string, role: User['role']) => {
    if (!validateIdentifier(identifier)) {
      throw new Error('Enter a valid email address or phone number')
    }
    if (!validatePassword(password)) {
      throw new Error('Password must be at least 6 characters')
    }

    const user: User = {
      id: generateUserId(),
      email: identifier,
      role,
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
