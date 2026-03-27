import { NextRequest, NextResponse } from 'next/server'
import mongoose from 'mongoose'
import { connectDb } from '@/lib/server/db'
import { authenticateRequest, assertRole } from '@/lib/server/auth'
import { User } from '@/lib/server/models/User'
import { createActivityLog } from '@/lib/server/services/activity-log'

export async function GET(req: NextRequest) {
  try {
    const actor = authenticateRequest(req)
    assertRole(actor, ['admin'])
    await connectDb()

    const { searchParams } = new URL(req.url)
    const status = String(searchParams.get('status') || 'all').toLowerCase()
    const search = String(searchParams.get('search') || '').trim()

    const query: Record<string, unknown> = { role: 'Driver' }
    if (status === 'pending' || status === 'approved' || status === 'rejected') {
      query.approvalStatus = status
    }
    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
        { phone: { $regex: search.replace(/[^\d]/g, ''), $options: 'i' } },
      ]
    }

    const drivers = await User.find(query).sort({ createdAt: -1 }).lean()

    return NextResponse.json(
      {
        items: drivers.map((driver) => ({
          id: String(driver._id),
          name: driver.name || 'SOS Driver',
          email: driver.email,
          phone: driver.phone || null,
          vehicleType: driver.vehicleType || null,
          emergencyContact: driver.emergencyContact || null,
          approved: driver.approved,
          approvalStatus: driver.approvalStatus || 'pending',
          available: driver.available,
          currentLat: driver.available ? driver.currentLat ?? null : null,
          currentLng: driver.available ? driver.currentLng ?? null : null,
          lastSeen: driver.lastSeen ?? null,
          createdAt: driver.createdAt,
        })),
      },
      { status: 200 },
    )
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to load drivers'
    return NextResponse.json({ error: { code: 'REQUEST_FAILED', message } }, { status: 400 })
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const actor = authenticateRequest(req)
    assertRole(actor, ['admin'])
    await connectDb()

    const body = await req.json().catch(() => ({}))
    const id = String(body?.id || '')
    const action = String(body?.action || '').toLowerCase()

    if (!mongoose.Types.ObjectId.isValid(id) || !['approve', 'reject'].includes(action)) {
      return NextResponse.json({ error: { code: 'BAD_REQUEST', message: 'Valid id and action are required.' } }, { status: 400 })
    }

    const update =
      action === 'approve'
        ? { approved: true, approvalStatus: 'approved', available: false }
        : {
            approved: false,
            approvalStatus: 'rejected',
            available: false,
            currentLat: undefined,
            currentLng: undefined,
          }

    const driver = await User.findOneAndUpdate(
      { _id: new mongoose.Types.ObjectId(id), role: 'Driver' },
      { $set: update },
      { new: true },
    ).lean()

    if (!driver) {
      return NextResponse.json({ error: { code: 'NOT_FOUND', message: 'Driver not found.' } }, { status: 404 })
    }

    await createActivityLog({
      actor: { id: actor.id, actorType: actor.actorType },
      action: action === 'approve' ? 'driver_approved' : 'driver_rejected',
      targetId: String(driver._id),
      targetModel: 'User',
    })

    return NextResponse.json(
      {
        item: {
          id: String(driver._id),
          approved: driver.approved,
          approvalStatus: driver.approvalStatus,
          available: driver.available,
        },
      },
      { status: 200 },
    )
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to update driver approval'
    return NextResponse.json({ error: { code: 'REQUEST_FAILED', message } }, { status: 400 })
  }
}
