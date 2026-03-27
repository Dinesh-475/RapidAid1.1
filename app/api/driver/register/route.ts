import { NextRequest, NextResponse } from 'next/server'
import { connectDb } from '@/lib/server/db'
import { User } from '@/lib/server/models/User'
import {
  buildUserId,
  isValidEmail,
  isValidIndianPhone,
  isValidVehicleNumber,
  normalizeIndianPhone,
  normalizeVehicleNumber,
} from '@/lib/server/users'

export async function POST(req: NextRequest) {
  try {
    await connectDb()
    const body = await req.json().catch(() => ({}))

    const name = String(body?.name || '').trim()
    const email = String(body?.email || '').trim().toLowerCase()
    const password = String(body?.password || '')
    const phone = normalizeIndianPhone(body?.phone)
    const vehicleType = String(body?.vehicleType || '').trim().toLowerCase()
    const vehicleNumber = normalizeVehicleNumber(body?.vehicleNumber)
    const licenseNumber = String(body?.licenseNumber || '').trim()
    const emergencyContact = normalizeIndianPhone(body?.emergencyContact)
    const licensePhotoDataUrl =
      typeof body?.licensePhotoDataUrl === 'string' && body.licensePhotoDataUrl.startsWith('data:')
        ? body.licensePhotoDataUrl
        : undefined

    if (!name || !email || !password || !phone || !emergencyContact || !licenseNumber) {
      return NextResponse.json(
        {
          error: {
            code: 'BAD_REQUEST',
            message: 'name, email, password, phone, emergency contact, and license number are required.',
          },
        },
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

    if (!isValidIndianPhone(phone) || !isValidIndianPhone(emergencyContact)) {
      return NextResponse.json(
        { error: { code: 'BAD_REQUEST', message: 'phone and emergency contact must be valid Indian mobile numbers.' } },
        { status: 400 },
      )
    }

    if (!['bike', 'car'].includes(vehicleType)) {
      return NextResponse.json(
        { error: { code: 'BAD_REQUEST', message: 'vehicle type must be bike or car.' } },
        { status: 400 },
      )
    }

    if (!isValidVehicleNumber(vehicleNumber)) {
      return NextResponse.json(
        { error: { code: 'BAD_REQUEST', message: 'vehicle number must be 6-16 characters using letters and digits.' } },
        { status: 400 },
      )
    }

    const existing = await User.findOne({
      $or: [
        { email },
        { phone },
      ],
    }).lean()

    if (existing) {
      return NextResponse.json(
        { error: { code: 'CONFLICT', message: 'A driver account already exists with this email or phone.' } },
        { status: 409 },
      )
    }

    const driver = await User.create({
      userId: buildUserId('Driver', phone),
      name,
      email,
      password,
      phone,
      role: 'Driver',
      vehicleType,
      vehicleNumber,
      licenseNumber,
      emergencyContact,
      licensePhotoDataUrl,
      driverProfile: {
        vehicleCategory: vehicleType,
        vehicleNumber,
        rating: 5,
        totalRides: 0,
        earnings: 0,
        availabilityStatus: 'Offline',
        alertPreferences: { browser: true, beep: true },
      },
      approved: false,
      approvalStatus: 'pending',
      available: false,
      status: 'pending',
    })

    return NextResponse.json(
      {
        item: {
          id: String(driver._id),
          name: driver.name,
          email: driver.email,
          phone: driver.phone,
          vehicleType: driver.vehicleType,
          vehicleNumber: driver.vehicleNumber,
          licenseNumber: driver.licenseNumber,
          emergencyContact: driver.emergencyContact,
          approved: driver.approved,
          approvalStatus: driver.approvalStatus,
        },
      },
      { status: 201 },
    )
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Driver registration failed'
    return NextResponse.json({ error: { code: 'REQUEST_FAILED', message } }, { status: 400 })
  }
}
