import { NextRequest, NextResponse } from 'next/server'
import { connectDb } from '@/lib/server/db'
import { authenticateRequest, assertRole } from '@/lib/server/auth'
import { SOSRequest } from '@/lib/server/models/SOSRequest'
import { createActivityLog } from '@/lib/server/services/activity-log'

/**
 * POST /api/sos/:sosId/accept
 * Volunteer accepts SOS.
 */
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ sosId: string }> },
) {
  try {
    const actor = authenticateRequest(req)
    assertRole(actor, ['volunteer'])
    await connectDb()

    const { sosId } = await params
    const sos = await SOSRequest.findByIdAndUpdate(
      sosId,
      {
        $set: {
          status: 'accepted',
          volunteer_id: actor.id,
        },
      },
      { new: true },
    )

    if (!sos) {
      return NextResponse.json({ error: { code: 'NOT_FOUND', message: 'SOS request not found.' } }, { status: 404 })
    }

    await createActivityLog({
      actor: { id: actor.id, actorType: actor.actorType },
      action: 'sos_accepted',
      targetId: String(sos._id),
      targetModel: 'SOSRequest',
      sosOwnerId: String(sos.user_id),
      lat: sos.lat,
      lng: sos.lng,
    })

    return NextResponse.json({ item: sos }, { status: 200 })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to accept SOS'
    return NextResponse.json({ error: { code: 'REQUEST_FAILED', message } }, { status: 400 })
  }
}

