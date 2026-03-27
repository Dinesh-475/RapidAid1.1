import { NextRequest, NextResponse } from 'next/server'
import mongoose from 'mongoose'
import { connectDb } from '@/lib/server/db'
import { authenticateRequest } from '@/lib/server/auth'
import { SOSRequest } from '@/lib/server/models/SOSRequest'
import { createActivityLog } from '@/lib/server/services/activity-log'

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
    if (!hospital) {
      return NextResponse.json(
        { error: { code: 'BAD_REQUEST', message: 'hospital details are required.' } },
        { status: 400 },
      )
    }

    const baseQuery: Record<string, unknown> = {
      _id: new mongoose.Types.ObjectId(sosId),
      status: { $in: ['arrived_pickup', 'arrived', 'en_route_hospital'] },
    }

    if (actor.role === 'user') {
      baseQuery.user_id = new mongoose.Types.ObjectId(actor.id)
    } else if (actor.role === 'volunteer' || actor.role === 'driver') {
      baseQuery.volunteer_id = new mongoose.Types.ObjectId(actor.id)
    } else if (actor.role !== 'admin') {
      return NextResponse.json({ error: { code: 'FORBIDDEN', message: 'Not allowed.' } }, { status: 403 })
    }

    const update: Record<string, unknown> = {}
    if (typeof hospital.placeId === 'string') update.hospital_place_id = hospital.placeId
    if (typeof hospital.name === 'string') update.hospital_name = hospital.name
    if (typeof hospital.address === 'string') update.hospital_address = hospital.address
    if (Number.isFinite(Number(hospital.lat))) update.hospital_lat = Number(hospital.lat)
    if (Number.isFinite(Number(hospital.lng))) update.hospital_lng = Number(hospital.lng)

    const sos = await SOSRequest.findOneAndUpdate(baseQuery, { $set: update }, { new: true })
    if (!sos) {
      return NextResponse.json(
        { error: { code: 'CONFLICT', message: 'Hospital can only be changed during pickup or hospital ride phases.' } },
        { status: 409 },
      )
    }

    await createActivityLog({
      actor: { id: actor.id, actorType: actor.actorType },
      action: 'sos_hospital_updated',
      targetId: String(sos._id),
      targetModel: 'SOSRequest',
      sosOwnerId: String(sos.user_id),
      lat: sos.hospital_lat ?? sos.lat ?? undefined,
      lng: sos.hospital_lng ?? sos.lng ?? undefined,
    })

    return NextResponse.json({ item: sos }, { status: 200 })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to update hospital'
    return NextResponse.json({ error: { code: 'REQUEST_FAILED', message } }, { status: 400 })
  }
}
