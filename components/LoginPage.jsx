'use client'

import { useMemo, useState } from 'react'
import { useAuth } from '@/hooks/useAuth'
import { getRoleHomePath } from '@/lib/auth'

export default function LoginPage() {
  const { login } = useAuth()

  const roleToPath = useMemo(
    () => ({
      user: getRoleHomePath('user'),
      admin: getRoleHomePath('admin'),
      volunteer: getRoleHomePath('volunteer'),
    }),
    [],
  )

  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [role, setRole] = useState('user') // 'user' | 'admin' | 'volunteer'
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setIsSubmitting(true)

    try {
      const user = await login(identifier, password, role)
      window.location.replace(roleToPath[user.role] ?? getRoleHomePath(user.role))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed')
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleForgotPassword = (e) => {
    e.preventDefault()
    setError('Forgot password is not implemented yet.')
  }

  return (
    <div className="min-h-screen bg-black flex items-center justify-center p-6">
      <div className="w-full max-w-lg">
        <div className="space-y-2 mb-8 text-center">
          <h1 className="text-4xl font-bold text-white">RapidAid</h1>
          <p className="text-gray-500">Emergency Response Coordination</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5 bg-white/5 border border-white/10 rounded-2xl p-6">
          <div className="space-y-2">
            <label htmlFor="identifier" className="block text-sm font-medium text-white/90">
              Email / phone
            </label>
            <input
              id="identifier"
              type="text"
              autoComplete="username"
              placeholder="you@example.com or +15551234567"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              className="w-full bg-black/40 border border-white/10 text-white placeholder:text-white/40 rounded-lg px-3 py-2 outline-none focus:border-white/30"
              required
            />
          </div>

          <div className="space-y-2">
            <label htmlFor="password" className="block text-sm font-medium text-white/90">
              Password
            </label>
            <input
              id="password"
              type="password"
              autoComplete="current-password"
              placeholder="At least 6 characters"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full bg-black/40 border border-white/10 text-white placeholder:text-white/40 rounded-lg px-3 py-2 outline-none focus:border-white/30"
              required
            />
          </div>

          <div className="space-y-2">
            <div className="block text-sm font-medium text-white/90">Role</div>
            <div className="grid grid-cols-3 gap-3">
              {[
                { id: 'user', label: 'User' },
                { id: 'admin', label: 'Admin' },
                { id: 'volunteer', label: 'Volunteer' },
              ].map((r) => (
                <label
                  key={r.id}
                  className={`flex items-center justify-center gap-2 px-3 py-2 rounded-lg border cursor-pointer transition-colors ${
                    role === r.id
                      ? 'bg-white/15 border-white/30 text-white'
                      : 'bg-white/5 border-white/10 text-white/60 hover:bg-white/10'
                  }`}
                >
                  <input
                    type="radio"
                    name="role"
                    value={r.id}
                    checked={role === r.id}
                    onChange={() => setRole(r.id)}
                  />
                  <span className="text-sm font-medium">{r.label}</span>
                </label>
              ))}
            </div>
          </div>

          {error ? (
            <div className="bg-red-500/10 border border-red-500/30 rounded-lg p-3 text-red-300 text-sm">
              {error}
            </div>
          ) : null}

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full bg-white text-black disabled:opacity-50 font-medium py-3 rounded-lg transition-colors hover:bg-white/90"
          >
            {isSubmitting ? 'Logging in...' : 'Login'}
          </button>

          <div className="flex justify-center">
            <div className="flex items-center gap-4 text-sm">
              <a href="#" onClick={handleForgotPassword} className="text-gray-400 hover:text-white transition-colors">
                Forgot password?
              </a>
              <a href="/auth/driver-login" className="text-blue-300 hover:text-blue-200 transition-colors">
                Driver login
              </a>
            </div>
          </div>
        </form>
      </div>
    </div>
  )
}

