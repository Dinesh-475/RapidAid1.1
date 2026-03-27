import { NextRequest, NextResponse } from 'next/server'
import mongoose from 'mongoose'
import { connectDb } from '@/lib/server/db'
import { ActivityLog } from '@/lib/server/models/ActivityLog'
import { authenticateRequest, assertRole } from '@/lib/server/auth'

export async function GET(req: NextRequest) {
  try {
    const actor = authenticateRequest(req)
    assertRole(actor, ['user'])
    await connectDb()

    const userObjectId = new mongoose.Types.ObjectId(actor.id)
    const { searchParams } = new URL(req.url)
    const limit = Math.min(Number(searchParams.get('limit') || 50), 200)

    const sosActions = ['sos_sent', 'sos_accepted', 'sos_arrived', 'sos_completed']
    const items = await ActivityLog.find({
      action: { $in: sosActions },
      $or: [
        { actor_id: userObjectId }, // user's own direct actions
        { sos_owner_id: userObjectId }, // volunteer updates on user's SOS
      ],
    } as any)
      .sort({ timestamp: -1 })
      .limit(limit)
      .lean()

    return NextResponse.json({ items }, { status: 200 })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unauthorized'
    const status = message === 'Forbidden' ? 403 : message.includes('token') ? 401 : 500
    return NextResponse.json(
      { error: { code: status === 500 ? 'INTERNAL_ERROR' : 'UNAUTHORIZED', message } },
      { status },
    )
  }
}
