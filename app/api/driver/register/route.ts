import { NextRequest, NextResponse } from 'next/server'
import { connectDb } from '@/lib/server/db'
import { User } from '@/lib/server/models/User'
import { normalizePhone } from '@/lib/server/drivers'

export async function POST(req: NextRequest) {
  try {
    await connectDb()
    const body = await req.json().catch(() => ({}))

    const name = String(body?.name || '').trim()
    const email = String(body?.email || '').trim().toLowerCase()
    const password = String(body?.password || '')
    const phone = normalizePhone(body?.phone)
    const vehicleType = String(body?.vehicleType || '').trim().toLowerCase()
    const emergencyContact = normalizePhone(body?.emergencyContact)
    const licensePhotoDataUrl =
      typeof body?.licensePhotoDataUrl === 'string' && body.licensePhotoDataUrl.startsWith('data:')
        ? body.licensePhotoDataUrl
        : undefined

    if (!name || !email || !password || !phone || !emergencyContact) {
      return NextResponse.json(
        { error: { code: 'BAD_REQUEST', message: 'name, email, password, phone, and emergency contact are required.' } },
        { status: 400 },
      )
    }

    if (password.length < 6) {
      return NextResponse.json(
        { error: { code: 'BAD_REQUEST', message: 'password must be at least 6 characters.' } },
        { status: 400 },
      )
    }

    if (!['bike', 'car'].includes(vehicleType)) {
      return NextResponse.json(
        { error: { code: 'BAD_REQUEST', message: 'vehicle type must be bike or car.' } },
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
      name,
      email,
      password,
      phone,
      role: 'Driver',
      vehicleType,
      emergencyContact,
      licensePhotoDataUrl,
      approved: false,
      approvalStatus: 'pending',
      available: false,
    })

    return NextResponse.json(
      {
        item: {
          id: String(driver._id),
          name: driver.name,
          email: driver.email,
          phone: driver.phone,
          vehicleType: driver.vehicleType,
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
