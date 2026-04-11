import { NextRequest, NextResponse } from 'next/server'
import { connectDb } from '@/lib/server/db'
import { authenticateRequest } from '@/lib/server/auth'
import { User } from '@/lib/server/models/User'

export async function GET(req: NextRequest) {
  try {
    const actor = authenticateRequest(req)
    await connectDb()
    const user = await User.findById(actor.id).lean()
    if (!user) {
      return NextResponse.json({ error: { code: 'NOT_FOUND', message: 'User not found.' } }, { status: 404 })
    }

    return NextResponse.json(
      {
        user: {
          id: String(user._id),
          userId: user.userId,
          volunteerCode: user.volunteerCode || null,
          email: user.email,
          phone: user.phone,
          name: user.name,
          vehicleType: user.vehicleType,
          vehicleNumber: user.vehicleNumber,
          licenseNumber: user.licenseNumber,
          photos: user.photos || [],
          emergencyContact: user.emergencyContact,
          status: user.status,
          approved: user.approved,
          approvalStatus: user.approvalStatus,
          available: user.available,
          currentLocation:
            Array.isArray(user.currentLocation?.coordinates) && user.currentLocation.coordinates.length === 2
              ? {
                  lng: user.currentLocation.coordinates[0],
                  lat: user.currentLocation.coordinates[1],
                }
              : null,
          currentLat: user.currentLat ?? null,
          currentLng: user.currentLng ?? null,
          lastSeen: user.lastSeen ?? null,
          volunteerProfile: user.volunteerProfile || null,
          driverProfile: user.driverProfile || null,
          role: user.role.toLowerCase(),
        },
      },
      { status: 200 },
    )
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unauthorized'
    return NextResponse.json({ error: { code: 'UNAUTHORIZED', message } }, { status: 401 })
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const actor = authenticateRequest(req)
    await connectDb()
    const body = await req.json()

    const updates: Record<string, string | boolean> = {}
    const numericUpdates: Record<string, number> = {}
    if (typeof body?.phone === 'string') updates.phone = body.phone.trim()
    if (typeof body?.vehicleType === 'string') updates.vehicleType = body.vehicleType.trim()
    if (typeof body?.vehicleNumber === 'string') updates.vehicleNumber = body.vehicleNumber.trim()
    if (typeof body?.licenseNumber === 'string') updates.licenseNumber = body.licenseNumber.trim()
    if (typeof body?.emergencyContact === 'string') updates.emergencyContact = body.emergencyContact.trim()
    if (typeof body?.available === 'boolean') updates.available = body.available
    if (typeof body?.vehicleType === 'string') updates['driverProfile.vehicleCategory'] = body.vehicleType.trim().toLowerCase()
    if (typeof body?.vehicleNumber === 'string') updates['driverProfile.vehicleNumber'] = body.vehicleNumber.trim().toUpperCase()
    if (typeof body?.available === 'boolean') {
      updates['driverProfile.availabilityStatus'] = body.available ? 'Available' : 'Offline'
    }
    if (Number.isFinite(Number(body?.currentLat)) && Number.isFinite(Number(body?.currentLng))) {
      numericUpdates.currentLat = Number(body.currentLat)
      numericUpdates.currentLng = Number(body.currentLng)
    }

    const updateDoc: Record<string, unknown> = {
      $set: {
        ...updates,
        ...numericUpdates,
        ...(Number.isFinite(numericUpdates.currentLat) && Number.isFinite(numericUpdates.currentLng)
          ? {
              currentLocation: {
                type: 'Point',
                coordinates: [numericUpdates.currentLng, numericUpdates.currentLat],
              },
              lastSeen: new Date(),
            }
          : typeof body?.available === 'boolean'
            ? {
                lastSeen: new Date(),
              }
            : {}),
      },
    }

    const user = await User.findByIdAndUpdate(actor.id, updateDoc, { new: true }).lean()
    if (!user) {
      return NextResponse.json({ error: { code: 'NOT_FOUND', message: 'User not found.' } }, { status: 404 })
    }

    return NextResponse.json(
      {
        user: {
          id: String(user._id),
          userId: user.userId,
          volunteerCode: user.volunteerCode || null,
          email: user.email,
          phone: user.phone,
          name: user.name,
          vehicleType: user.vehicleType,
          vehicleNumber: user.vehicleNumber,
          licenseNumber: user.licenseNumber,
          photos: user.photos || [],
          emergencyContact: user.emergencyContact,
          status: user.status,
          approved: user.approved,
          approvalStatus: user.approvalStatus,
          available: user.available,
          currentLocation:
            Array.isArray(user.currentLocation?.coordinates) && user.currentLocation.coordinates.length === 2
              ? {
                  lng: user.currentLocation.coordinates[0],
                  lat: user.currentLocation.coordinates[1],
                }
              : null,
          currentLat: user.currentLat ?? null,
          currentLng: user.currentLng ?? null,
          lastSeen: user.lastSeen ?? null,
          volunteerProfile: user.volunteerProfile || null,
          driverProfile: user.driverProfile || null,
          role: user.role.toLowerCase(),
        },
      },
      { status: 200 },
    )
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unauthorized'
    return NextResponse.json({ error: { code: 'UNAUTHORIZED', message } }, { status: 401 })
  }
}
