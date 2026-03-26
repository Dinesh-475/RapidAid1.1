'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  User,
  AuthState,
  saveAuth,
  getAuth,
  clearAuth,
  validateEmail,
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

  const login = (email: string, password: string, role: 'user' | 'admin') => {
    if (!validateEmail(email)) {
      throw new Error('Invalid email address')
    }
    if (!validatePassword(password)) {
      throw new Error('Password must be at least 6 characters')
    }

    const user: User = {
      id: generateUserId(),
      email,
      role,
      name: email.split('@')[0],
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
    router.push('/')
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
    login,
    logout,
    updateUser,
    requireAdmin,
    requireAuth,
  }
}
