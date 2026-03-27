'use client'

import Link from 'next/link'
import { motion } from 'framer-motion'
import { useEffect, useMemo, useState } from 'react'
import { ArrowRight, Clock3, KeyRound, LogIn, ShieldCheck, Siren, UserRound } from 'lucide-react'
import { useAuth } from '@/hooks/useAuth'
import { getRoleHomePath } from '@/lib/auth'

const roleOptions = [
  {
    id: 'user',
    label: 'User',
    description: 'Request urgent help, track responders, and reach nearby hospitals fast.',
  },
  {
    id: 'driver',
    label: 'Driver',
    description: 'Accept real SOS requests when approved and available nearby.',
  },
  {
    id: 'volunteer',
    label: 'Volunteer',
    description: 'Receive local emergency alerts and guide transport or first aid.',
  },
  {
    id: 'admin',
    label: 'Admin',
    description: 'Verify registrations, manage coverage, and monitor live incidents.',
  },
]

const registerPaths = {
  user: '/register/user',
  driver: '/register/driver',
  volunteer: '/register/volunteer',
  admin: '/register/admin',
}

export default function LoginPage() {
  const { login, user, isAuthenticated, isLoading } = useAuth()
  const [mode, setMode] = useState('existing')
  const [role, setRole] = useState('user')
  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [registrationMeta, setRegistrationMeta] = useState({
    registered: false,
    status: '',
    userId: '',
  })

  const roleToPath = useMemo(
    () => ({
      user: getRoleHomePath('user'),
      admin: getRoleHomePath('admin'),
      volunteer: getRoleHomePath('volunteer'),
      driver: getRoleHomePath('driver'),
    }),
    [],
  )

  const selectedRole = roleOptions.find((option) => option.id === role) || roleOptions[0]

  useEffect(() => {
    if (typeof window === 'undefined') return
    const params = new URLSearchParams(window.location.search)
    const requestedRole = params.get('role')
    if (requestedRole && Object.hasOwn(registerPaths, requestedRole)) {
      setRole(requestedRole)
    }
    const registered = params.get('registered') === '1'
    setRegistrationMeta({
      registered,
      status: params.get('status') || '',
      userId: params.get('userId') || '',
    })
    if (registered) {
      setMode('existing')
    }
  }, [])

  useEffect(() => {
    if (isLoading || !isAuthenticated || !user) return
    window.location.replace(roleToPath[user.role] ?? getRoleHomePath(user.role))
  }, [isAuthenticated, isLoading, roleToPath, user])

  const handleSubmit = async (event) => {
    event.preventDefault()
    setError('')
    setIsSubmitting(true)

    try {
      const user = await login(identifier, password, role)
      window.location.replace(roleToPath[user.role] ?? getRoleHomePath(user.role))
    } catch (nextError) {
      setError(nextError instanceof Error ? nextError.message : 'Login failed')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="relative min-h-screen overflow-hidden bg-[#050505] text-white">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(255,88,88,0.18),transparent_34%),radial-gradient(circle_at_82%_14%,rgba(255,255,255,0.08),transparent_24%),radial-gradient(circle_at_50%_75%,rgba(255,131,56,0.14),transparent_30%),linear-gradient(180deg,#050505_0%,#080808_44%,#050505_100%)]" />
      <div className="absolute inset-0 opacity-[0.18]" style={{ backgroundImage: 'linear-gradient(rgba(255,255,255,0.06) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.06) 1px, transparent 1px)', backgroundSize: '72px 72px' }} />

      <div className="relative z-10 mx-auto flex min-h-screen w-full max-w-7xl flex-col px-5 py-6 sm:px-6 lg:px-8">
        <header className="flex items-center justify-between border-b border-white/10 pb-5">
          <Link href="/" className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-white/15 bg-white/10 shadow-[0_0_40px_rgba(255,72,72,0.15)]">
              <Siren className="h-5 w-5 text-red-300" />
            </div>
            <div>
              <p className="font-syne text-xl uppercase tracking-[0.28em] text-white">RapidAid</p>
              <p className="font-dm-sans text-xs uppercase tracking-[0.26em] text-white/45">Verified emergency network</p>
            </div>
          </Link>

          <div className="hidden items-center gap-3 sm:flex">
            <Link
              href="/emergency"
              className="rounded-full bg-white px-5 py-2 text-sm font-dm-sans font-semibold text-black transition hover:bg-red-100"
            >
              Emergency
            </Link>
          </div>
        </header>

        <main className="flex flex-1 items-center py-10 lg:py-14">
          <div className="grid w-full gap-8 xl:grid-cols-[1.1fr_0.9fr]">
            <section className="space-y-8">
              <motion.div
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.65 }}
                className="inline-flex items-center gap-2 rounded-full border border-red-400/20 bg-red-400/10 px-4 py-2 text-xs font-dm-sans uppercase tracking-[0.28em] text-red-100"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                Real onboarding and approval flow
              </motion.div>

              <div className="max-w-3xl space-y-6">
                <motion.h1
                  initial={{ opacity: 0, y: 24 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.7, delay: 0.05 }}
                  className="font-syne text-[3.15rem] uppercase leading-[0.9] tracking-[0.08em] text-white sm:text-[4.4rem] lg:text-[5.2rem]"
                >
                  Register Real People.
                  <span className="block text-white/58">Approve Before Access.</span>
                </motion.h1>

                <motion.p
                  initial={{ opacity: 0, y: 22 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.7, delay: 0.12 }}
                  className="max-w-2xl font-dm-sans text-base leading-8 text-white/68 sm:text-lg"
                >
                  Choose a role, sign in with approved credentials, or create a real account with
                  phone, email, and verification details. Pending accounts stay blocked until an
                  admin approves them.
                </motion.p>
              </div>

              <div className="grid gap-4 md:grid-cols-3">
                {[
                  {
                    title: 'Role first',
                    detail: 'Every login and registration starts by choosing the correct role.',
                  },
                  {
                    title: 'Pending approval',
                    detail: 'Users, volunteers, and drivers wait for admin verification before login.',
                  },
                  {
                    title: 'No fake defaults',
                    detail: 'Only real forms, real phone validation, and admin-controlled access.',
                  },
                ].map((card, index) => (
                  <div
                    key={card.title}
                    className="rounded-[28px] border border-white/12 bg-white/[0.04] p-5 shadow-[0_18px_80px_rgba(0,0,0,0.22)] backdrop-blur-xl"
                  >
                    <div className="mb-8 flex items-start justify-between">
                      <div className="rounded-2xl border border-white/12 bg-white/8 p-3">
                        <Clock3 className="h-5 w-5 text-red-200" />
                      </div>
                      <span className="font-jetbrains-mono text-xs text-white/35">0{index + 1}</span>
                    </div>
                    <p className="font-dm-sans text-sm uppercase tracking-[0.22em] text-white/45">{card.title}</p>
                    <p className="mt-3 font-dm-sans text-sm leading-6 text-white/58">{card.detail}</p>
                  </div>
                ))}
              </div>
            </section>

            <motion.section
              initial={{ opacity: 0, x: 24 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.75, delay: 0.16 }}
              className="lg:pl-4"
            >
              <div className="sticky top-8 overflow-hidden rounded-[34px] border border-white/12 bg-[linear-gradient(180deg,rgba(255,255,255,0.1),rgba(255,255,255,0.04))] p-1 shadow-[0_24px_120px_rgba(0,0,0,0.3)] backdrop-blur-2xl">
                <div className="rounded-[30px] border border-white/10 bg-[#0b0b0b]/95 p-6 sm:p-7">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="font-dm-sans text-xs uppercase tracking-[0.24em] text-white/45">Secure access</p>
                      <h2 className="mt-2 font-syne text-3xl uppercase tracking-[0.14em] text-white">
                        {mode === 'existing' ? 'Sign in' : 'Create account'}
                      </h2>
                      <p className="mt-2 font-dm-sans text-sm leading-6 text-white/58">
                        {mode === 'existing'
                          ? 'Only approved accounts can enter the matching dashboard.'
                          : 'Choose the correct role and continue to the dedicated registration form.'}
                      </p>
                    </div>
                    <div className="rounded-2xl border border-white/12 bg-white/8 p-3">
                      <LogIn className="h-5 w-5 text-red-200" />
                    </div>
                  </div>

                  <div className="mt-6 rounded-[26px] border border-white/10 bg-white/[0.035] p-4">
                    <p className="font-dm-sans text-xs uppercase tracking-[0.22em] text-white/42">Choose role</p>
                    <div className="mt-4 space-y-3">
                      {roleOptions.map((option) => (
                        <button
                          key={option.id}
                          type="button"
                          onClick={() => {
                            setRole(option.id)
                            setError('')
                          }}
                          className={`w-full rounded-2xl border px-4 py-4 text-left transition ${
                            role === option.id
                              ? 'border-red-300/40 bg-red-300/10 shadow-[0_12px_32px_rgba(255,72,72,0.12)]'
                              : 'border-white/10 bg-white/[0.025] hover:border-white/20 hover:bg-white/[0.045]'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-4">
                            <div>
                              <p className="font-dm-sans font-semibold text-white">{option.label}</p>
                              <p className="mt-1 font-dm-sans text-sm leading-6 text-white/52">{option.description}</p>
                            </div>
                            <div className={`mt-1 h-3 w-3 rounded-full ${role === option.id ? 'bg-red-200' : 'bg-white/25'}`} />
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="mt-6 grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        setMode('existing')
                        setError('')
                      }}
                      className={`rounded-2xl border px-4 py-3 font-dm-sans text-sm transition ${
                        mode === 'existing'
                          ? 'border-red-300/40 bg-red-300/10 text-white'
                          : 'border-white/10 bg-white/[0.03] text-white/65 hover:text-white'
                      }`}
                    >
                      Existing user
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMode('new')
                        setError('')
                      }}
                      className={`rounded-2xl border px-4 py-3 font-dm-sans text-sm transition ${
                        mode === 'new'
                          ? 'border-red-300/40 bg-red-300/10 text-white'
                          : 'border-white/10 bg-white/[0.03] text-white/65 hover:text-white'
                      }`}
                    >
                      New registration
                    </button>
                  </div>

                  {registrationMeta.registered ? (
                    <div className="mt-6 rounded-2xl border border-emerald-400/20 bg-emerald-400/10 px-4 py-3 font-dm-sans text-sm text-emerald-100">
                      {registrationMeta.status === 'approved'
                        ? `Registration approved for ${selectedRole.label}. ${registrationMeta.userId ? `ID: ${registrationMeta.userId}. ` : ''}You can log in now.`
                        : `Thanks. ${registrationMeta.userId ? `ID: ${registrationMeta.userId}. ` : ''}Your account is pending admin approval before login.`}
                    </div>
                  ) : null}

                  {mode === 'existing' ? (
                    <form onSubmit={handleSubmit} className="mt-6 space-y-5">
                      <div className="space-y-2">
                        <label htmlFor="identifier" className="block font-dm-sans text-sm font-medium text-white/88">
                          Email or phone
                        </label>
                        <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3 transition focus-within:border-white/25 focus-within:bg-white/[0.045]">
                          <UserRound className="h-4 w-4 text-white/35" />
                          <input
                            id="identifier"
                            type="text"
                            autoComplete="username"
                            placeholder="Email address or 10-digit phone number"
                            value={identifier}
                            onChange={(event) => setIdentifier(event.target.value)}
                            className="w-full bg-transparent font-dm-sans text-white outline-none placeholder:text-white/28"
                            required
                          />
                        </div>
                      </div>

                      <div className="space-y-2">
                        <label htmlFor="password" className="block font-dm-sans text-sm font-medium text-white/88">
                          Password
                        </label>
                        <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3 transition focus-within:border-white/25 focus-within:bg-white/[0.045]">
                          <KeyRound className="h-4 w-4 text-white/35" />
                          <input
                            id="password"
                            type="password"
                            autoComplete="current-password"
                            placeholder="At least 6 characters"
                            value={password}
                            onChange={(event) => setPassword(event.target.value)}
                            className="w-full bg-transparent font-dm-sans text-white outline-none placeholder:text-white/28"
                            required
                          />
                        </div>
                      </div>

                      {error ? (
                        <div className="rounded-2xl border border-red-400/25 bg-red-400/10 px-4 py-3 font-dm-sans text-sm text-red-100">
                          {error}
                        </div>
                      ) : null}

                      <button
                        type="submit"
                        disabled={isSubmitting}
                        className="group flex w-full items-center justify-center gap-2 rounded-2xl bg-white px-5 py-4 font-dm-sans font-semibold text-black shadow-[0_16px_40px_rgba(255,255,255,0.08)] transition hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        {isSubmitting ? 'Logging in...' : `Enter ${selectedRole.label} Dashboard`}
                        {!isSubmitting ? <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" /> : null}
                      </button>

                      <p className="font-dm-sans text-xs leading-6 text-white/55">
                        Accounts with status `pending`, `rejected`, or `blocked` cannot sign in.
                      </p>
                    </form>
                  ) : (
                    <div className="mt-6 space-y-5">
                      <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                        <p className="font-dm-sans text-sm text-white/80">
                          Register as <span className="font-semibold text-white">{selectedRole.label}</span>
                        </p>
                        <p className="mt-2 font-dm-sans text-sm leading-6 text-white/58">
                          {selectedRole.description}
                        </p>
                        <p className="mt-3 font-dm-sans text-xs leading-6 text-white/55">
                          Users, drivers, and volunteers are created with real details and wait for admin approval.
                          Admin registration requires the secret admin code.
                        </p>
                      </div>

                      <Link
                        href={registerPaths[role]}
                        className="group flex w-full items-center justify-center gap-2 rounded-2xl bg-white px-5 py-4 font-dm-sans font-semibold text-black transition hover:bg-red-100"
                      >
                        Open {selectedRole.label} Registration
                        <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" />
                      </Link>
                    </div>
                  )}

                  <div className="mt-6 grid gap-3 sm:grid-cols-2">
                    <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                      <p className="font-dm-sans text-xs uppercase tracking-[0.22em] text-white/40">Approval gate</p>
                      <p className="mt-2 font-dm-sans text-sm leading-6 text-white/66">
                        Every non-admin account stays pending until an admin reviews the submitted phone, email, and uploaded proof.
                      </p>
                    </div>
                    <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                      <p className="font-dm-sans text-xs uppercase tracking-[0.22em] text-white/40">Emergency access</p>
                      <p className="mt-2 font-dm-sans text-sm leading-6 text-white/66">
                        The emergency flow stays available even before login through the dedicated Emergency entry point.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </motion.section>
          </div>
        </main>
      </div>
    </div>
  )
}
