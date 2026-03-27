'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useMemo, useState } from 'react'
import { ArrowRight, CheckCircle2, ImagePlus, Loader2 } from 'lucide-react'

const ROLE_COPY = {
  user: {
    title: 'User Registration',
    description: 'Register with your real contact details. Your account will stay pending until an admin approves it.',
    photoLabel: 'Profile photo',
  },
  driver: {
    title: 'Driver Registration',
    description: 'Register as a real SOS driver. Admin approval is required before you can go online and accept emergency rides.',
    photoLabel: 'License photo',
  },
  volunteer: {
    title: 'Volunteer Registration',
    description: 'Register as a volunteer responder with optional ID proof and emergency contact details.',
    photoLabel: 'ID proof photo',
  },
  admin: {
    title: 'Admin Registration',
    description: 'Create an admin account with the secure admin code. Admin accounts are auto-approved.',
    photoLabel: 'Profile photo',
  },
}

function normalizePhone(value) {
  const digits = String(value || '').replace(/[^\d]/g, '')
  if (digits.length === 12 && digits.startsWith('91')) return digits.slice(2)
  if (digits.length === 11 && digits.startsWith('0')) return digits.slice(1)
  return digits
}

function isValidPhone(value) {
  return /^[6-9]\d{9}$/.test(normalizePhone(value))
}

function isValidEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value || '').trim())
}

function buildInitialForm() {
  return {
    name: '',
    phone: '',
    email: '',
    password: '',
    confirmPassword: '',
    emergencyContact: '',
    vehicleType: '',
    licenseNumber: '',
    adminCode: '',
  }
}

export default function RegistrationForm({ role }) {
  const router = useRouter()
  const copy = ROLE_COPY[role] || ROLE_COPY.user
  const [form, setForm] = useState(buildInitialForm)
  const [fieldErrors, setFieldErrors] = useState({})
  const [photoPreview, setPhotoPreview] = useState('')
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const vehicleOptions = useMemo(() => {
    if (role === 'driver') {
      return [
        { value: '', label: 'Select vehicle type' },
        { value: 'bike', label: 'Bike' },
        { value: 'car', label: 'Car' },
      ]
    }

    if (role === 'volunteer') {
      return [
        { value: '', label: 'Select vehicle type' },
        { value: 'bike', label: 'Bike' },
        { value: 'car', label: 'Car' },
        { value: 'none', label: 'None' },
      ]
    }

    return []
  }, [role])

  const setValue = (key, value) => {
    setForm((current) => ({ ...current, [key]: value }))
    setFieldErrors((current) => {
      if (!current[key]) return current
      const nextErrors = { ...current }
      delete nextErrors[key]
      return nextErrors
    })
  }

  const handlePhotoChange = (event) => {
    const file = event.target.files?.[0]
    if (!file) {
      setPhotoPreview('')
      return
    }

    const reader = new FileReader()
    reader.onload = () => {
      setPhotoPreview(typeof reader.result === 'string' ? reader.result : '')
    }
    reader.readAsDataURL(file)
  }

  const validate = () => {
    const nextErrors = {}

    if (!form.name.trim()) nextErrors.name = 'Full name is required.'
    if (!isValidPhone(form.phone)) nextErrors.phone = 'Enter a valid 10-digit Indian mobile number.'
    if (!isValidEmail(form.email)) nextErrors.email = 'Enter a valid email address.'
    if (form.password.length < 6) nextErrors.password = 'Password must be at least 6 characters.'
    if (form.password !== form.confirmPassword) nextErrors.confirmPassword = 'Passwords do not match.'

    if (role !== 'admin' && !isValidPhone(form.emergencyContact)) {
      nextErrors.emergencyContact = 'Emergency contact must be a valid 10-digit Indian mobile number.'
    }

    if (role === 'driver' && !['bike', 'car'].includes(form.vehicleType)) {
      nextErrors.vehicleType = 'Select bike or car.'
    }

    if (role === 'volunteer' && !['bike', 'car', 'none'].includes(form.vehicleType)) {
      nextErrors.vehicleType = 'Select bike, car, or none.'
    }

    if (role === 'driver' && !form.licenseNumber.trim()) {
      nextErrors.licenseNumber = 'License number is required for drivers.'
    }

    if (role === 'admin' && !form.adminCode.trim()) {
      nextErrors.adminCode = 'Admin code is required.'
    }

    setFieldErrors(nextErrors)
    return nextErrors
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setError('')
    setSuccess('')

    const nextErrors = validate()
    if (Object.keys(nextErrors).length > 0) return

    setIsSubmitting(true)

    try {
      const photos = []
      if (photoPreview) {
        const uploadRes = await fetch('/api/uploads', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            fileDataUrl: photoPreview,
            kind: role === 'driver' ? 'driver-documents' : role === 'volunteer' ? 'volunteer-documents' : 'profiles',
          }),
        })
        const uploadData = await uploadRes.json()
        if (!uploadRes.ok) throw new Error(uploadData?.error?.message || 'Photo upload failed')
        if (uploadData?.item?.url) photos.push(uploadData.item.url)
      }

      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          role,
          name: form.name.trim(),
          phone: form.phone,
          email: form.email,
          password: form.password,
          emergencyContact: role === 'admin' ? undefined : form.emergencyContact,
          vehicleType: role === 'driver' || role === 'volunteer' ? form.vehicleType : undefined,
          licenseNumber: role === 'driver' ? form.licenseNumber.trim() : undefined,
          adminCode: role === 'admin' ? form.adminCode.trim() : undefined,
          photos,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data?.error?.message || 'Registration failed')

      const status = data?.item?.status
      const userId = data?.item?.userId
      setSuccess(
        status === 'approved'
          ? `Registration complete. Your ID is ${userId}. You can log in now.`
          : `Thanks! Your ID is ${userId}. Awaiting admin approval.`,
      )

      window.setTimeout(() => {
        const query = new URLSearchParams({
          registered: '1',
          role,
          status: String(status || 'pending'),
          userId: String(userId || ''),
        })
        router.push(`/auth/login?${query.toString()}`)
      }, 1200)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed')
    } finally {
      setIsSubmitting(false)
    }
  }

  const renderFieldError = (key) =>
    fieldErrors[key] ? <p className="text-sm text-red-200">{fieldErrors[key]}</p> : null

  return (
    <div className="min-h-screen bg-[#050505] px-4 py-8 text-white sm:px-6">
      <div className="mx-auto max-w-3xl">
        <div className="mb-8">
          <p className="text-sm uppercase tracking-[0.26em] text-white/45">RapidAid Onboarding</p>
          <h1 className="mt-3 font-syne text-4xl uppercase tracking-[0.14em] text-white">{copy.title}</h1>
          <p className="mt-3 max-w-2xl font-dm-sans leading-7 text-white/65">{copy.description}</p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="space-y-5 rounded-[32px] border border-white/10 bg-white/[0.035] p-5 shadow-[0_24px_80px_rgba(0,0,0,0.24)] backdrop-blur-xl sm:p-7"
        >
          <div className="rounded-[26px] border border-white/10 bg-black/30 p-4">
            <p className="text-xs uppercase tracking-[0.22em] text-white/42">Identity proof</p>
            <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-center">
              <label className="flex h-24 w-24 cursor-pointer items-center justify-center overflow-hidden rounded-2xl border border-dashed border-white/18 bg-white/[0.03]">
                {photoPreview ? (
                  <img src={photoPreview} alt="Document preview" className="h-full w-full object-cover" />
                ) : (
                  <div className="flex flex-col items-center gap-2 text-center text-white/55">
                    <ImagePlus className="h-5 w-5" />
                    <span className="text-xs">{copy.photoLabel}</span>
                  </div>
                )}
                <input type="file" accept="image/*" className="hidden" onChange={handlePhotoChange} />
              </label>
              <div>
                <p className="font-dm-sans text-sm text-white/78">{copy.photoLabel} (optional)</p>
                <p className="mt-1 font-dm-sans text-sm leading-6 text-white/52">
                  Upload a clear image for faster admin review. Files are stored under local uploads for now.
                </p>
              </div>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="space-y-2">
              <span className="text-sm font-medium text-white/78">Full Name</span>
              <input
                type="text"
                value={form.name}
                onChange={(event) => setValue('name', event.target.value)}
                placeholder="Enter your full name"
                className="w-full rounded-2xl border border-white/10 bg-black/40 px-4 py-3 text-white outline-none transition focus:border-white/25"
              />
              {renderFieldError('name')}
            </label>

            <label className="space-y-2">
              <span className="text-sm font-medium text-white/78">Phone Number</span>
              <input
                type="tel"
                value={form.phone}
                onChange={(event) => setValue('phone', event.target.value)}
                placeholder="10-digit Indian mobile number"
                className="w-full rounded-2xl border border-white/10 bg-black/40 px-4 py-3 text-white outline-none transition focus:border-white/25"
              />
              {renderFieldError('phone')}
            </label>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="space-y-2">
              <span className="text-sm font-medium text-white/78">Email</span>
              <input
                type="email"
                value={form.email}
                onChange={(event) => setValue('email', event.target.value)}
                placeholder="name@example.com"
                className="w-full rounded-2xl border border-white/10 bg-black/40 px-4 py-3 text-white outline-none transition focus:border-white/25"
              />
              {renderFieldError('email')}
            </label>

            {role !== 'admin' ? (
              <label className="space-y-2">
                <span className="text-sm font-medium text-white/78">Emergency Contact Phone</span>
                <input
                  type="tel"
                  value={form.emergencyContact}
                  onChange={(event) => setValue('emergencyContact', event.target.value)}
                  placeholder="Emergency contact number"
                  className="w-full rounded-2xl border border-white/10 bg-black/40 px-4 py-3 text-white outline-none transition focus:border-white/25"
                />
                {renderFieldError('emergencyContact')}
              </label>
            ) : (
              <label className="space-y-2">
                <span className="text-sm font-medium text-white/78">Admin Code</span>
                <input
                  type="text"
                  value={form.adminCode}
                  onChange={(event) => setValue('adminCode', event.target.value)}
                  placeholder="Enter the secure admin code"
                  className="w-full rounded-2xl border border-white/10 bg-black/40 px-4 py-3 text-white outline-none transition focus:border-white/25"
                />
                {renderFieldError('adminCode')}
              </label>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="space-y-2">
              <span className="text-sm font-medium text-white/78">Password</span>
              <input
                type="password"
                value={form.password}
                onChange={(event) => setValue('password', event.target.value)}
                placeholder="At least 6 characters"
                className="w-full rounded-2xl border border-white/10 bg-black/40 px-4 py-3 text-white outline-none transition focus:border-white/25"
              />
              {renderFieldError('password')}
            </label>

            <label className="space-y-2">
              <span className="text-sm font-medium text-white/78">Confirm Password</span>
              <input
                type="password"
                value={form.confirmPassword}
                onChange={(event) => setValue('confirmPassword', event.target.value)}
                placeholder="Re-enter password"
                className="w-full rounded-2xl border border-white/10 bg-black/40 px-4 py-3 text-white outline-none transition focus:border-white/25"
              />
              {renderFieldError('confirmPassword')}
            </label>
          </div>

          {(role === 'driver' || role === 'volunteer') ? (
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="space-y-2">
                <span className="text-sm font-medium text-white/78">Vehicle Type</span>
                <select
                  value={form.vehicleType}
                  onChange={(event) => setValue('vehicleType', event.target.value)}
                  className="w-full rounded-2xl border border-white/10 bg-black/40 px-4 py-3 text-white outline-none transition focus:border-white/25"
                >
                  {vehicleOptions.map((option) => (
                    <option key={option.value || 'placeholder'} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
                {renderFieldError('vehicleType')}
              </label>

              {role === 'driver' ? (
                <label className="space-y-2">
                  <span className="text-sm font-medium text-white/78">License Number</span>
                  <input
                    type="text"
                    value={form.licenseNumber}
                    onChange={(event) => setValue('licenseNumber', event.target.value)}
                    placeholder="Enter license number"
                    className="w-full rounded-2xl border border-white/10 bg-black/40 px-4 py-3 text-white outline-none transition focus:border-white/25"
                  />
                  {renderFieldError('licenseNumber')}
                </label>
              ) : (
                <div className="rounded-2xl border border-white/10 bg-white/[0.025] p-4">
                  <p className="text-sm font-medium text-white/78">Volunteer review note</p>
                  <p className="mt-2 text-sm leading-6 text-white/52">
                    Volunteers can optionally add ID proof above. Admins review the contact details, vehicle type, and any uploaded document before approval.
                  </p>
                </div>
              )}
            </div>
          ) : null}

          {error ? (
            <div className="rounded-2xl border border-red-400/25 bg-red-400/10 px-4 py-3 font-dm-sans text-sm text-red-100">
              {error}
            </div>
          ) : null}

          {success ? (
            <div className="flex items-start gap-3 rounded-2xl border border-emerald-400/20 bg-emerald-400/10 px-4 py-3 text-sm text-emerald-100">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{success}</span>
            </div>
          ) : null}

          <div className="flex flex-col gap-3 pt-2 sm:flex-row sm:items-center sm:justify-between">
            <Link href="/auth/login" className="text-sm text-white/55 transition hover:text-white">
              Back to login
            </Link>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center justify-center gap-2 rounded-2xl bg-white px-5 py-3 font-dm-sans font-semibold text-black transition hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Submitting...
                </>
              ) : (
                <>
                  Submit Registration
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
