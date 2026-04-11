import { NextRequest, NextResponse } from 'next/server'
import { connectDb } from '@/lib/server/db'
import { User } from '@/lib/server/models/User'
import {
  buildUserId,
  generateVolunteerCode,
  getApprovalFlags,
  getInitialStatus,
  isValidEmail,
  isValidIndianPhone,
  isValidVehicleNumber,
  normalizeVehicleNumber,
  normalizeIndianPhone,
  normalizeRoleInput,
} from '@/lib/server/users'

const ADMIN_REGISTRATION_CODE = process.env.ADMIN_REGISTRATION_CODE?.trim() || ''
const VOLUNTEER_CATEGORIES = ['nss', 'ncc', 'police', 'doctor', 'nurse', 'other']
const VOLUNTEER_OCCUPATIONS = [
  'student',
  'working_professional',
  'government_service',
  'self_employed',
  'homemaker',
  'retired',
  'other',
]
const BLOOD_GROUPS = ['a+', 'a-', 'b+', 'b-', 'ab+', 'ab-', 'o+', 'o-']

function normalizeText(value: unknown) {
  return String(value || '').trim()
}

function normalizeOptionalText(value: unknown) {
  const normalized = normalizeText(value)
  return normalized || undefined
}

function normalizeNumber(value: unknown) {
  if (value === null || value === undefined || value === '') return undefined
  const numeric = Number(value)
  return Number.isFinite(numeric) ? numeric : undefined
}

async function resolveUniqueVolunteerCode() {
  for (let attempt = 0; attempt < 12; attempt += 1) {
    const candidate = generateVolunteerCode()
    const exists = await User.exists({ volunteerCode: candidate })
    if (!exists) return candidate
  }

  throw new Error('Unable to generate a unique volunteer code right now.')
}

export async function POST(req: NextRequest) {
  try {
    await connectDb()
    const body = await req.json()
    const email = String(body?.email || '').trim().toLowerCase()
    const password = String(body?.password || '')
    const role = normalizeRoleInput(body?.role)
    const name = String(body?.name || '').trim()
    const phone = normalizeIndianPhone(body?.phone)
    const vehicleType = String(body?.vehicleType || '').trim().toLowerCase()
    const vehicleNumber = normalizeVehicleNumber(body?.vehicleNumber)
    const licenseNumber = String(body?.licenseNumber || '').trim()
    const emergencyContact = normalizeIndianPhone(body?.emergencyContact)
    const adminCode = String(body?.adminCode || '').trim()
    const incomingPhotos = Array.isArray(body?.photos) ? body.photos : []
    const photos = incomingPhotos.filter((photo: unknown) => typeof photo === 'string' && photo.trim())
    const incomingVolunteerProfile =
      body?.volunteerProfile && typeof body.volunteerProfile === 'object' ? body.volunteerProfile : null
    const currentLat = normalizeNumber(body?.currentLat)
    const currentLng = normalizeNumber(body?.currentLng)
    const status = getInitialStatus(role)
    const { approved, approvalStatus } = getApprovalFlags(status)
    const volunteerProfile =
      role === 'Volunteer'
        ? {
            category: normalizeText(incomingVolunteerProfile?.category).toLowerCase(),
            specialization: normalizeOptionalText(incomingVolunteerProfile?.specialization),
            qualificationTitle: normalizeOptionalText(incomingVolunteerProfile?.qualificationTitle),
            credentialNumber: normalizeOptionalText(incomingVolunteerProfile?.credentialNumber),
            idNumber: normalizeOptionalText(incomingVolunteerProfile?.idNumber),
            organizationName: normalizeOptionalText(incomingVolunteerProfile?.organizationName),
            addressLine1: normalizeOptionalText(incomingVolunteerProfile?.addressLine1),
            addressLine2: normalizeOptionalText(incomingVolunteerProfile?.addressLine2),
            city: normalizeOptionalText(incomingVolunteerProfile?.city),
            state: normalizeOptionalText(incomingVolunteerProfile?.state),
            postalCode: normalizeOptionalText(incomingVolunteerProfile?.postalCode),
            latitude: normalizeNumber(incomingVolunteerProfile?.latitude),
            longitude: normalizeNumber(incomingVolunteerProfile?.longitude),
            bloodGroup: normalizeText(incomingVolunteerProfile?.bloodGroup).toLowerCase(),
            occupation: normalizeText(incomingVolunteerProfile?.occupation).toLowerCase(),
            documentUrls: Array.isArray(incomingVolunteerProfile?.documentUrls)
              ? incomingVolunteerProfile.documentUrls.filter((url: unknown) => typeof url === 'string' && url.trim())
              : [],
            submittedAt: new Date(),
          }
        : undefined

    if (!email || !password || !name || !phone) {
      return NextResponse.json(
        { error: { code: 'BAD_REQUEST', message: 'name, phone, email, and password are required.' } },
        { status: 400 },
      )
    }
    if (password.length < 6) {
      return NextResponse.json(
        { error: { code: 'BAD_REQUEST', message: 'password must be at least 6 characters.' } },
        { status: 400 },
      )
    }
    if (!isValidEmail(email)) {
      return NextResponse.json(
        { error: { code: 'BAD_REQUEST', message: 'email must be valid.' } },
        { status: 400 },
      )
    }
    if (!isValidIndianPhone(phone)) {
      return NextResponse.json(
        { error: { code: 'BAD_REQUEST', message: 'phone must be a valid 10-digit Indian mobile number.' } },
        { status: 400 },
      )
    }
    if (role !== 'Admin' && !isValidIndianPhone(emergencyContact)) {
      return NextResponse.json(
        { error: { code: 'BAD_REQUEST', message: 'emergency contact must be a valid 10-digit Indian mobile number.' } },
        { status: 400 },
      )
    }
    if (role === 'Driver' && !['bike', 'car'].includes(vehicleType)) {
      return NextResponse.json(
        { error: { code: 'BAD_REQUEST', message: 'driver vehicle type must be bike or car.' } },
        { status: 400 },
      )
    }
    if (role === 'Driver' && !licenseNumber) {
      return NextResponse.json(
        { error: { code: 'BAD_REQUEST', message: 'license number is required for drivers.' } },
        { status: 400 },
      )
    }
    if (role === 'Driver' && !isValidVehicleNumber(vehicleNumber)) {
      return NextResponse.json(
        { error: { code: 'BAD_REQUEST', message: 'vehicle number must be 6-16 characters using letters and digits.' } },
        { status: 400 },
      )
    }
    if (role === 'Driver' && (typeof currentLat !== 'number' || typeof currentLng !== 'number')) {
      return NextResponse.json(
        { error: { code: 'BAD_REQUEST', message: 'Capture your live location before registering as a driver.' } },
        { status: 400 },
      )
    }
    if (role === 'Volunteer' && vehicleType && !['bike', 'car', 'none'].includes(vehicleType)) {
      return NextResponse.json(
        { error: { code: 'BAD_REQUEST', message: 'volunteer vehicle type must be bike, car, or none.' } },
        { status: 400 },
      )
    }
    if (role === 'Volunteer') {
      if (!volunteerProfile || !VOLUNTEER_CATEGORIES.includes(volunteerProfile.category)) {
        return NextResponse.json(
          { error: { code: 'BAD_REQUEST', message: 'Select a valid volunteer category.' } },
          { status: 400 },
        )
      }
      if (!volunteerProfile.qualificationTitle) {
        return NextResponse.json(
          { error: { code: 'BAD_REQUEST', message: 'Volunteer qualification or degree is required.' } },
          { status: 400 },
        )
      }
      if (!volunteerProfile.credentialNumber) {
        return NextResponse.json(
          { error: { code: 'BAD_REQUEST', message: 'Volunteer credential or registration number is required.' } },
          { status: 400 },
        )
      }
      if (!volunteerProfile.idNumber) {
        return NextResponse.json(
          { error: { code: 'BAD_REQUEST', message: 'Volunteer ID number is required.' } },
          { status: 400 },
        )
      }
      if (!volunteerProfile.addressLine1 || !volunteerProfile.city || !volunteerProfile.state || !volunteerProfile.postalCode) {
        return NextResponse.json(
          { error: { code: 'BAD_REQUEST', message: 'Volunteer address, city, state, and postal code are required.' } },
          { status: 400 },
        )
      }
      if (!VOLUNTEER_OCCUPATIONS.includes(volunteerProfile.occupation)) {
        return NextResponse.json(
          { error: { code: 'BAD_REQUEST', message: 'Select a valid volunteer occupation.' } },
          { status: 400 },
        )
      }
      if (!BLOOD_GROUPS.includes(volunteerProfile.bloodGroup)) {
        return NextResponse.json(
          { error: { code: 'BAD_REQUEST', message: 'Select a valid blood group.' } },
          { status: 400 },
        )
      }
      if (volunteerProfile.category === 'doctor' && !volunteerProfile.specialization) {
        return NextResponse.json(
          { error: { code: 'BAD_REQUEST', message: 'Doctor specialization is required.' } },
          { status: 400 },
        )
      }
      if (!volunteerProfile.organizationName) {
        return NextResponse.json(
          { error: { code: 'BAD_REQUEST', message: 'Organization, institution, or workplace is required.' } },
          { status: 400 },
        )
      }
      if (volunteerProfile.documentUrls.length === 0) {
        return NextResponse.json(
          { error: { code: 'BAD_REQUEST', message: 'Upload the supporting volunteer documents before submitting.' } },
          { status: 400 },
        )
      }
      if (typeof volunteerProfile.latitude !== 'number' || typeof volunteerProfile.longitude !== 'number') {
        return NextResponse.json(
          { error: { code: 'BAD_REQUEST', message: 'Capture your live location before registering as a volunteer.' } },
          { status: 400 },
        )
      }
    }
    if (role === 'Admin' && !ADMIN_REGISTRATION_CODE) {
      return NextResponse.json(
        { error: { code: 'SERVER_MISCONFIGURED', message: 'Admin registration is not configured on this deployment.' } },
        { status: 500 },
      )
    }
    if (role === 'Admin' && adminCode !== ADMIN_REGISTRATION_CODE) {
      return NextResponse.json(
        { error: { code: 'BAD_REQUEST', message: 'Invalid admin code.' } },
        { status: 400 },
      )
    }

    const exists = await User.findOne({
      $or: [{ email }, { phone }],
    }).lean()
    if (exists) {
      return NextResponse.json(
        { error: { code: 'CONFLICT', message: 'account already exists for this email or phone.' } },
        { status: 409 },
      )
    }

    const userId = buildUserId(role, phone)
    const volunteerCode = role === 'Volunteer' ? await resolveUniqueVolunteerCode() : undefined
    const currentLocation =
      role === 'Volunteer' &&
      typeof volunteerProfile?.latitude === 'number' &&
      typeof volunteerProfile?.longitude === 'number'
        ? {
            type: 'Point' as const,
            coordinates: [volunteerProfile.longitude, volunteerProfile.latitude],
          }
        : role === 'Driver' && typeof currentLat === 'number' && typeof currentLng === 'number'
          ? {
              type: 'Point' as const,
              coordinates: [currentLng, currentLat],
            }
          : undefined

    const created = (await User.create({
      userId,
      volunteerCode,
      email,
      password,
      role,
      name,
      phone,
      vehicleType: vehicleType || undefined,
      vehicleNumber: vehicleNumber || undefined,
      licenseNumber: licenseNumber || undefined,
      emergencyContact: role === 'Admin' ? undefined : emergencyContact,
      photos,
      volunteerProfile,
      driverProfile:
        role === 'Driver'
          ? {
              vehicleCategory: vehicleType || undefined,
              vehicleNumber: vehicleNumber || undefined,
              rating: 5,
              totalRides: 0,
              earnings: 0,
              availabilityStatus: 'Offline',
              alertPreferences: {
                browser: true,
                beep: true,
              },
            }
          : undefined,
      currentLocation,
      currentLat: role === 'Driver' ? currentLat : role === 'Volunteer' ? volunteerProfile?.latitude : undefined,
      currentLng: role === 'Driver' ? currentLng : role === 'Volunteer' ? volunteerProfile?.longitude : undefined,
      status,
      approved,
      approvalStatus,
      approvedAt: status === 'approved' ? new Date() : undefined,
    })) as any
    return NextResponse.json(
      {
        item: {
          id: String(created._id),
          userId: created.userId,
          volunteerCode: created.volunteerCode || null,
          email: created.email,
          phone: created.phone,
          name: created.name,
          vehicleType: created.vehicleType,
          vehicleNumber: created.vehicleNumber,
          licenseNumber: created.licenseNumber,
          emergencyContact: created.emergencyContact,
          photos: created.photos || [],
          volunteerProfile: created.volunteerProfile || null,
          driverProfile: created.driverProfile || null,
          status: created.status,
          available: created.available,
          role: created.role.toLowerCase(),
        },
      },
      { status: 201 },
    )
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Registration failed'
    return NextResponse.json({ error: { code: 'REQUEST_FAILED', message } }, { status: 400 })
  }
}
