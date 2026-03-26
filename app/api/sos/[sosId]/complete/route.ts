import { NextRequest, NextResponse } from 'next/server'
import mongoose from 'mongoose'
import { connectDb } from '@/lib/server/db'
import { authenticateRequest, assertRole } from '@/lib/server/auth'
import { SOSRequest } from '@/lib/server/models/SOSRequest'
import { createActivityLog } from '@/lib/server/services/activity-log'

/**
 * POST /api/sos/:sosId/complete
 * Volunteer can mark SOS as arrived or completed.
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
    if (!mongoose.Types.ObjectId.isValid(sosId)) {
      return NextResponse.json({ error: { code: 'BAD_REQUEST', message: 'Invalid SOS request id.' } }, { status: 400 })
    }

    const body = await req.json().catch(() => ({}))
    const stage = body?.stage === 'arrived' ? 'arrived' : 'completed'
    const action = stage === 'arrived' ? 'sos_arrived' : 'sos_completed'
    const allowedStatuses = stage === 'arrived' ? ['accepted'] : ['accepted', 'arrived']

    const sos = await SOSRequest.findOneAndUpdate(
      {
        _id: new mongoose.Types.ObjectId(sosId),
        volunteer_id: new mongoose.Types.ObjectId(actor.id),
        status: { $in: allowedStatuses },
      },
      { $set: { status: stage } },
      { new: true },
    )

    if (!sos) {
      const existing = await SOSRequest.findById(sosId).lean()
      if (!existing) {
        return NextResponse.json({ error: { code: 'NOT_FOUND', message: 'SOS request not found.' } }, { status: 404 })
      }
      if (String(existing.volunteer_id || '') !== actor.id) {
        return NextResponse.json(
          { error: { code: 'FORBIDDEN', message: 'You are not assigned to this SOS request.' } },
          { status: 403 },
        )
      }
      return NextResponse.json(
        { error: { code: 'CONFLICT', message: `SOS request cannot be marked as ${stage} right now.` } },
        { status: 409 },
      )
    }

    await createActivityLog({
      actor: { id: actor.id, actorType: actor.actorType },
      action,
      targetId: String(sos._id),
      targetModel: 'SOSRequest',
      sosOwnerId: String(sos.user_id),
      lat: sos.lat,
      lng: sos.lng,
    })

    return NextResponse.json({ item: sos }, { status: 200 })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to update SOS'
    return NextResponse.json({ error: { code: 'REQUEST_FAILED', message } }, { status: 400 })
  }
}
