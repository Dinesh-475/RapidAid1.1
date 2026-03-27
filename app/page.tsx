'use client'

import { useEffect, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/hooks/useAuth'
import LoginPage from '@/components/LoginPage'
import { getRoleHomePath } from '@/lib/auth'

export default function Home() {
  const router = useRouter()
  const { user, isLoading } = useAuth()

  const roleToPath = useMemo(
    () => ({
      user: getRoleHomePath('user'),
      admin: getRoleHomePath('admin'),
      volunteer: getRoleHomePath('volunteer'),
      driver: getRoleHomePath('driver'),
    }),
    [],
  )

  const redirectPath = user ? roleToPath[user.role] ?? getRoleHomePath(user.role) : null

  useEffect(() => {
    if (isLoading) return
    if (redirectPath) router.replace(redirectPath)
  }, [isLoading, redirectPath, router])

  if (isLoading) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-white/30 border-t-white rounded-full animate-spin" />
      </div>
    )
  }

  // On app load, show a full-screen login page when unauthenticated.
  if (!user) return <LoginPage />

  // Authenticated: redirects via effect above.
  return null
}
