import { NextRequest, NextResponse } from 'next/server'
import { connectDb } from '@/lib/server/db'
import { User } from '@/lib/server/models/User'
import {
  buildUserId,
  getApprovalFlags,
  getInitialStatus,
  isValidEmail,
  isValidIndianPhone,
  normalizeIndianPhone,
  normalizeRoleInput,
} from '@/lib/server/users'

const ADMIN_REGISTRATION_CODE = process.env.ADMIN_REGISTRATION_CODE || 'RAPIDAID_ADMIN_2026'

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
    const licenseNumber = String(body?.licenseNumber || '').trim()
    const emergencyContact = normalizeIndianPhone(body?.emergencyContact)
    const adminCode = String(body?.adminCode || '').trim()
    const incomingPhotos = Array.isArray(body?.photos) ? body.photos : []
    const photos = incomingPhotos.filter((photo: unknown) => typeof photo === 'string' && photo.trim())
    const status = getInitialStatus(role)
    const { approved, approvalStatus } = getApprovalFlags(status)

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
    if (role === 'Volunteer' && vehicleType && !['bike', 'car', 'none'].includes(vehicleType)) {
      return NextResponse.json(
        { error: { code: 'BAD_REQUEST', message: 'volunteer vehicle type must be bike, car, or none.' } },
        { status: 400 },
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
    const created = await User.create({
      userId,
      email,
      password,
      role,
      name,
      phone,
      vehicleType: vehicleType || undefined,
      licenseNumber: licenseNumber || undefined,
      emergencyContact: role === 'Admin' ? undefined : emergencyContact,
      photos,
      status,
      approved,
      approvalStatus,
      approvedAt: status === 'approved' ? new Date() : undefined,
    })
    return NextResponse.json(
      {
        item: {
          id: String(created._id),
          userId: created.userId,
          email: created.email,
          phone: created.phone,
          name: created.name,
          vehicleType: created.vehicleType,
          licenseNumber: created.licenseNumber,
          emergencyContact: created.emergencyContact,
          photos: created.photos || [],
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
