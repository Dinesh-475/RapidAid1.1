import { NextRequest, NextResponse } from 'next/server'
import mongoose from 'mongoose'
import { connectDb } from '@/lib/server/db'
import { authenticateRequest } from '@/lib/server/auth'
import { SOSRequest } from '@/lib/server/models/SOSRequest'
import { VolunteerLocation } from '@/lib/server/models/VolunteerLocation'
import { ActivityLog } from '@/lib/server/models/ActivityLog'

/**
 * GET /api/sos/:sosId/tracking
 * - User can see volunteer location when assigned.
 * - Volunteer can see exact user location for assigned SOS.
 */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ sosId: string }> },
) {
  try {
    const actor = authenticateRequest(req)
    await connectDb()

    const { sosId } = await params
    if (!mongoose.Types.ObjectId.isValid(sosId)) {
      return NextResponse.json({ error: { code: 'BAD_REQUEST', message: 'Invalid sosId' } }, { status: 400 })
    }

    const sos = await SOSRequest.findById(sosId).lean()
    if (!sos) {
      return NextResponse.json({ error: { code: 'NOT_FOUND', message: 'SOS request not found.' } }, { status: 404 })
    }

    const isUserOwner = actor.role === 'user' && String(sos.user_id) === actor.id
    const isAssignedVolunteer = actor.role === 'volunteer' && String(sos.volunteer_id || '') === actor.id

    if (!isUserOwner && !isAssignedVolunteer && actor.role !== 'admin') {
      return NextResponse.json({ error: { code: 'FORBIDDEN', message: 'Not allowed.' } }, { status: 403 })
    }

    const volunteerLocation = sos.volunteer_id
      ? await VolunteerLocation.findOne({
          sos_id: new mongoose.Types.ObjectId(sosId),
          volunteer_id: new mongoose.Types.ObjectId(String(sos.volunteer_id)),
        }).lean()
      : null

    const activityItems = await ActivityLog.find({
      target_id: new mongoose.Types.ObjectId(sosId),
      action: { $in: ['sos_sent', 'sos_accepted', 'sos_arrived', 'sos_completed'] },
    })
      .sort({ timestamp: 1 })
      .lean()

    const timeline = activityItems.map((x) => ({
      action: x.action,
      actorType: x.actor_type,
      timestamp: x.timestamp,
    }))

    return NextResponse.json(
      {
        item: {
          sosId: String(sos._id),
          status: sos.status,
          userLocation: { lat: sos.lat, lng: sos.lng },
          userPhone: sos.user_phone || null,
          volunteerId: sos.volunteer_id ? String(sos.volunteer_id) : null,
          volunteerPhone: sos.volunteer_phone || null,
          volunteerVehicleType: sos.volunteer_vehicle_type || null,
          volunteerVehicleNumber: sos.volunteer_vehicle_number || null,
          volunteerLocation: volunteerLocation
            ? { lat: volunteerLocation.lat, lng: volunteerLocation.lng, updatedAt: volunteerLocation.updated_at }
            : null,
          timeline,
        },
      },
      { status: 200 },
    )
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to fetch tracking data'
    return NextResponse.json({ error: { code: 'REQUEST_FAILED', message } }, { status: 400 })
  }
}

