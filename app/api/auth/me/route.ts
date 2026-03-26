import { NextRequest, NextResponse } from 'next/server'
import { connectDb } from '@/lib/server/db'
import { authenticateRequest } from '@/lib/server/auth'
import { User } from '@/lib/server/models/User'

export async function GET(req: NextRequest) {
  try {
    const actor = authenticateRequest(req)
    await connectDb()
    const user = await User.findById(actor.id).lean()
    if (!user) {
      return NextResponse.json({ error: { code: 'NOT_FOUND', message: 'User not found.' } }, { status: 404 })
    }

    return NextResponse.json(
      {
        user: {
          id: String(user._id),
          email: user.email,
          phone: user.phone,
          name: user.name,
          vehicleType: user.vehicleType,
          vehicleNumber: user.vehicleNumber,
          role: user.role.toLowerCase(),
        },
      },
      { status: 200 },
    )
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unauthorized'
    return NextResponse.json({ error: { code: 'UNAUTHORIZED', message } }, { status: 401 })
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const actor = authenticateRequest(req)
    await connectDb()
    const body = await req.json()

    const updates: Record<string, string> = {}
    if (typeof body?.phone === 'string') updates.phone = body.phone.trim()
    if (typeof body?.vehicleType === 'string') updates.vehicleType = body.vehicleType.trim()
    if (typeof body?.vehicleNumber === 'string') updates.vehicleNumber = body.vehicleNumber.trim()

    const user = await User.findByIdAndUpdate(actor.id, { $set: updates }, { new: true }).lean()
    if (!user) {
      return NextResponse.json({ error: { code: 'NOT_FOUND', message: 'User not found.' } }, { status: 404 })
    }

    return NextResponse.json(
      {
        user: {
          id: String(user._id),
          email: user.email,
          phone: user.phone,
          name: user.name,
          vehicleType: user.vehicleType,
          vehicleNumber: user.vehicleNumber,
          role: user.role.toLowerCase(),
        },
      },
      { status: 200 },
    )
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unauthorized'
    return NextResponse.json({ error: { code: 'UNAUTHORIZED', message } }, { status: 401 })
  }
}

