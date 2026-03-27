'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/hooks/useAuth'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { motion } from 'framer-motion'

export function LoginForm() {
  const router = useRouter()
  const { login } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [role, setRole] = useState<'user' | 'admin'>('user')
  const [error, setError] = useState('')
  const [isLoading, setIsLoading] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setIsLoading(true)

    try {
      await login(email, password, role)
      
      if (role === 'admin') {
        // Redirect to admin verification
        router.push('/auth/admin-verification')
      } else {
        // Redirect to user dashboard
        router.push('/user/dashboard')
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed')
    } finally {
      setIsLoading(false)
    }
  }

  const containerVariants: any = {
    hidden: { opacity: 0, y: 20 },
    visible: {
      opacity: 1,
      y: 0,
      transition: { duration: 0.6, ease: [0.22, 1, 0.36, 1] },
    },
  }

  const fieldVariants: any = {
    hidden: { opacity: 0, x: -20 },
    visible: (i: number) => ({
      opacity: 1,
      x: 0,
      transition: { delay: 0.1 * i, duration: 0.4 },
    }),
  }

  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      animate="visible"
      className="w-full max-w-md"
    >
      <Card className="bg-black border-white/10">
        <CardHeader className="space-y-2">
          <CardTitle className="text-3xl">RapidAid Login</CardTitle>
          <CardDescription>Emergency response coordination platform</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Role Selection */}
            <motion.div custom={0} variants={fieldVariants} initial="hidden" animate="visible" className="space-y-3">
              <label className="text-sm font-medium text-white">Select Role</label>
              <div className="grid grid-cols-2 gap-2">
                {(['user', 'admin'] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setRole(r)}
                    className={`py-2 px-3 rounded-lg font-medium transition-all duration-300 ${
                      role === r
                        ? 'bg-white/15 text-white border border-white/30'
                        : 'bg-white/5 text-gray-400 border border-white/10 hover:bg-white/10'
                    }`}
                  >
                    {r === 'user' ? 'Volunteer' : 'Admin'}
                  </button>
                ))}
              </div>
            </motion.div>

            {/* Email Field */}
            <motion.div custom={1} variants={fieldVariants} initial="hidden" animate="visible" className="space-y-2">
              <label htmlFor="email" className="text-sm font-medium">
                Email
              </label>
              <Input
                id="email"
                type="email"
                placeholder="your@email.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="bg-white/5 border-white/10 text-white placeholder:text-white/40"
              />
            </motion.div>

            {/* Password Field */}
            <motion.div custom={2} variants={fieldVariants} initial="hidden" animate="visible" className="space-y-2">
              <label htmlFor="password" className="text-sm font-medium">
                Password
              </label>
              <Input
                id="password"
                type="password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="bg-white/5 border-white/10 text-white placeholder:text-white/40"
              />
            </motion.div>

            {/* Error Message */}
            {error && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                className="bg-red-500/10 border border-red-500/30 rounded-lg p-3 text-red-400 text-sm"
              >
                {error}
              </motion.div>
            )}

            {/* Submit Button */}
            <motion.button
              custom={3}
              variants={fieldVariants}
              initial="hidden"
              animate="visible"
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              disabled={isLoading}
              className="w-full bg-white text-black disabled:opacity-50 font-medium py-3 rounded-lg transition-all duration-300 hover:bg-white/90"
              onClick={handleSubmit}
              type="submit"
            >
              {isLoading ? 'Logging in...' : 'Login'}
            </motion.button>

            {/* Demo Info */}
            <motion.p
              custom={4}
              variants={fieldVariants}
              initial="hidden"
              animate="visible"
              className="text-xs text-white/50 text-center"
            >
              Use your approved account credentials to continue.
            </motion.p>
          </form>
        </CardContent>
      </Card>
    </motion.div>
  )
}
