import { NextRequest, NextResponse } from 'next/server'
import { connectDb } from '@/lib/server/db'
import { authenticateRequest, assertRole } from '@/lib/server/auth'
import { User } from '@/lib/server/models/User'
import { emitRealtimeEvent } from '@/lib/server/realtime'

export async function GET(req: NextRequest) {
  try {
    const actor = authenticateRequest(req)
    assertRole(actor, ['driver'])
    await connectDb()

    const driver = await User.findById(actor.id).lean()
    if (!driver || driver.role !== 'Driver') {
      return NextResponse.json({ error: { code: 'NOT_FOUND', message: 'Driver not found.' } }, { status: 404 })
    }

    return NextResponse.json(
      {
        item: {
          available: driver.available,
          approved: driver.approved,
          approvalStatus: driver.approvalStatus,
          availabilityStatus: driver.driverProfile?.availabilityStatus || (driver.available ? 'Available' : 'Offline'),
          currentLat: driver.currentLat ?? null,
          currentLng: driver.currentLng ?? null,
          currentLocation:
            Array.isArray(driver.currentLocation?.coordinates) && driver.currentLocation.coordinates.length === 2
              ? {
                  lng: driver.currentLocation.coordinates[0],
                  lat: driver.currentLocation.coordinates[1],
                }
              : null,
          lastSeen: driver.lastSeen ?? null,
        },
      },
      { status: 200 },
    )
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unable to load driver availability'
    return NextResponse.json({ error: { code: 'REQUEST_FAILED', message } }, { status: 400 })
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const actor = authenticateRequest(req)
    assertRole(actor, ['driver'])
    await connectDb()

    const body = await req.json().catch(() => ({}))
    const available =
      typeof body?.available === 'boolean' ? body.available : undefined
    const currentLat = Number(body?.currentLat)
    const currentLng = Number(body?.currentLng)
    const hasCoordinates = Number.isFinite(currentLat) && Number.isFinite(currentLng)

    const driver = await User.findById(actor.id)
    if (!driver || driver.role !== 'Driver') {
      return NextResponse.json({ error: { code: 'NOT_FOUND', message: 'Driver not found.' } }, { status: 404 })
    }

    if (!driver.approved || driver.approvalStatus !== 'approved') {
      return NextResponse.json(
        { error: { code: 'FORBIDDEN', message: 'Your driver account is still waiting for admin approval.' } },
        { status: 403 },
      )
    }

    if (typeof available === 'boolean') {
      driver.available = available
    }

    if (driver.available && hasCoordinates) {
      driver.currentLat = currentLat
      driver.currentLng = currentLng
      driver.currentLocation = {
        type: 'Point',
        coordinates: [currentLng, currentLat],
      }
      driver.lastSeen = new Date()
    }

    if (!driver.available) {
      driver.currentLat = undefined
      driver.currentLng = undefined
      driver.currentLocation = undefined
      driver.lastSeen = new Date()
    }

    driver.driverProfile = {
      vehicleCategory: driver.vehicleType || driver.driverProfile?.vehicleCategory,
      vehicleNumber: driver.vehicleNumber || driver.driverProfile?.vehicleNumber,
      rating: driver.driverProfile?.rating ?? 5,
      totalRides: driver.driverProfile?.totalRides ?? 0,
      earnings: driver.driverProfile?.earnings ?? 0,
      availabilityStatus: driver.available ? 'Available' : 'Offline',
      alertPreferences: {
        browser: driver.driverProfile?.alertPreferences?.browser ?? true,
        beep: driver.driverProfile?.alertPreferences?.beep ?? true,
      },
      lastAlertedAt: driver.driverProfile?.lastAlertedAt,
    }

    await driver.save()

    await emitRealtimeEvent({
      event: 'driver_available_update',
      payload: {
        driverId: String(driver._id),
        name: driver.name || 'SOS Driver',
        available: driver.available,
        availabilityStatus: driver.driverProfile?.availabilityStatus || (driver.available ? 'Available' : 'Offline'),
        currentLat: driver.available ? driver.currentLat ?? null : null,
        currentLng: driver.available ? driver.currentLng ?? null : null,
        lastSeen: driver.lastSeen ?? null,
      },
      roles: ['admin'],
      userIds: [String(driver._id)],
    })

    return NextResponse.json(
      {
        item: {
          available: driver.available,
          approved: driver.approved,
          approvalStatus: driver.approvalStatus,
          availabilityStatus: driver.driverProfile?.availabilityStatus || (driver.available ? 'Available' : 'Offline'),
          currentLat: driver.currentLat ?? null,
          currentLng: driver.currentLng ?? null,
          currentLocation:
            driver.available && Array.isArray(driver.currentLocation?.coordinates)
              ? {
                  lng: driver.currentLocation.coordinates[0],
                  lat: driver.currentLocation.coordinates[1],
                }
              : null,
          lastSeen: driver.lastSeen ?? null,
        },
      },
      { status: 200 },
    )
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unable to update driver availability'
    return NextResponse.json({ error: { code: 'REQUEST_FAILED', message } }, { status: 400 })
  }
}
