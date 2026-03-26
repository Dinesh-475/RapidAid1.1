import { NextRequest, NextResponse } from 'next/server'
import mongoose from 'mongoose'
import { connectDb } from '@/lib/server/db'
import { authenticateRequest, assertRole } from '@/lib/server/auth'
import { SOSRequest } from '@/lib/server/models/SOSRequest'
import { createActivityLog } from '@/lib/server/services/activity-log'

/**
 * POST /api/sos
 * User sends SOS and we persist + log action.
 */
export async function POST(req: NextRequest) {
  try {
    const actor = authenticateRequest(req)
    assertRole(actor, ['user'])
    await connectDb()

    const body = await req.json()
    const lat = Number(body?.lat)
    const lng = Number(body?.lng)
    const notes = typeof body?.notes === 'string' ? body.notes : undefined

    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      return NextResponse.json(
        { error: { code: 'BAD_REQUEST', message: 'lat and lng are required numbers.' } },
        { status: 400 },
      )
    }

    const sos = await SOSRequest.create({
      user_id: new mongoose.Types.ObjectId(actor.id),
      status: 'open',
      lat,
      lng,
      notes,
    })

    await createActivityLog({
      actor: { id: actor.id, actorType: actor.actorType },
      action: 'sos_sent',
      targetId: String(sos._id),
      targetModel: 'SOSRequest',
      sosOwnerId: actor.id,
      lat,
      lng,
    })

    return NextResponse.json({ item: sos }, { status: 201 })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to create SOS'
    return NextResponse.json({ error: { code: 'REQUEST_FAILED', message } }, { status: 400 })
  }
}

