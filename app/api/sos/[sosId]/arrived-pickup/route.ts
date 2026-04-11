import { NextRequest, NextResponse } from 'next/server'
import mongoose from 'mongoose'
import { connectDb } from '@/lib/server/db'
import { authenticateRequest, assertRole } from '@/lib/server/auth'
import { SOSRequest } from '@/lib/server/models/SOSRequest'
import { createActivityLog } from '@/lib/server/services/activity-log'
import { emitRealtimeEvent } from '@/lib/server/realtime'

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ sosId: string }> },
) {
  try {
    const actor = authenticateRequest(req)
    assertRole(actor, ['volunteer', 'driver'])
    await connectDb()

    const { sosId } = await params
    if (!mongoose.Types.ObjectId.isValid(sosId)) {
      return NextResponse.json({ error: { code: 'BAD_REQUEST', message: 'Invalid SOS request id.' } }, { status: 400 })
    }

    const sos = await SOSRequest.findOneAndUpdate(
      {
        _id: new mongoose.Types.ObjectId(sosId),
        volunteer_id: new mongoose.Types.ObjectId(actor.id),
        status: { $in: ['assigned', 'accepted'] },
      },
      {
        $set: {
          status: 'arrived_pickup',
          pickup_arrived_at: new Date(),
        },
      },
      { new: true },
    )

    if (!sos) {
      return NextResponse.json(
        { error: { code: 'CONFLICT', message: 'SOS request cannot be marked as arrived at pickup right now.' } },
        { status: 409 },
      )
    }

    await createActivityLog({
      actor: { id: actor.id, actorType: actor.actorType },
      action: 'sos_arrived',
      targetId: String(sos._id),
      targetModel: 'SOSRequest',
      sosOwnerId: String(sos.user_id),
      lat: sos.lat ?? undefined,
      lng: sos.lng ?? undefined,
    })

    await emitRealtimeEvent({
      event: 'sos-status-updated',
      payload: {
        sosId: String(sos._id),
        userId: String(sos.user_id),
        status: 'arrived_pickup',
      },
      userIds: [String(sos.user_id)],
      roles: ['admin'],
      sosId: String(sos._id),
    })

    return NextResponse.json({ item: sos }, { status: 200 })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to update pickup arrival'
    return NextResponse.json({ error: { code: 'REQUEST_FAILED', message } }, { status: 400 })
  }
}
