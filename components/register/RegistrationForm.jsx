'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useMemo, useState } from 'react'
import { ArrowRight, CheckCircle2, Crosshair, FileText, ImagePlus, Loader2, MapPin } from 'lucide-react'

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
    description:
      'Register as a verified responder. Select your service category, upload the supporting documents, and wait for admin approval before you go live.',
    photoLabel: 'Volunteer ID photo',
  },
  admin: {
    title: 'Admin Registration',
    description: 'Create an admin account with the secure admin code. Admin accounts are auto-approved.',
    photoLabel: 'Profile photo',
  },
}

const VEHICLE_OPTIONS = {
  driver: [
    { value: '', label: 'Select vehicle type' },
    { value: 'bike', label: 'Bike' },
    { value: 'car', label: 'Car' },
  ],
  volunteer: [
    { value: '', label: 'Select vehicle type' },
    { value: 'bike', label: 'Bike' },
    { value: 'car', label: 'Car' },
    { value: 'none', label: 'None' },
  ],
}

const VOLUNTEER_CATEGORY_OPTIONS = [
  { value: '', label: 'Select volunteer type' },
  { value: 'nss', label: 'NSS' },
  { value: 'ncc', label: 'NCC' },
  { value: 'police', label: 'Police / Law Enforcement' },
  { value: 'doctor', label: 'Doctor' },
  { value: 'nurse', label: 'Nurse' },
  { value: 'other', label: 'Other verified responder' },
]

const BLOOD_GROUP_OPTIONS = [
  { value: '', label: 'Select blood group' },
  { value: 'a+', label: 'A+' },
  { value: 'a-', label: 'A-' },
  { value: 'b+', label: 'B+' },
  { value: 'b-', label: 'B-' },
  { value: 'ab+', label: 'AB+' },
  { value: 'ab-', label: 'AB-' },
  { value: 'o+', label: 'O+' },
  { value: 'o-', label: 'O-' },
]

const OCCUPATION_OPTIONS = [
  { value: '', label: 'Select occupation' },
  { value: 'student', label: 'Student' },
  { value: 'working_professional', label: 'Working professional' },
  { value: 'government_service', label: 'Government service' },
  { value: 'self_employed', label: 'Self-employed' },
  { value: 'homemaker', label: 'Homemaker' },
  { value: 'retired', label: 'Retired' },
  { value: 'other', label: 'Other' },
]

const DOCTOR_SPECIALIZATION_OPTIONS = [
  { value: '', label: 'Select specialization' },
  { value: 'general_medicine', label: 'General Medicine' },
  { value: 'emergency_medicine', label: 'Emergency Medicine' },
  { value: 'cardiology', label: 'Cardiology' },
  { value: 'orthopedics', label: 'Orthopedics' },
  { value: 'gynecology', label: 'Gynecology' },
  { value: 'pediatrics', label: 'Pediatrics' },
  { value: 'surgery', label: 'Surgery' },
  { value: 'anesthesiology', label: 'Anesthesiology' },
  { value: 'other', label: 'Other' },
]

const VOLUNTEER_CATEGORY_META = {
  nss: {
    qualificationLabel: 'NSS qualification / program',
    credentialLabel: 'NSS enrollment or certificate number',
    organizationLabel: 'College / unit name',
    documentLabel: 'NSS certificate / ID proof',
  },
  ncc: {
    qualificationLabel: 'NCC qualification / rank',
    credentialLabel: 'NCC enrollment or cadet number',
    organizationLabel: 'Battalion / unit name',
    documentLabel: 'NCC certificate / ID proof',
  },
  police: {
    qualificationLabel: 'Police qualification / rank',
    credentialLabel: 'Badge / service number',
    organizationLabel: 'Station / department name',
    documentLabel: 'Police ID / service proof',
  },
  doctor: {
    qualificationLabel: 'Medical degree',
    credentialLabel: 'Medical council registration number',
    organizationLabel: 'Hospital / clinic name',
    documentLabel: 'Degree / registration proof',
  },
  nurse: {
    qualificationLabel: 'Nursing qualification',
    credentialLabel: 'Nursing council registration number',
    organizationLabel: 'Hospital / clinic name',
    documentLabel: 'Degree / nursing license proof',
  },
  other: {
    qualificationLabel: 'Primary qualification / training',
    credentialLabel: 'Credential / membership number',
    organizationLabel: 'Organization / workplace',
    documentLabel: 'Supporting ID / training proof',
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

function isValidPostalCode(value) {
  return /^\d{6}$/.test(String(value || '').trim())
}

function normalizeVehicleNumber(value) {
  return String(value || '')
    .trim()
    .toUpperCase()
    .replace(/\s+/g, ' ')
}

function isValidVehicleNumber(value) {
  return /^[A-Z0-9 -]{6,16}$/.test(normalizeVehicleNumber(value))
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
    vehicleNumber: '',
    licenseNumber: '',
    adminCode: '',
    volunteerCategory: '',
    specialization: '',
    qualificationTitle: '',
    credentialNumber: '',
    idNumber: '',
    organizationName: '',
    addressLine1: '',
    addressLine2: '',
    city: '',
    state: '',
    postalCode: '',
    bloodGroup: '',
    occupation: '',
    currentLat: '',
    currentLng: '',
    locationLabel: '',
  }
}

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '')
    reader.onerror = () => reject(new Error(`Failed to read ${file.name}`))
    reader.readAsDataURL(file)
  })
}

function formatOptionLabel(value) {
  return String(value || '')
    .split('_')
    .filter(Boolean)
    .map((segment) => segment.charAt(0).toUpperCase() + segment.slice(1))
    .join(' ')
}

function InputField({ label, error, children }) {
  return (
    <label className="space-y-2">
      <span className="text-sm font-medium text-white/78">{label}</span>
      {children}
      {error ? <p className="text-sm text-red-200">{error}</p> : null}
    </label>
  )
}

export default function RegistrationForm({ role }) {
  const router = useRouter()
  const copy = ROLE_COPY[role] || ROLE_COPY.user
  const requiresLiveLocation = role === 'driver' || role === 'volunteer'
  const [form, setForm] = useState(buildInitialForm)
  const [fieldErrors, setFieldErrors] = useState({})
  const [photoPreview, setPhotoPreview] = useState('')
  const [documentPreviews, setDocumentPreviews] = useState([])
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isLocating, setIsLocating] = useState(false)
  const [showLocationModal, setShowLocationModal] = useState(role === 'driver' || role === 'volunteer')
  const [locationPermissionState, setLocationPermissionState] = useState('idle')

  const vehicleOptions = useMemo(() => VEHICLE_OPTIONS[role] || [], [role])
  const volunteerMeta = useMemo(
    () => VOLUNTEER_CATEGORY_META[form.volunteerCategory] || VOLUNTEER_CATEGORY_META.other,
    [form.volunteerCategory],
  )

  const setValue = (key, value) => {
    setForm((current) => ({ ...current, [key]: value }))
    setFieldErrors((current) => {
      if (!current[key]) return current
      const nextErrors = { ...current }
      delete nextErrors[key]
      return nextErrors
    })
  }

  const handlePhotoChange = async (event) => {
    const file = event.target.files?.[0]
    if (!file) {
      setPhotoPreview('')
      return
    }

    try {
      const fileDataUrl = await readFileAsDataUrl(file)
      setPhotoPreview(fileDataUrl)
    } catch (fileError) {
      setError(fileError instanceof Error ? fileError.message : 'Failed to load image')
    }
  }

  const handleVolunteerDocumentChange = async (event) => {
    const files = Array.from(event.target.files || []).slice(0, 6)
    if (files.length === 0) {
      setDocumentPreviews([])
      return
    }

    try {
      const loadedFiles = await Promise.all(
        files.map(async (file) => ({
          id: `${file.name}-${file.size}-${file.lastModified}`,
          name: file.name,
          dataUrl: await readFileAsDataUrl(file),
        })),
      )
      setDocumentPreviews(loadedFiles)
      setFieldErrors((current) => {
        if (!current.volunteerDocuments) return current
        const nextErrors = { ...current }
        delete nextErrors.volunteerDocuments
        return nextErrors
      })
    } catch (fileError) {
      setError(fileError instanceof Error ? fileError.message : 'Failed to load volunteer documents')
    }
  }

  const captureCurrentLocation = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setLocationPermissionState('unsupported')
      setFieldErrors((current) => ({
        ...current,
        currentLocation: 'Location services are not available in this browser.',
      }))
      return
    }

    setIsLocating(true)
    setLocationPermissionState('pending')
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const latitude = position.coords.latitude.toFixed(6)
        const longitude = position.coords.longitude.toFixed(6)
        setForm((current) => ({
          ...current,
          currentLat: latitude,
          currentLng: longitude,
          locationLabel: `${latitude}, ${longitude}`,
        }))
        setFieldErrors((current) => {
          const nextErrors = { ...current }
          delete nextErrors.currentLocation
          return nextErrors
        })
        setLocationPermissionState('granted')
        setShowLocationModal(false)
        setIsLocating(false)
      },
      () => {
        setLocationPermissionState('denied')
        setFieldErrors((current) => ({
          ...current,
          currentLocation:
            role === 'driver'
              ? 'Location permission is required for drivers. Please allow it and retry.'
              : 'Location permission is required for volunteers. Please allow it and retry.',
        }))
        setIsLocating(false)
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 },
    )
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

    if (role === 'driver' && !isValidVehicleNumber(form.vehicleNumber)) {
      nextErrors.vehicleNumber = 'Enter a valid vehicle number using letters and digits.'
    }

    if (role === 'driver' && (!form.currentLat || !form.currentLng)) {
      nextErrors.currentLocation = 'Capture your current location before registering as a driver.'
    }

    if (role === 'admin' && !form.adminCode.trim()) {
      nextErrors.adminCode = 'Admin code is required.'
    }

    if (role === 'volunteer') {
      if (!VOLUNTEER_CATEGORY_OPTIONS.some((option) => option.value === form.volunteerCategory && option.value)) {
        nextErrors.volunteerCategory = 'Select the volunteer service category.'
      }
      if (!form.qualificationTitle.trim()) {
        nextErrors.qualificationTitle = `${volunteerMeta.qualificationLabel} is required.`
      }
      if (!form.credentialNumber.trim()) {
        nextErrors.credentialNumber = `${volunteerMeta.credentialLabel} is required.`
      }
      if (!form.idNumber.trim()) {
        nextErrors.idNumber = 'ID number is required.'
      }
      if (!form.organizationName.trim()) {
        nextErrors.organizationName = `${volunteerMeta.organizationLabel} is required.`
      }
      if (form.volunteerCategory === 'doctor' && !form.specialization) {
        nextErrors.specialization = 'Select the doctor specialization.'
      }
      if (!form.addressLine1.trim()) nextErrors.addressLine1 = 'Address is required.'
      if (!form.city.trim()) nextErrors.city = 'City is required.'
      if (!form.state.trim()) nextErrors.state = 'State is required.'
      if (!isValidPostalCode(form.postalCode)) nextErrors.postalCode = 'Enter a valid 6-digit postal code.'
      if (!BLOOD_GROUP_OPTIONS.some((option) => option.value === form.bloodGroup && option.value)) {
        nextErrors.bloodGroup = 'Select the blood group.'
      }
      if (!OCCUPATION_OPTIONS.some((option) => option.value === form.occupation && option.value)) {
        nextErrors.occupation = 'Select the occupation.'
      }
      if (!form.currentLat || !form.currentLng) {
        nextErrors.currentLocation = 'Capture your current location before registering.'
      }
      if (documentPreviews.length === 0) {
        nextErrors.volunteerDocuments = `Upload the ${volunteerMeta.documentLabel.toLowerCase()}.`
      }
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

      let volunteerDocumentUrls = []
      if (role === 'volunteer' && documentPreviews.length > 0) {
        volunteerDocumentUrls = await Promise.all(
          documentPreviews.map(async (documentItem) => {
            const uploadRes = await fetch('/api/uploads', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                fileDataUrl: documentItem.dataUrl,
                kind: 'volunteer-documents',
              }),
            })
            const uploadData = await uploadRes.json()
            if (!uploadRes.ok) throw new Error(uploadData?.error?.message || 'Volunteer document upload failed')
            return uploadData?.item?.url
          }),
        )
        volunteerDocumentUrls = volunteerDocumentUrls.filter(Boolean)
        photos.push(...volunteerDocumentUrls)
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
          vehicleNumber: role === 'driver' ? normalizeVehicleNumber(form.vehicleNumber) : undefined,
          licenseNumber: role === 'driver' ? form.licenseNumber.trim() : undefined,
          currentLat: role === 'driver' ? Number(form.currentLat) : undefined,
          currentLng: role === 'driver' ? Number(form.currentLng) : undefined,
          adminCode: role === 'admin' ? form.adminCode.trim() : undefined,
          photos,
          volunteerProfile:
            role === 'volunteer'
              ? {
                  category: form.volunteerCategory,
                  specialization: form.specialization || undefined,
                  qualificationTitle: form.qualificationTitle.trim(),
                  credentialNumber: form.credentialNumber.trim(),
                  idNumber: form.idNumber.trim(),
                  organizationName: form.organizationName.trim(),
                  addressLine1: form.addressLine1.trim(),
                  addressLine2: form.addressLine2.trim() || undefined,
                  city: form.city.trim(),
                  state: form.state.trim(),
                  postalCode: form.postalCode.trim(),
                  latitude: Number(form.currentLat),
                  longitude: Number(form.currentLng),
                  bloodGroup: form.bloodGroup,
                  occupation: form.occupation,
                  documentUrls: volunteerDocumentUrls,
                }
              : undefined,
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

  return (
    <div className="min-h-screen bg-[#050505] px-4 py-8 text-white sm:px-6">
      {requiresLiveLocation && showLocationModal ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 px-4">
          <div className="w-full max-w-lg rounded-[28px] border border-white/12 bg-[#090909] p-6 shadow-[0_32px_120px_rgba(0,0,0,0.45)]">
            <p className="text-xs uppercase tracking-[0.24em] text-white/45">Location required</p>
            <h2 className="mt-3 font-syne text-2xl uppercase tracking-[0.12em] text-white">
              Allow precise location access
            </h2>
            <p className="mt-3 text-sm leading-7 text-white/65">
              {role === 'driver'
                ? 'RapidAid needs your exact live driver location before registration so admin approval, nearby SOS matching, and the map all stay accurate.'
                : 'RapidAid needs your exact live volunteer location before registration so admin approval, area verification, and incident matching stay accurate.'}
            </p>

            {fieldErrors.currentLocation ? (
              <div className="mt-4 rounded-2xl border border-red-400/25 bg-red-400/10 px-4 py-3 text-sm text-red-100">
                {fieldErrors.currentLocation}
              </div>
            ) : null}

            {form.locationLabel ? (
              <div className="mt-4 rounded-2xl border border-emerald-400/25 bg-emerald-400/10 px-4 py-3 text-sm text-emerald-100">
                Location captured: {form.locationLabel}
              </div>
            ) : null}

            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              <button
                type="button"
                onClick={captureCurrentLocation}
                disabled={isLocating}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-2xl bg-white px-5 py-3 font-semibold text-black transition hover:bg-red-100 disabled:opacity-60"
              >
                {isLocating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Crosshair className="h-4 w-4" />}
                {isLocating ? 'Requesting location...' : 'Allow location access'}
              </button>
              <button
                type="button"
                onClick={() => setShowLocationModal(false)}
                className="rounded-2xl border border-white/15 bg-white/[0.04] px-5 py-3 text-white/80 transition hover:bg-white/[0.08]"
              >
                I will retry from the form
              </button>
            </div>

            <p className="mt-4 text-xs leading-6 text-white/45">
              {locationPermissionState === 'denied'
                ? 'Location permission is required. Please allow it in your browser prompt or site settings and retry.'
                : 'We only use this to verify your service area and power live SOS maps.'}
            </p>
          </div>
        </div>
      ) : null}

      <div className="mx-auto max-w-4xl">
        <div className="mb-8">
          <p className="text-sm uppercase tracking-[0.26em] text-white/45">RapidAid Onboarding</p>
          <h1 className="mt-3 font-syne text-4xl uppercase tracking-[0.14em] text-white">{copy.title}</h1>
          <p className="mt-3 max-w-3xl font-dm-sans leading-7 text-white/65">{copy.description}</p>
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
                  Upload a clear image for faster admin review. Files are stored in local uploads right now.
                </p>
              </div>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <InputField label="Full Name" error={fieldErrors.name}>
              <input
                type="text"
                value={form.name}
                onChange={(event) => setValue('name', event.target.value)}
                placeholder="Enter your full name"
                className="w-full rounded-2xl border border-white/10 bg-black/40 px-4 py-3 text-white outline-none transition focus:border-white/25"
              />
            </InputField>

            <InputField label="Phone Number" error={fieldErrors.phone}>
              <input
                type="tel"
                value={form.phone}
                onChange={(event) => setValue('phone', event.target.value)}
                placeholder="10-digit Indian mobile number"
                className="w-full rounded-2xl border border-white/10 bg-black/40 px-4 py-3 text-white outline-none transition focus:border-white/25"
              />
            </InputField>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <InputField label="Email" error={fieldErrors.email}>
              <input
                type="email"
                value={form.email}
                onChange={(event) => setValue('email', event.target.value)}
                placeholder="name@example.com"
                className="w-full rounded-2xl border border-white/10 bg-black/40 px-4 py-3 text-white outline-none transition focus:border-white/25"
              />
            </InputField>

            {role !== 'admin' ? (
              <InputField label="Emergency Contact Phone" error={fieldErrors.emergencyContact}>
                <input
                  type="tel"
                  value={form.emergencyContact}
                  onChange={(event) => setValue('emergencyContact', event.target.value)}
                  placeholder="Emergency contact number"
                  className="w-full rounded-2xl border border-white/10 bg-black/40 px-4 py-3 text-white outline-none transition focus:border-white/25"
                />
              </InputField>
            ) : (
              <InputField label="Admin Code" error={fieldErrors.adminCode}>
                <input
                  type="text"
                  value={form.adminCode}
                  onChange={(event) => setValue('adminCode', event.target.value)}
                  placeholder="Enter the secure admin code"
                  className="w-full rounded-2xl border border-white/10 bg-black/40 px-4 py-3 text-white outline-none transition focus:border-white/25"
                />
              </InputField>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <InputField label="Password" error={fieldErrors.password}>
              <input
                type="password"
                value={form.password}
                onChange={(event) => setValue('password', event.target.value)}
                placeholder="At least 6 characters"
                className="w-full rounded-2xl border border-white/10 bg-black/40 px-4 py-3 text-white outline-none transition focus:border-white/25"
              />
            </InputField>

            <InputField label="Confirm Password" error={fieldErrors.confirmPassword}>
              <input
                type="password"
                value={form.confirmPassword}
                onChange={(event) => setValue('confirmPassword', event.target.value)}
                placeholder="Re-enter password"
                className="w-full rounded-2xl border border-white/10 bg-black/40 px-4 py-3 text-white outline-none transition focus:border-white/25"
              />
            </InputField>
          </div>

          {(role === 'driver' || role === 'volunteer') ? (
            <div className="grid gap-4 sm:grid-cols-2">
              <InputField label="Vehicle Type" error={fieldErrors.vehicleType}>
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
              </InputField>

              {role === 'driver' ? (
                <>
                  <InputField label="Vehicle Number" error={fieldErrors.vehicleNumber}>
                    <input
                      type="text"
                      value={form.vehicleNumber}
                      onChange={(event) => setValue('vehicleNumber', normalizeVehicleNumber(event.target.value))}
                      placeholder="TN 01 AB 1234"
                      className="w-full rounded-2xl border border-white/10 bg-black/40 px-4 py-3 text-white outline-none transition focus:border-white/25"
                    />
                  </InputField>
                  <InputField label="License Number" error={fieldErrors.licenseNumber}>
                    <input
                      type="text"
                      value={form.licenseNumber}
                      onChange={(event) => setValue('licenseNumber', event.target.value)}
                      placeholder="Enter license number"
                      className="w-full rounded-2xl border border-white/10 bg-black/40 px-4 py-3 text-white outline-none transition focus:border-white/25"
                    />
                  </InputField>
                  <div className="rounded-2xl border border-white/10 bg-white/[0.025] p-4 sm:col-span-2">
                    <p className="text-sm font-medium text-white/78">Driver live location</p>
                    <p className="mt-2 text-sm leading-6 text-white/55">
                      Driver signup needs your exact live location for admin verification and nearby emergency dispatch.
                    </p>
                    <button
                      type="button"
                      onClick={captureCurrentLocation}
                      disabled={isLocating}
                      className="mt-3 inline-flex items-center gap-2 rounded-2xl border border-white/15 bg-white/[0.04] px-4 py-2 text-sm text-white transition hover:bg-white/[0.08] disabled:opacity-60"
                    >
                      {isLocating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Crosshair className="h-4 w-4" />}
                      {isLocating ? 'Capturing location...' : form.locationLabel ? 'Refresh live location' : 'Use current location'}
                    </button>
                    <p className="mt-3 text-sm text-white/58">
                      {form.locationLabel ? (
                        <span className="inline-flex items-center gap-2 text-emerald-200">
                          <MapPin className="h-4 w-4" />
                          {form.locationLabel}
                        </span>
                      ) : (
                        'Allow browser location access to continue with driver approval.'
                      )}
                    </p>
                    {fieldErrors.currentLocation ? (
                      <p className="mt-2 text-sm text-red-200">{fieldErrors.currentLocation}</p>
                    ) : null}
                  </div>
                </>
              ) : (
                <div className="rounded-2xl border border-white/10 bg-white/[0.025] p-4">
                  <p className="text-sm font-medium text-white/78">Volunteer review flow</p>
                  <p className="mt-2 text-sm leading-6 text-white/52">
                    Volunteers stay pending until the admin reviews the selected service type, uploaded documents, ID number,
                    address, emergency contact, and location.
                  </p>
                </div>
              )}
            </div>
          ) : null}

          {role === 'volunteer' ? (
            <div className="space-y-5 rounded-[26px] border border-white/10 bg-black/30 p-4 sm:p-5">
              <div>
                <p className="text-xs uppercase tracking-[0.22em] text-white/42">Volunteer profile</p>
                <p className="mt-2 text-sm text-white/58">
                  Select from the available responder options so the admin sees a complete structured volunteer profile.
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <InputField label="Volunteer Category" error={fieldErrors.volunteerCategory}>
                  <select
                    value={form.volunteerCategory}
                    onChange={(event) => {
                      setValue('volunteerCategory', event.target.value)
                      if (event.target.value !== 'doctor' && form.specialization) {
                        setValue('specialization', '')
                      }
                    }}
                    className="w-full rounded-2xl border border-white/10 bg-black/40 px-4 py-3 text-white outline-none transition focus:border-white/25"
                  >
                    {VOLUNTEER_CATEGORY_OPTIONS.map((option) => (
                      <option key={option.value || 'placeholder'} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </InputField>

                <InputField label="Occupation" error={fieldErrors.occupation}>
                  <select
                    value={form.occupation}
                    onChange={(event) => setValue('occupation', event.target.value)}
                    className="w-full rounded-2xl border border-white/10 bg-black/40 px-4 py-3 text-white outline-none transition focus:border-white/25"
                  >
                    {OCCUPATION_OPTIONS.map((option) => (
                      <option key={option.value || 'placeholder'} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </InputField>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <InputField label={volunteerMeta.qualificationLabel} error={fieldErrors.qualificationTitle}>
                  <input
                    type="text"
                    value={form.qualificationTitle}
                    onChange={(event) => setValue('qualificationTitle', event.target.value)}
                    placeholder={volunteerMeta.qualificationLabel}
                    className="w-full rounded-2xl border border-white/10 bg-black/40 px-4 py-3 text-white outline-none transition focus:border-white/25"
                  />
                </InputField>

                <InputField label={volunteerMeta.credentialLabel} error={fieldErrors.credentialNumber}>
                  <input
                    type="text"
                    value={form.credentialNumber}
                    onChange={(event) => setValue('credentialNumber', event.target.value)}
                    placeholder={volunteerMeta.credentialLabel}
                    className="w-full rounded-2xl border border-white/10 bg-black/40 px-4 py-3 text-white outline-none transition focus:border-white/25"
                  />
                </InputField>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <InputField label="Government / Institute ID Number" error={fieldErrors.idNumber}>
                  <input
                    type="text"
                    value={form.idNumber}
                    onChange={(event) => setValue('idNumber', event.target.value)}
                    placeholder="Aadhaar / staff ID / cadet ID / license-linked ID"
                    className="w-full rounded-2xl border border-white/10 bg-black/40 px-4 py-3 text-white outline-none transition focus:border-white/25"
                  />
                </InputField>

                <InputField label={volunteerMeta.organizationLabel} error={fieldErrors.organizationName}>
                  <input
                    type="text"
                    value={form.organizationName}
                    onChange={(event) => setValue('organizationName', event.target.value)}
                    placeholder={volunteerMeta.organizationLabel}
                    className="w-full rounded-2xl border border-white/10 bg-black/40 px-4 py-3 text-white outline-none transition focus:border-white/25"
                  />
                </InputField>
              </div>

              {form.volunteerCategory === 'doctor' ? (
                <InputField label="Doctor Specialization" error={fieldErrors.specialization}>
                  <select
                    value={form.specialization}
                    onChange={(event) => setValue('specialization', event.target.value)}
                    className="w-full rounded-2xl border border-white/10 bg-black/40 px-4 py-3 text-white outline-none transition focus:border-white/25"
                  >
                    {DOCTOR_SPECIALIZATION_OPTIONS.map((option) => (
                      <option key={option.value || 'placeholder'} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </InputField>
              ) : null}

              <div className="grid gap-4 sm:grid-cols-2">
                <InputField label="Blood Group" error={fieldErrors.bloodGroup}>
                  <select
                    value={form.bloodGroup}
                    onChange={(event) => setValue('bloodGroup', event.target.value)}
                    className="w-full rounded-2xl border border-white/10 bg-black/40 px-4 py-3 text-white outline-none transition focus:border-white/25"
                  >
                    {BLOOD_GROUP_OPTIONS.map((option) => (
                      <option key={option.value || 'placeholder'} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </InputField>

                <div className="rounded-2xl border border-white/10 bg-white/[0.025] p-4">
                  <p className="text-sm font-medium text-white/78">Live location</p>
                  <button
                    type="button"
                    onClick={captureCurrentLocation}
                    disabled={isLocating}
                    className="mt-3 inline-flex items-center gap-2 rounded-2xl border border-white/15 bg-white/[0.04] px-4 py-2 text-sm text-white transition hover:bg-white/[0.08] disabled:opacity-60"
                  >
                    {isLocating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Crosshair className="h-4 w-4" />}
                    {isLocating ? 'Capturing location...' : 'Use current location'}
                  </button>
                  <p className="mt-3 text-sm text-white/58">
                    {form.locationLabel ? (
                      <span className="inline-flex items-center gap-2 text-emerald-200">
                        <MapPin className="h-4 w-4" />
                        {form.locationLabel}
                      </span>
                    ) : (
                      'Add your current location so the admin can verify your area coverage.'
                    )}
                  </p>
                  {fieldErrors.currentLocation ? <p className="mt-2 text-sm text-red-200">{fieldErrors.currentLocation}</p> : null}
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <InputField label="Address line 1" error={fieldErrors.addressLine1}>
                  <input
                    type="text"
                    value={form.addressLine1}
                    onChange={(event) => setValue('addressLine1', event.target.value)}
                    placeholder="House / street / locality"
                    className="w-full rounded-2xl border border-white/10 bg-black/40 px-4 py-3 text-white outline-none transition focus:border-white/25"
                  />
                </InputField>

                <InputField label="Address line 2 (optional)">
                  <input
                    type="text"
                    value={form.addressLine2}
                    onChange={(event) => setValue('addressLine2', event.target.value)}
                    placeholder="Landmark / apartment / area"
                    className="w-full rounded-2xl border border-white/10 bg-black/40 px-4 py-3 text-white outline-none transition focus:border-white/25"
                  />
                </InputField>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <InputField label="City" error={fieldErrors.city}>
                  <input
                    type="text"
                    value={form.city}
                    onChange={(event) => setValue('city', event.target.value)}
                    placeholder="City"
                    className="w-full rounded-2xl border border-white/10 bg-black/40 px-4 py-3 text-white outline-none transition focus:border-white/25"
                  />
                </InputField>

                <InputField label="State" error={fieldErrors.state}>
                  <input
                    type="text"
                    value={form.state}
                    onChange={(event) => setValue('state', event.target.value)}
                    placeholder="State"
                    className="w-full rounded-2xl border border-white/10 bg-black/40 px-4 py-3 text-white outline-none transition focus:border-white/25"
                  />
                </InputField>

                <InputField label="Postal Code" error={fieldErrors.postalCode}>
                  <input
                    type="text"
                    value={form.postalCode}
                    onChange={(event) => setValue('postalCode', event.target.value)}
                    placeholder="6-digit PIN code"
                    className="w-full rounded-2xl border border-white/10 bg-black/40 px-4 py-3 text-white outline-none transition focus:border-white/25"
                  />
                </InputField>
              </div>

              <div className="rounded-2xl border border-white/10 bg-white/[0.025] p-4">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <p className="text-sm font-medium text-white/78">Supporting documents</p>
                    <p className="mt-1 text-sm leading-6 text-white/52">
                      Upload the {volunteerMeta.documentLabel.toLowerCase()} so the admin can approve your volunteer request.
                    </p>
                    {fieldErrors.volunteerDocuments ? (
                      <p className="mt-2 text-sm text-red-200">{fieldErrors.volunteerDocuments}</p>
                    ) : null}
                  </div>
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-2xl border border-dashed border-white/20 bg-black/30 px-4 py-3 text-sm text-white/72 transition hover:bg-white/[0.05]">
                    <FileText className="h-4 w-4" />
                    Upload documents
                    <input type="file" accept="image/*" multiple className="hidden" onChange={handleVolunteerDocumentChange} />
                  </label>
                </div>
                {documentPreviews.length > 0 ? (
                  <div className="mt-4 grid gap-3 sm:grid-cols-3">
                    {documentPreviews.map((documentItem) => (
                      <div key={documentItem.id} className="overflow-hidden rounded-2xl border border-white/10 bg-black/40">
                        <img src={documentItem.dataUrl} alt={documentItem.name} className="h-28 w-full object-cover" />
                        <div className="p-3">
                          <p className="truncate text-sm text-white/72">{documentItem.name}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : null}
              </div>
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

          {role === 'volunteer' ? (
            <p className="text-xs leading-6 text-white/45">
              Passwords are stored securely and are never shown back to admins. Admins can review every other volunteer field,
              document, emergency contact, location, and approval status.
            </p>
          ) : null}
        </form>
      </div>
    </div>
  )
}
