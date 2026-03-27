import { NextRequest, NextResponse } from 'next/server'
import bcrypt from 'bcrypt'
import jwt from 'jsonwebtoken'
import { connectDb } from '@/lib/server/db'
import { User } from '@/lib/server/models/User'
import { getLoginBlockMessage, normalizeIndianPhone } from '@/lib/server/users'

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
    const normalizedPhone = normalizeIndianPhone(identifier)

    if (!identifier || !password) {
      return NextResponse.json(
        { error: { code: 'BAD_REQUEST', message: 'identifier and password are required.' } },
        { status: 400 },
      )
    }

    const user = await User.findOne({
      $or: [
        { email: identifier },
        { phone: normalizedPhone },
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

    const effectiveStatus =
      user.status || (user.approvalStatus === 'approved' || user.approved ? 'approved' : 'pending')
    const loginBlockMessage = getLoginBlockMessage(effectiveStatus)
    if (loginBlockMessage) {
      return NextResponse.json(
        { error: { code: 'FORBIDDEN', message: loginBlockMessage } },
        { status: 403 },
      )
    }

    const ip = req.headers.get('x-forwarded-for') || req.headers.get('x-real-ip') || undefined
    const userAgent = req.headers.get('user-agent') || undefined
    user.lastSeen = new Date()
    const nextLoginHistory = [
      ...((user.loginHistory || []).map((entry) => ({
        loggedInAt: entry.loggedInAt,
        ip: entry.ip,
        userAgent: entry.userAgent,
      })) as Array<{ loggedInAt: Date; ip?: string; userAgent?: string }>),
      { loggedInAt: new Date(), ip, userAgent },
    ].slice(-5)
    user.set('loginHistory', nextLoginHistory)
    await user.save()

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
          userId: user.userId,
          email: user.email,
          phone: user.phone,
          name: user.name,
          vehicleType: user.vehicleType,
          vehicleNumber: user.vehicleNumber,
          licenseNumber: user.licenseNumber,
          photos: user.photos || [],
          emergencyContact: user.emergencyContact,
          status: user.status,
          approved: user.approved,
          approvalStatus: user.approvalStatus,
          available: user.available,
          currentLat: user.currentLat ?? null,
          currentLng: user.currentLng ?? null,
          lastSeen: user.lastSeen ?? null,
          role,
        },
      },
      { status: 200 },
    )
  } catch (error) {
    const rawMessage = error instanceof Error ? error.message : 'Login failed'
    const message =
      /auth|mongodb|connect/i.test(rawMessage)
        ? 'Login service is unavailable right now. Please verify the database connection and try again.'
        : rawMessage
    return NextResponse.json({ error: { code: 'REQUEST_FAILED', message } }, { status: 400 })
  }
}
