import { NextRequest, NextResponse } from 'next/server'
import { connectDb } from '@/lib/server/db'
import { User } from '@/lib/server/models/User'

const allowedRoles = ['User', 'Admin', 'Volunteer'] as const

function normalizeRole(input: string | undefined) {
  const r = (input || 'User').toLowerCase()
  if (r === 'admin') return 'Admin'
  if (r === 'volunteer') return 'Volunteer'
  return 'User'
}

export async function POST(req: NextRequest) {
  try {
    await connectDb()
    const body = await req.json()
    const email = String(body?.email || '').trim().toLowerCase()
    const password = String(body?.password || '')
    const role = normalizeRole(body?.role)
    const name = String(body?.name || email.split('@')[0] || 'user').trim()
    const phone = String(body?.phone || '').trim()
    const vehicleType = String(body?.vehicleType || '').trim()
    const vehicleNumber = String(body?.vehicleNumber || '').trim()

    if (!email || !password) {
      return NextResponse.json(
        { error: { code: 'BAD_REQUEST', message: 'email and password are required.' } },
        { status: 400 },
      )
    }
    if (password.length < 6) {
      return NextResponse.json(
        { error: { code: 'BAD_REQUEST', message: 'password must be at least 6 characters.' } },
        { status: 400 },
      )
    }
    if (!allowedRoles.includes(role)) {
      return NextResponse.json(
        { error: { code: 'BAD_REQUEST', message: 'invalid role.' } },
        { status: 400 },
      )
    }

    const exists = await User.findOne({ email }).lean()
    if (exists) {
      return NextResponse.json(
        { error: { code: 'CONFLICT', message: 'account already exists for this email.' } },
        { status: 409 },
      )
    }

    const created = await User.create({
      email,
      password,
      role,
      name,
      phone: phone || undefined,
      vehicleType: vehicleType || undefined,
      vehicleNumber: vehicleNumber || undefined,
    })
    return NextResponse.json(
      {
        item: {
          id: String(created._id),
          email: created.email,
          phone: created.phone,
          name: created.name,
          vehicleType: created.vehicleType,
          vehicleNumber: created.vehicleNumber,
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

