import { NextRequest, NextResponse } from 'next/server'
import { connectDb } from '@/lib/server/db'
import { findNearbyAvailableDrivers } from '@/lib/server/drivers'

export async function GET(req: NextRequest) {
  try {
    await connectDb()
    const { searchParams } = new URL(req.url)
    const lat = Number(searchParams.get('lat'))
    const lng = Number(searchParams.get('lng'))
    const radius = Number(searchParams.get('radius') || 5000)
    const limit = Number(searchParams.get('limit') || 5)

    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      return NextResponse.json(
        { error: { code: 'BAD_REQUEST', message: 'lat and lng are required.' } },
        { status: 400 },
      )
    }

    const drivers = await findNearbyAvailableDrivers({
      lat,
      lng,
      radiusMeters: Math.max(1, Math.min(radius, 10000)),
      limit: Math.max(1, Math.min(limit, 10)),
    })

    return NextResponse.json({ items: drivers }, { status: 200 })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to load nearby drivers'
    return NextResponse.json({ error: { code: 'REQUEST_FAILED', message } }, { status: 400 })
  }
}
