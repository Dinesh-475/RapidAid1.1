'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { useAuth } from '@/hooks/useAuth'
import { getRoleHomePath } from '@/lib/auth'

export default function DriverLoginPage() {
  const router = useRouter()
  const { login, user, isAuthenticated, isLoading: isAuthLoading } = useAuth()
  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    if (isAuthLoading || !isAuthenticated || !user) return
    router.replace(getRoleHomePath(user.role))
  }, [isAuthLoading, isAuthenticated, router, user])

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setIsSubmitting(true)
    try {
      const nextUser = await login(identifier, password, 'driver')
      router.replace(getRoleHomePath(nextUser.role))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="min-h-screen bg-black flex items-center justify-center p-6">
      <div className="w-full max-w-lg bg-white/5 border border-white/10 rounded-2xl p-6">
        <h1 className="text-3xl font-bold text-white mb-2">SOS Driver Login</h1>
        <p className="text-white/60 text-sm mb-6">Sign in with your approved SOS driver account.</p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <input
            type="text"
            placeholder="Email or phone"
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            className="w-full px-3 py-2 rounded-lg bg-black/40 border border-white/10 text-white"
            required
          />
          <input
            type="password"
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full px-3 py-2 rounded-lg bg-black/40 border border-white/10 text-white"
            required
          />
          {error ? (
            <div className="bg-red-500/10 border border-red-500/30 rounded-lg p-3 text-red-300 text-sm">
              {error}
            </div>
          ) : null}

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full bg-white text-black py-3 rounded-lg font-semibold disabled:opacity-50"
          >
            {isSubmitting ? 'Signing in...' : 'Login as Driver'}
          </button>
        </form>

        <div className="mt-5 border-t border-white/10 pt-5">
          <p className="text-white/60 text-sm">
            New driver?{' '}
            <Link href="/register/driver" className="text-red-200 hover:text-white">
              Register as an SOS driver
            </Link>
          </p>
        </div>
      </div>
    </div>
  )
}
