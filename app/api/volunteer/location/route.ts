import { NextRequest, NextResponse } from 'next/server'
import mongoose from 'mongoose'
import { connectDb } from '@/lib/server/db'
import { authenticateRequest, assertRole } from '@/lib/server/auth'
import { SOSRequest } from '@/lib/server/models/SOSRequest'
import { VolunteerLocation } from '@/lib/server/models/VolunteerLocation'
import { emitRealtimeEvent } from '@/lib/server/realtime'

/**
 * POST /api/volunteer/location
 * Volunteer/driver updates location for an accepted SOS.
 */
export async function POST(req: NextRequest) {
  try {
    const actor = authenticateRequest(req)
    assertRole(actor, ['volunteer', 'driver'])
    await connectDb()

    const body = await req.json()
    const sosId = String(body?.sosId || '')
    const lat = Number(body?.lat)
    const lng = Number(body?.lng)

    if (!mongoose.Types.ObjectId.isValid(sosId) || !Number.isFinite(lat) || !Number.isFinite(lng)) {
      return NextResponse.json(
        { error: { code: 'BAD_REQUEST', message: 'sosId, lat and lng are required.' } },
        { status: 400 },
      )
    }

    const sos = await SOSRequest.findById(sosId).lean()
    if (!sos) {
      return NextResponse.json({ error: { code: 'NOT_FOUND', message: 'SOS request not found.' } }, { status: 404 })
    }

    if (String(sos.volunteer_id || '') !== actor.id) {
      return NextResponse.json(
        { error: { code: 'FORBIDDEN', message: 'You are not assigned to this SOS request.' } },
        { status: 403 },
      )
    }
    if (!['assigned', 'arrived_pickup', 'en_route_hospital', 'accepted', 'arrived'].includes(sos.status)) {
      return NextResponse.json(
        { error: { code: 'CONFLICT', message: 'Location updates are allowed only for active ride phases.' } },
        { status: 409 },
      )
    }

    const item = await VolunteerLocation.findOneAndUpdate(
      {
        sos_id: new mongoose.Types.ObjectId(sosId),
        volunteer_id: new mongoose.Types.ObjectId(actor.id),
      } as any,
      { $set: { lat, lng } },
      { new: true, upsert: true },
    )

    await emitRealtimeEvent({
      event: 'location-update',
      payload: {
        sosId,
        rideId: sosId,
        userId: String(sos.user_id),
        driverId: actor.role === 'driver' ? actor.id : undefined,
        responderId: actor.id,
        actorRole: actor.role,
        lat,
        lng,
      },
      userIds: [String(sos.user_id)],
      roles: ['admin', 'volunteer', 'driver'],
      sosId,
    })

    return NextResponse.json({ item }, { status: 200 })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to update volunteer location'
    return NextResponse.json({ error: { code: 'REQUEST_FAILED', message } }, { status: 400 })
  }
}
