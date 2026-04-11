import { NextRequest, NextResponse } from 'next/server'
import mongoose from 'mongoose'
import { connectDb } from '@/lib/server/db'
import { authenticateRequest } from '@/lib/server/auth'
import { SOSRequest } from '@/lib/server/models/SOSRequest'
import { createActivityLog } from '@/lib/server/services/activity-log'
import { emitRealtimeEvent } from '@/lib/server/realtime'

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ sosId: string }> },
) {
  try {
    const actor = authenticateRequest(req)
    await connectDb()

    const { sosId } = await params
    if (!mongoose.Types.ObjectId.isValid(sosId)) {
      return NextResponse.json({ error: { code: 'BAD_REQUEST', message: 'Invalid SOS request id.' } }, { status: 400 })
    }

    const body = await req.json().catch(() => ({}))
    const hospital = body?.hospital && typeof body.hospital === 'object' ? body.hospital : null

    const baseQuery: Record<string, unknown> = {
      _id: new mongoose.Types.ObjectId(sosId),
      status: { $in: ['arrived_pickup', 'arrived'] },
    }

    if (actor.role === 'user') {
      baseQuery.user_id = new mongoose.Types.ObjectId(actor.id)
    } else if (actor.role === 'volunteer' || actor.role === 'driver') {
      baseQuery.volunteer_id = new mongoose.Types.ObjectId(actor.id)
    } else {
      return NextResponse.json({ error: { code: 'FORBIDDEN', message: 'Not allowed.' } }, { status: 403 })
    }

    const update: Record<string, unknown> = {
      status: 'en_route_hospital',
      pickup_confirmed_at: new Date(),
      ride_start_at: new Date(),
    }

    if (hospital) {
      if (typeof hospital.placeId === 'string') update.hospital_place_id = hospital.placeId
      if (typeof hospital.name === 'string') update.hospital_name = hospital.name
      if (typeof hospital.address === 'string') update.hospital_address = hospital.address
      if (Number.isFinite(Number(hospital.lat))) update.hospital_lat = Number(hospital.lat)
      if (Number.isFinite(Number(hospital.lng))) update.hospital_lng = Number(hospital.lng)
    }

    const sos = await SOSRequest.findOneAndUpdate(baseQuery, { $set: update }, { new: true })
    if (!sos) {
      return NextResponse.json(
        { error: { code: 'CONFLICT', message: 'Pickup cannot be confirmed for this SOS request right now.' } },
        { status: 409 },
      )
    }

    await createActivityLog({
      actor: { id: actor.id, actorType: actor.actorType },
      action: 'sos_pickup_confirmed',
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
        status: 'en_route_hospital',
        hospital:
          sos.hospital_name || sos.hospital_lat || sos.hospital_lng
            ? {
                placeId: sos.hospital_place_id || null,
                name: sos.hospital_name || null,
                address: sos.hospital_address || null,
                lat: sos.hospital_lat ?? null,
                lng: sos.hospital_lng ?? null,
              }
            : null,
      },
      userIds: [String(sos.user_id)],
      roles: ['admin'],
      sosId: String(sos._id),
    })

    return NextResponse.json({ item: sos }, { status: 200 })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to confirm pickup'
    return NextResponse.json({ error: { code: 'REQUEST_FAILED', message } }, { status: 400 })
  }
}
