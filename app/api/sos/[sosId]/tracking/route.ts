import { NextRequest, NextResponse } from 'next/server'
import mongoose from 'mongoose'
import { connectDb } from '@/lib/server/db'
import { authenticateRequest } from '@/lib/server/auth'
import { SOSRequest } from '@/lib/server/models/SOSRequest'
import { VolunteerLocation } from '@/lib/server/models/VolunteerLocation'
import { ActivityLog } from '@/lib/server/models/ActivityLog'
import { isActiveSosStatus, normalizeSosStatus } from '@/lib/sos'

/**
 * GET /api/sos/:sosId/tracking
 * - User can see volunteer location when assigned.
 * - Volunteer/Driver can see exact user location for assigned SOS.
 */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ sosId: string }> },
) {
  try {
    let actor: ReturnType<typeof authenticateRequest> | null = null
    try {
      actor = authenticateRequest(req)
    } catch {
      // Allow unauthenticated tracking for active SOS so Emergency button works without login.
      actor = null
    }
    await connectDb()

    const { sosId } = await params
    if (!mongoose.Types.ObjectId.isValid(sosId)) {
      return NextResponse.json({ error: { code: 'BAD_REQUEST', message: 'Invalid sosId' } }, { status: 400 })
    }

    const sos = await SOSRequest.findById(sosId).lean()
    if (!sos) {
      return NextResponse.json({ error: { code: 'NOT_FOUND', message: 'SOS request not found.' } }, { status: 404 })
    }

    const isUserOwner = actor?.role === 'user' && String(sos.user_id) === actor.id
    const isAssignedResponder =
      (actor?.role === 'volunteer' || actor?.role === 'driver') &&
      String(sos.volunteer_id || '') === actor?.id
    const isAdmin = actor?.role === 'admin'

    if (actor) {
      if (!isUserOwner && !isAssignedResponder && !isAdmin) {
        return NextResponse.json({ error: { code: 'FORBIDDEN', message: 'Not allowed.' } }, { status: 403 })
      }
    } else if (!isActiveSosStatus(String(sos.status || '').toLowerCase())) {
      return NextResponse.json(
        { error: { code: 'FORBIDDEN', message: 'Tracking is only available for active SOS requests.' } },
        { status: 403 },
      )
    }

    const responderId = sos.assigned_driver_id || sos.assigned_volunteer_id || sos.volunteer_id
    const volunteerLocation = responderId
      ? await VolunteerLocation.findOne({
          sos_id: new mongoose.Types.ObjectId(sosId),
          volunteer_id: new mongoose.Types.ObjectId(String(responderId)),
        } as any).lean()
      : null

    const activityItems = await ActivityLog.find({
      target_id: new mongoose.Types.ObjectId(sosId),
      action: {
        $in: ['sos_sent', 'sos_accepted', 'sos_arrived', 'sos_pickup_confirmed', 'sos_hospital_updated', 'sos_completed'],
      },
    } as any)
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
          status: normalizeSosStatus(sos.status) || sos.status,
          rawStatus: sos.status,
          userLocation: { lat: sos.lat, lng: sos.lng },
          userPhone: sos.user_phone || null,
          volunteerId: responderId ? String(responderId) : null,
          assignedDriverId: sos.assigned_driver_id ? String(sos.assigned_driver_id) : null,
          assignedVolunteerId: sos.assigned_volunteer_id ? String(sos.assigned_volunteer_id) : null,
          responderType: responderId ? (sos.responder_type || (sos.assigned_driver_id ? 'driver' : 'volunteer')) : null,
          responderName: sos.responder_name || null,
          responder: responderId
            ? {
                id: String(responderId),
                role: responderId ? (sos.responder_type || (sos.assigned_driver_id ? 'driver' : 'volunteer')) : null,
                name: sos.responder_name || null,
                phone: sos.volunteer_phone || null,
                vehicleType: sos.volunteer_vehicle_type || null,
                vehicleNumber: sos.volunteer_vehicle_number || null,
              }
            : null,
          volunteerPhone: sos.volunteer_phone || null,
          volunteerVehicleType: sos.volunteer_vehicle_type || null,
          volunteerVehicleNumber: sos.volunteer_vehicle_number || null,
          assignedAt: sos.assigned_at || null,
          pickupArrivedAt: sos.pickup_arrived_at || null,
          pickupConfirmedAt: sos.pickup_confirmed_at || null,
          rideStartAt: sos.ride_start_at || null,
          rideEndAt: sos.ride_end_at || null,
          hospital: sos.hospital_name || sos.hospital_lat || sos.hospital_lng
            ? {
                placeId: sos.hospital_place_id || null,
                name: sos.hospital_name || null,
                address: sos.hospital_address || null,
                lat: sos.hospital_lat ?? null,
                lng: sos.hospital_lng ?? null,
              }
            : null,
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
