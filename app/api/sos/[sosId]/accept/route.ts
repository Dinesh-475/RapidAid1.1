import { NextRequest, NextResponse } from 'next/server'
import mongoose from 'mongoose'
import { connectDb } from '@/lib/server/db'
import { authenticateRequest, assertRole } from '@/lib/server/auth'
import { SOSRequest } from '@/lib/server/models/SOSRequest'
import { createActivityLog } from '@/lib/server/services/activity-log'
import { User } from '@/lib/server/models/User'
import { normalizeSosStatus } from '@/lib/sos'
import { emitRealtimeEvent } from '@/lib/server/realtime'

/**
 * POST /api/sos/:sosId/accept
 * Volunteer or driver accepts SOS.
 */
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ sosId: string }> },
) {
  try {
    const actor = authenticateRequest(req)
    assertRole(actor, ['volunteer', 'driver'])
    await connectDb()
    const body = await req.json().catch(() => ({}))
    const responderProfile = await User.findById(actor.id).lean()
    const responderPhone = typeof body?.phone === 'string' ? body.phone.trim() : responderProfile?.phone
    const responderVehicleType =
      typeof body?.vehicleType === 'string' ? body.vehicleType.trim() : responderProfile?.vehicleType
    const responderVehicleNumber =
      typeof body?.vehicleNumber === 'string' ? body.vehicleNumber.trim() : responderProfile?.vehicleNumber
    const responderName =
      typeof responderProfile?.name === 'string' && responderProfile.name.trim()
        ? responderProfile.name.trim()
        : actor.role === 'driver'
          ? 'Driver'
          : 'Volunteer'

    if (responderProfile?.available === false) {
      return NextResponse.json(
        { error: { code: 'CONFLICT', message: 'You are offline right now. Switch to available before accepting an SOS.' } },
        { status: 409 },
      )
    }
    if (actor.role === 'driver' && (!responderProfile?.approved || responderProfile?.approvalStatus !== 'approved')) {
      return NextResponse.json(
        { error: { code: 'FORBIDDEN', message: 'Driver account is not approved yet.' } },
        { status: 403 },
      )
    }

    const { sosId } = await params
    if (!mongoose.Types.ObjectId.isValid(sosId)) {
      return NextResponse.json({ error: { code: 'BAD_REQUEST', message: 'Invalid SOS request id.' } }, { status: 400 })
    }

    const assignmentUpdate: Record<string, unknown> = {
      status: 'assigned',
      volunteer_id: new mongoose.Types.ObjectId(actor.id),
      responder_type: actor.role,
      responder_name: responderName,
      volunteer_phone: responderPhone,
      volunteer_vehicle_type: responderVehicleType,
      volunteer_vehicle_number: responderVehicleNumber,
      assigned_at: new Date(),
    }

    if (actor.role === 'volunteer') {
      assignmentUpdate.assigned_volunteer_id = new mongoose.Types.ObjectId(actor.id)
      assignmentUpdate.assigned_driver_id = null
    } else {
      assignmentUpdate.assigned_driver_id = new mongoose.Types.ObjectId(actor.id)
      assignmentUpdate.assigned_volunteer_id = null
    }

    const sos = await SOSRequest.findOneAndUpdate(
      {
        _id: new mongoose.Types.ObjectId(sosId),
        status: { $in: ['pending', 'open'] },
        $or: [
          { volunteer_id: { $exists: false } },
          { volunteer_id: null },
        ],
      },
      {
        $set: assignmentUpdate,
        $pull: {
          rejected_responder_ids: new mongoose.Types.ObjectId(actor.id),
        },
      },
      { new: true },
    )

    if (!sos) {
      const existing = await SOSRequest.findById(sosId).lean()
      if (!existing) {
        return NextResponse.json({ error: { code: 'NOT_FOUND', message: 'SOS request not found.' } }, { status: 404 })
      }
      if (normalizeSosStatus(existing.status) !== 'pending') {
        return NextResponse.json(
          { error: { code: 'CONFLICT', message: 'Another responder already accepted this SOS request.' } },
          { status: 409 },
        )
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
      lat: sos.lat ?? undefined,
      lng: sos.lng ?? undefined,
    })

    await emitRealtimeEvent({
      event: 'sos-status-updated',
      payload: {
        sosId: String(sos._id),
        userId: String(sos.user_id),
        status: 'assigned',
        responder: {
          id: actor.id,
          role: actor.role,
          name: responderName,
          phone: responderPhone || null,
          vehicleType: responderVehicleType || null,
          vehicleNumber: responderVehicleNumber || null,
        },
      },
      userIds: [String(sos.user_id)],
      roles: ['admin', 'volunteer', 'driver'],
      sosId: String(sos._id),
    })

    return NextResponse.json({ item: sos }, { status: 200 })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to accept SOS'
    return NextResponse.json({ error: { code: 'REQUEST_FAILED', message } }, { status: 400 })
  }
}
