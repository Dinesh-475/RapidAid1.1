import { NextRequest, NextResponse } from 'next/server'
import mongoose from 'mongoose'
import { connectDb } from '@/lib/server/db'
import { authenticateRequest, assertRole } from '@/lib/server/auth'
import { User } from '@/lib/server/models/User'
import { createActivityLog } from '@/lib/server/services/activity-log'
import { escapeRegex, normalizeIndianPhone } from '@/lib/server/users'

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
      const normalizedPhone = normalizeIndianPhone(search)
      const escapedSearch = escapeRegex(search)
      query.$or = [
        { name: { $regex: escapedSearch, $options: 'i' } },
        { email: { $regex: escapedSearch, $options: 'i' } },
        { phone: { $regex: normalizedPhone || escapedSearch, $options: 'i' } },
        { userId: { $regex: escapedSearch, $options: 'i' } },
        { vehicleType: { $regex: escapedSearch, $options: 'i' } },
        { vehicleNumber: { $regex: escapedSearch, $options: 'i' } },
        { licenseNumber: { $regex: escapedSearch, $options: 'i' } },
        { 'driverProfile.vehicleNumber': { $regex: escapedSearch, $options: 'i' } },
        { emergencyContact: { $regex: normalizedPhone || escapedSearch, $options: 'i' } },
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
          vehicleNumber: driver.vehicleNumber || driver.driverProfile?.vehicleNumber || null,
          licenseNumber: driver.licenseNumber || null,
          emergencyContact: driver.emergencyContact || null,
          approved: driver.approved,
          approvalStatus: driver.approvalStatus || 'pending',
          available: driver.available,
          availabilityStatus: driver.driverProfile?.availabilityStatus || (driver.available ? 'Available' : 'Offline'),
          rating: typeof driver.driverProfile?.rating === 'number' ? driver.driverProfile.rating : 5,
          totalRides: typeof driver.driverProfile?.totalRides === 'number' ? driver.driverProfile.totalRides : 0,
          earnings: typeof driver.driverProfile?.earnings === 'number' ? driver.driverProfile.earnings : 0,
          currentLat: driver.currentLat ?? null,
          currentLng: driver.currentLng ?? null,
          currentLocation:
            Array.isArray(driver.currentLocation?.coordinates)
              ? {
                  lng: driver.currentLocation.coordinates[0],
                  lat: driver.currentLocation.coordinates[1],
                }
              : null,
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

    const $set: Record<string, unknown> =
      action === 'approve'
        ? {
            approved: true,
            status: 'approved',
            approvalStatus: 'approved',
            available: false,
            approvedBy: new mongoose.Types.ObjectId(actor.id),
            approvedAt: new Date(),
            'driverProfile.availabilityStatus': 'Offline',
          }
        : {
            approved: false,
            status: 'rejected',
            approvalStatus: 'rejected',
            available: false,
            'driverProfile.availabilityStatus': 'Offline',
          }

    const $unset: Record<string, 1> = {}
    if (action === 'reject') {
      $unset.currentLat = 1
      $unset.currentLng = 1
      $unset.currentLocation = 1
      $unset.approvedBy = 1
      $unset.approvedAt = 1
    }

    const driver = await User.findOneAndUpdate(
      { _id: new mongoose.Types.ObjectId(id), role: 'Driver' },
      Object.keys($unset).length > 0 ? { $set, $unset } : { $set },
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
          status: driver.status,
          approved: driver.approved,
          approvalStatus: driver.approvalStatus,
          available: driver.available,
          approvedBy: driver.approvedBy ? String(driver.approvedBy) : null,
          approvedAt: driver.approvedAt || null,
        },
      },
      { status: 200 },
    )
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to update driver approval'
    return NextResponse.json({ error: { code: 'REQUEST_FAILED', message } }, { status: 400 })
  }
}
