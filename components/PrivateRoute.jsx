'use client'

import { useEffect } from 'react'
import { useAuth } from '@/hooks/useAuth'
import { getAccessToken } from '@/lib/auth'

export default function PrivateRoute({ allowedRoles, children }) {
  const { isAuthenticated, role, isLoading } = useAuth()
  const hasAccessToken = getAccessToken()

  useEffect(() => {
    if (!isLoading && (!isAuthenticated || !hasAccessToken)) {
      // Router-agnostic redirect for role-protected routes.
      // In a real app, prefer cookie-based auth + router-native redirects.
      window.location.replace('/auth/login')
    }
  }, [hasAccessToken, isAuthenticated, isLoading])

  if (isLoading) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center">
        <div className="w-10 h-10 border-2 border-white/30 border-t-white rounded-full animate-spin" />
      </div>
    )
  }

  if (!isAuthenticated || !hasAccessToken) return null

  const isAllowed = !allowedRoles || allowedRoles.length === 0 || allowedRoles.includes(role)
  if (!isAllowed) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white/5 border border-white/10 rounded-2xl p-6 text-white">
          <h2 className="text-2xl font-bold mb-2">403 Forbidden</h2>
          <p className="text-white/60">
            Your account role is not allowed to view this page.
          </p>
        </div>
      </div>
    )
  }

  return children
}
