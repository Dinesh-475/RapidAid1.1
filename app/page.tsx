'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/hooks/useAuth'

export default function Home() {
  const router = useRouter()
  const { user, isLoading } = useAuth()

  // Single consolidated useEffect for all redirects
  useEffect(() => {
    if (isLoading) return

    if (user) {
      // User is authenticated, redirect to dashboard
      if (user.role === 'admin') {
        router.push('/admin/dashboard')
      } else {
        router.push('/user/dashboard')
      }
    } else {
      // Not authenticated, redirect to login
      router.push('/auth/login')
    }
  }, [user, isLoading, router])

  // Render loading or empty state - must come after all hooks
  return (
    <div className="min-h-screen bg-black flex items-center justify-center">
      <div className="w-8 h-8 border-2 border-white/30 border-t-white rounded-full animate-spin" />
    </div>
  )
}
