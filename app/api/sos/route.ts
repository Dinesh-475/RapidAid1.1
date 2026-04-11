import { NextRequest, NextResponse } from 'next/server'
import mongoose from 'mongoose'
import { connectDb } from '@/lib/server/db'
import { authenticateRequest } from '@/lib/server/auth'
import { SOSRequest } from '@/lib/server/models/SOSRequest'
import { createActivityLog } from '@/lib/server/services/activity-log'
import { User } from '@/lib/server/models/User'
import { expandSosStatusFilter, normalizeSosStatus } from '@/lib/sos'
import { findNearbyAvailableDrivers, haversineMeters } from '@/lib/server/drivers'
import { emitRealtimeEvent } from '@/lib/server/realtime'
import type { TriagePayload } from '@/types/triage'

const ANONYMOUS_SOS_EMAIL = 'anonymous.sos@rapidaid.local'

async function resolveAnonymousOwnerId() {
  const existing = await User.findOne({ email: ANONYMOUS_SOS_EMAIL }).select('_id').lean()
  if (existing?._id) return String(existing._id)

  try {
    const created = await User.create({
      email: ANONYMOUS_SOS_EMAIL,
      password: `anonymous-sos-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`,
      role: 'User',
      name: 'Anonymous SOS',
    })
    return String(created._id)
  } catch {
    // If another request created it first, read again.
    const fallback = await User.findOne({ email: ANONYMOUS_SOS_EMAIL }).select('_id').lean()
    if (!fallback?._id) {
      throw new Error('Unable to initialize anonymous SOS owner.')
    }
    return String(fallback._id)
  }
}

/**
 * GET /api/sos
 * - User: list own SOS requests
 * - Volunteer/Driver: list accepted/arrived SOS assigned to responder
 */
export async function GET(req: NextRequest) {
  try {
    const actor = authenticateRequest(req)
    await connectDb()

    const { searchParams } = new URL(req.url)
    const limit = Math.min(Number(searchParams.get('limit') || 20), 100)
    const status = searchParams.get('status')
    const expandedStatus = expandSosStatusFilter(status)

    if (actor.role === 'user') {
      const query: Record<string, unknown> = { user_id: new mongoose.Types.ObjectId(actor.id) }
      if (expandedStatus) query.status = { $in: expandedStatus }

      const items = await SOSRequest.find(query)
        .sort({ createdAt: -1 })
        .limit(limit)
        .lean()
      return NextResponse.json({ items }, { status: 200 })
    }

    if (actor.role === 'volunteer' || actor.role === 'driver') {
      const wantsPending = typeof status === 'string' && normalizeSosStatus(status) === 'pending'
      const responder = await User.findById(actor.id).select('available').lean()
      const actorObjectId = new mongoose.Types.ObjectId(actor.id)
      if (wantsPending) {
        if (responder?.available === false) {
          return NextResponse.json({ items: [] }, { status: 200 })
        }

        if (actor.role === 'driver') {
          const driver = await User.findById(actor.id)
            .select('approved approvalStatus available currentLat currentLng')
            .lean()

          if (
            !driver?.approved ||
            driver?.approvalStatus !== 'approved' ||
            !driver?.available ||
            !Number.isFinite(driver?.currentLat) ||
            !Number.isFinite(driver?.currentLng)
          ) {
            return NextResponse.json({ items: [] }, { status: 200 })
          }

          const pendingItems = await SOSRequest.find({
            status: { $in: ['pending', 'open'] },
            rejected_responder_ids: { $ne: actorObjectId },
          })
            .sort({ createdAt: -1 })
            .limit(100)
            .lean()

          const nearbyItems = pendingItems
            .map((item) => ({
              ...item,
              distanceMeters: haversineMeters(
                Number(item.lat),
                Number(item.lng),
                Number(driver.currentLat),
                Number(driver.currentLng),
              ),
            }))
            .filter(
              (item) =>
                Number.isFinite(item.lat) &&
                Number.isFinite(item.lng) &&
                Number.isFinite(item.distanceMeters) &&
                item.distanceMeters <= 5000,
            )
            .sort((a, b) => a.distanceMeters - b.distanceMeters)
            .slice(0, Math.min(limit, 5))

          return NextResponse.json({ items: nearbyItems }, { status: 200 })
        }

        const items = await SOSRequest.find({
          status: { $in: ['pending', 'open'] },
          rejected_responder_ids: { $ne: actorObjectId },
        })
          .sort({ createdAt: -1 })
          .limit(limit)
          .lean()
        return NextResponse.json({ items }, { status: 200 })
      }

      const items = await SOSRequest.find({
        $or: [
          { volunteer_id: new mongoose.Types.ObjectId(actor.id) },
          { assigned_volunteer_id: new mongoose.Types.ObjectId(actor.id) },
          { assigned_driver_id: new mongoose.Types.ObjectId(actor.id) },
        ],
        status: { $in: ['assigned', 'arrived_pickup', 'en_route_hospital', 'accepted', 'arrived'] },
      })
        .sort({ updatedAt: -1 })
        .limit(limit)
        .lean()
      return NextResponse.json({ items }, { status: 200 })
    }

    if (actor.role === 'admin') {
      const query: Record<string, unknown> = {}
      if (expandedStatus) query.status = { $in: expandedStatus }
      const items = await SOSRequest.find(query).sort({ createdAt: -1 }).limit(limit).lean()
      return NextResponse.json({ items }, { status: 200 })
    }

    return NextResponse.json(
      { error: { code: 'FORBIDDEN', message: 'Only users, volunteers, drivers, and admin can access this route.' } },
      { status: 403 },
    )
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to load SOS list'
    return NextResponse.json({ error: { code: 'REQUEST_FAILED', message } }, { status: 400 })
  }
}

/**
 * POST /api/sos
 * User sends SOS and we persist + log action.
 * If no token is present, we still create an anonymous SOS so emergency flow does not fail.
 */
export async function POST(req: NextRequest) {
  try {
    await connectDb()

    let actor: ReturnType<typeof authenticateRequest> | null = null
    try {
      const maybeActor = authenticateRequest(req)
      if (maybeActor.role !== 'user') {
        return NextResponse.json(
          { error: { code: 'FORBIDDEN', message: 'Only user role can create SOS requests.' } },
          { status: 403 },
        )
      }
      actor = maybeActor
    } catch {
      // Allow anonymous SOS creation when not logged in.
      actor = null
    }

    const body = await req.json()
    const lat =
      body?.lat === null || typeof body?.lat === 'undefined' || body?.lat === ''
        ? null
        : Number(body?.lat)
    const lng =
      body?.lng === null || typeof body?.lng === 'undefined' || body?.lng === ''
        ? null
        : Number(body?.lng)
    const notes = typeof body?.notes === 'string' ? body.notes : undefined
    const userPhone = typeof body?.phone === 'string' ? body.phone.trim() : undefined
    const triage = normalizeTriagePayload(body?.triage)

    if ((lat !== null && !Number.isFinite(lat)) || (lng !== null && !Number.isFinite(lng))) {
      return NextResponse.json(
        { error: { code: 'BAD_REQUEST', message: 'lat and lng must be numbers when provided.' } },
        { status: 400 },
      )
    }

    const ownerId = actor?.id || (await resolveAnonymousOwnerId())
    const sos = (await SOSRequest.create({
      user_id: new mongoose.Types.ObjectId(ownerId),
      user_phone: userPhone,
      status: 'pending',
      lat: lat ?? undefined,
      lng: lng ?? undefined,
      notes: triage?.notes || notes,
      triage: triage ? { ...triage, timestamp: new Date(triage.timestamp) } : undefined,
      hospital_place_id: triage?.selectedHospital?.placeId || undefined,
      hospital_name: triage?.selectedHospital?.name || undefined,
      hospital_address: triage?.selectedHospital?.address || undefined,
      hospital_lat:
        typeof triage?.selectedHospital?.lat === 'number' ? triage.selectedHospital.lat : undefined,
      hospital_lng:
        typeof triage?.selectedHospital?.lng === 'number' ? triage.selectedHospital.lng : undefined,
    }) as { _id: mongoose.Types.ObjectId })

    await createActivityLog({
      actor: actor ? { id: actor.id, actorType: actor.actorType } : { id: ownerId, actorType: 'User' },
      action: 'sos_sent',
      targetId: String(sos._id),
      targetModel: 'SOSRequest',
      sosOwnerId: ownerId,
      lat: lat ?? undefined,
      lng: lng ?? undefined,
    })

    const nearbyDrivers: Awaited<ReturnType<typeof findNearbyAvailableDrivers>> =
      lat !== null && lng !== null
        ? await findNearbyAvailableDrivers({
            lat,
            lng,
            radiusMeters: 5000,
            limit: 5,
          })
        : []

    if (lat !== null && lng !== null) {
      await emitRealtimeEvent({
        event: 'sos_event:new',
        payload: {
          sosId: String(sos._id),
          userId: ownerId,
          lat,
          lng,
          userPhone: userPhone || null,
          triage,
          nearbyDriverIds: nearbyDrivers.map((driver) => driver.id),
        },
        userIds: nearbyDrivers.map((driver) => driver.id),
        roles: ['volunteer'],
        sosId: String(sos._id),
      })
    }

    return NextResponse.json({ item: sos, anonymous: !actor, nearbyDrivers }, { status: 201 })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to create SOS'
    return NextResponse.json({ error: { code: 'REQUEST_FAILED', message } }, { status: 400 })
  }
}

function normalizeTriagePayload(input: unknown): TriagePayload | null {
  if (typeof input !== 'object' || input === null) return null
  const payload = input as Partial<TriagePayload>
  const timestamp = typeof payload.timestamp === 'string' ? payload.timestamp : new Date().toISOString()

  return {
    helpingSomeoneElse: payload.helpingSomeoneElse === true,
    gender: typeof payload.gender === 'string' ? payload.gender : 'prefer_not_to_say',
    approximateAge: Number(payload.approximateAge || 0),
    injuryType: typeof payload.injuryType === 'string' ? payload.injuryType : 'other',
    bleedingLevel: typeof payload.bleedingLevel === 'string' ? payload.bleedingLevel : 'none',
    consciousness: typeof payload.consciousness === 'string' ? payload.consciousness : 'conscious',
    breathingStatus: typeof payload.breathingStatus === 'string' ? payload.breathingStatus : 'normal',
    timeSinceIncident: typeof payload.timeSinceIncident === 'string' ? payload.timeSinceIncident : null,
    notes: typeof payload.notes === 'string' ? payload.notes.trim() || null : null,
    location: {
      lat: typeof payload.location?.lat === 'number' ? payload.location.lat : null,
      lng: typeof payload.location?.lng === 'number' ? payload.location.lng : null,
      address: typeof payload.location?.address === 'string' ? payload.location.address : null,
    },
    selectedHospital: payload.selectedHospital
      ? {
          placeId:
            typeof payload.selectedHospital.placeId === 'string'
              ? payload.selectedHospital.placeId
              : null,
          name:
            typeof payload.selectedHospital.name === 'string' ? payload.selectedHospital.name : null,
          address:
            typeof payload.selectedHospital.address === 'string'
              ? payload.selectedHospital.address
              : null,
          phone:
            typeof payload.selectedHospital.phone === 'string'
              ? payload.selectedHospital.phone
              : null,
          lat:
            typeof payload.selectedHospital.lat === 'number' ? payload.selectedHospital.lat : null,
          lng:
            typeof payload.selectedHospital.lng === 'number' ? payload.selectedHospital.lng : null,
        }
      : null,
    timestamp,
    derivedSeverity: typeof payload.derivedSeverity === 'string' ? payload.derivedSeverity : 'low',
  }
}
