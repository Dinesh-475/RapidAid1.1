import { NextRequest, NextResponse } from 'next/server'
import bcrypt from 'bcrypt'
import jwt from 'jsonwebtoken'
import { connectDb } from '@/lib/server/db'
import { User } from '@/lib/server/models/User'

function toLowerRole(role: string) {
  return role.toLowerCase()
}

export async function POST(req: NextRequest) {
  try {
    const secret = process.env.JWT_ACCESS_SECRET
    if (!secret) {
      return NextResponse.json(
        { error: { code: 'SERVER_MISCONFIGURED', message: 'Missing JWT_ACCESS_SECRET.' } },
        { status: 500 },
      )
    }

    await connectDb()
    const body = await req.json()
    const identifier = String(body?.identifier || '').trim().toLowerCase()
    const password = String(body?.password || '')
    const requestedRole = typeof body?.role === 'string' ? toLowerRole(body.role) : null

    if (!identifier || !password) {
      return NextResponse.json(
        { error: { code: 'BAD_REQUEST', message: 'identifier and password are required.' } },
        { status: 400 },
      )
    }

    const user = await User.findOne({
      $or: [
        { email: identifier },
        { phone: identifier.replace(/[^\d]/g, '') },
      ],
    })
    if (!user) {
      return NextResponse.json(
        { error: { code: 'UNAUTHORIZED', message: 'Invalid credentials.' } },
        { status: 401 },
      )
    }

    const ok = await bcrypt.compare(password, user.password)
    if (!ok) {
      return NextResponse.json(
        { error: { code: 'UNAUTHORIZED', message: 'Invalid credentials.' } },
        { status: 401 },
      )
    }

    const role = toLowerRole(user.role)
    if (requestedRole && requestedRole !== role) {
      return NextResponse.json(
        { error: { code: 'UNAUTHORIZED', message: `Account is not registered as ${requestedRole}.` } },
        { status: 401 },
      )
    }

    const accessToken = jwt.sign(
      {
        sub: String(user._id),
        role,
      },
      secret,
      { expiresIn: '1d' },
    )

    const refreshSecret = process.env.JWT_REFRESH_SECRET || secret
    const refreshToken = jwt.sign({ sub: String(user._id), role }, refreshSecret, { expiresIn: '7d' })

    return NextResponse.json(
      {
        accessToken,
        refreshToken,
        role,
        user: {
          id: String(user._id),
          email: user.email,
          phone: user.phone,
          name: user.name,
          vehicleType: user.vehicleType,
          vehicleNumber: user.vehicleNumber,
          role,
        },
      },
      { status: 200 },
    )
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Login failed'
    return NextResponse.json({ error: { code: 'REQUEST_FAILED', message } }, { status: 400 })
  }
}
