import { NextRequest, NextResponse } from 'next/server'
import mongoose from 'mongoose'
import { connectDb } from '@/lib/server/db'
import { authenticateRequest, assertRole } from '@/lib/server/auth'
import { SOSRequest } from '@/lib/server/models/SOSRequest'
import { createActivityLog } from '@/lib/server/services/activity-log'

/**
 * GET /api/sos
 * - User: list own SOS requests
 * - Volunteer: list accepted/arrived SOS assigned to volunteer
 */
export async function GET(req: NextRequest) {
  try {
    const actor = authenticateRequest(req)
    await connectDb()

    const { searchParams } = new URL(req.url)
    const limit = Math.min(Number(searchParams.get('limit') || 20), 100)
    const status = searchParams.get('status')

    if (actor.role === 'user') {
      const query: Record<string, unknown> = { user_id: new mongoose.Types.ObjectId(actor.id) }
      if (status) query.status = status

      const items = await SOSRequest.find(query)
        .sort({ createdAt: -1 })
        .limit(limit)
        .lean()
      return NextResponse.json({ items }, { status: 200 })
    }

    if (actor.role === 'volunteer') {
      if (status === 'open') {
        const items = await SOSRequest.find({ status: 'open' }).sort({ createdAt: -1 }).limit(limit).lean()
        return NextResponse.json({ items }, { status: 200 })
      }

      const items = await SOSRequest.find({
        volunteer_id: new mongoose.Types.ObjectId(actor.id),
        status: { $in: ['accepted', 'arrived'] },
      })
        .sort({ updatedAt: -1 })
        .limit(limit)
        .lean()
      return NextResponse.json({ items }, { status: 200 })
    }

    if (actor.role === 'admin') {
      const query: Record<string, unknown> = {}
      if (status) query.status = status
      const items = await SOSRequest.find(query).sort({ createdAt: -1 }).limit(limit).lean()
      return NextResponse.json({ items }, { status: 200 })
    }

    return NextResponse.json(
      { error: { code: 'FORBIDDEN', message: 'Only users, volunteers, and admin can access this route.' } },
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
    const userPhone = typeof body?.phone === 'string' ? body.phone.trim() : undefined

    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      return NextResponse.json(
        { error: { code: 'BAD_REQUEST', message: 'lat and lng are required numbers.' } },
        { status: 400 },
      )
    }

    const sos = await SOSRequest.create({
      user_id: new mongoose.Types.ObjectId(actor.id),
      user_phone: userPhone,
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

