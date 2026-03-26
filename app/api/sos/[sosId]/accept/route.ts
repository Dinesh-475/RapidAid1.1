import { NextRequest, NextResponse } from 'next/server'
import mongoose from 'mongoose'
import { connectDb } from '@/lib/server/db'
import { authenticateRequest, assertRole } from '@/lib/server/auth'
import { SOSRequest } from '@/lib/server/models/SOSRequest'
import { createActivityLog } from '@/lib/server/services/activity-log'
import { User } from '@/lib/server/models/User'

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
    const body = await req.json().catch(() => ({}))
    const volunteerProfile = await User.findById(actor.id).lean()
    const volunteerPhone = typeof body?.phone === 'string' ? body.phone.trim() : volunteerProfile?.phone
    const volunteerVehicleType =
      typeof body?.vehicleType === 'string' ? body.vehicleType.trim() : volunteerProfile?.vehicleType
    const volunteerVehicleNumber =
      typeof body?.vehicleNumber === 'string' ? body.vehicleNumber.trim() : volunteerProfile?.vehicleNumber

    const { sosId } = await params
    if (!mongoose.Types.ObjectId.isValid(sosId)) {
      return NextResponse.json({ error: { code: 'BAD_REQUEST', message: 'Invalid SOS request id.' } }, { status: 400 })
    }

    const sos = await SOSRequest.findOneAndUpdate(
      {
        _id: new mongoose.Types.ObjectId(sosId),
        status: 'open',
        $or: [{ volunteer_id: { $exists: false } }, { volunteer_id: null }],
      },
      {
        $set: {
          status: 'accepted',
          volunteer_id: new mongoose.Types.ObjectId(actor.id),
          volunteer_phone: volunteerPhone,
          volunteer_vehicle_type: volunteerVehicleType,
          volunteer_vehicle_number: volunteerVehicleNumber,
        },
      },
      { new: true },
    )

    if (!sos) {
      const existing = await SOSRequest.findById(sosId).lean()
      if (!existing) {
        return NextResponse.json({ error: { code: 'NOT_FOUND', message: 'SOS request not found.' } }, { status: 404 })
      }
      return NextResponse.json(
        { error: { code: 'CONFLICT', message: 'SOS request is no longer available.' } },
        { status: 409 },
      )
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
