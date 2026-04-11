import { NextRequest, NextResponse } from 'next/server'
import mongoose from 'mongoose'
import { connectDb } from '@/lib/server/db'
import { authenticateRequest, assertRole, getBearerToken } from '@/lib/server/auth'
import { SOSRequest } from '@/lib/server/models/SOSRequest'
import { emitRealtimeEvent } from '@/lib/server/realtime'

/**
 * PATCH /api/sos/:sosId/location
 * The SOS owner can continuously update their live location while the incident is active.
 */
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ sosId: string }> },
) {
  try {
    const token = getBearerToken(req)
    let actor: ReturnType<typeof authenticateRequest> | null = null
    try {
      actor = authenticateRequest(req)
      assertRole(actor, ['user'])
    } catch (error) {
      if (token) {
        throw error
      }
      actor = null
    }
    await connectDb()

    const { sosId } = await params
    if (!mongoose.Types.ObjectId.isValid(sosId)) {
      return NextResponse.json(
        { error: { code: 'BAD_REQUEST', message: 'Invalid SOS request id.' } },
        { status: 400 },
      )
    }

    const body = await req.json().catch(() => ({}))
    const lat = Number(body?.lat)
    const lng = Number(body?.lng)

    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      return NextResponse.json(
        { error: { code: 'BAD_REQUEST', message: 'lat and lng are required numbers.' } },
        { status: 400 },
      )
    }

    if (lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      return NextResponse.json(
        { error: { code: 'BAD_REQUEST', message: 'Latitude/longitude out of range.' } },
        { status: 400 },
      )
    }

    const activeStatuses = ['pending', 'assigned', 'arrived_pickup', 'en_route_hospital', 'open', 'accepted', 'arrived']
    const query: Record<string, unknown> = {
      _id: new mongoose.Types.ObjectId(sosId),
      status: { $in: activeStatuses },
    }

    if (actor?.id) {
      query.user_id = new mongoose.Types.ObjectId(actor.id)
    }

    const updated = await SOSRequest.findOneAndUpdate(query, { $set: { lat, lng } }, { new: true }).lean()

    if (!updated) {
      const existing = await SOSRequest.findById(sosId).lean()
      if (!existing) {
        return NextResponse.json(
          { error: { code: 'NOT_FOUND', message: 'SOS request not found.' } },
          { status: 404 },
        )
      }

      if (actor?.id && String(existing.user_id || '') !== actor.id) {
        return NextResponse.json(
          { error: { code: 'FORBIDDEN', message: 'You are not allowed to update this SOS location.' } },
          { status: 403 },
        )
      }

      return NextResponse.json(
        { error: { code: 'CONFLICT', message: 'SOS location can only be updated while request is active.' } },
        { status: 409 },
      )
    }

    await emitRealtimeEvent({
      event: 'location-update',
      payload: {
        sosId: String(updated._id),
        rideId: String(updated._id),
        userId: String(updated.user_id),
        lat: updated.lat ?? lat,
        lng: updated.lng ?? lng,
      },
      userIds: [String(updated.user_id)],
      roles: ['admin', 'volunteer', 'driver'],
      sosId: String(updated._id),
    })

    return NextResponse.json(
      {
        item: {
          sosId: String(updated._id),
          lat: updated.lat,
          lng: updated.lng,
          status: updated.status,
          updatedAt: updated.updatedAt,
        },
      },
      { status: 200 },
    )
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to update SOS location'
    return NextResponse.json({ error: { code: 'REQUEST_FAILED', message } }, { status: 400 })
  }
}
