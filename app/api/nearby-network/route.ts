import { NextRequest, NextResponse } from 'next/server'
import { connectDb } from '@/lib/server/db'
import { findNearbyNetwork } from '@/lib/server/nearby-network'

// ✅ PHASE 3 – FREE NEARBY NETWORK FEED FOR LEAFLET MAPS
export async function GET(req: NextRequest) {
  try {
    await connectDb()

    const { searchParams } = new URL(req.url)
    const lat = Number(searchParams.get('lat'))
    const lng = Number(searchParams.get('lng'))
    const radius = Number(searchParams.get('radius') || 5000)
    const limit = Number(searchParams.get('limit') || 6)
    const excludeUserId = String(searchParams.get('excludeUserId') || '').trim() || null

    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      return NextResponse.json(
        { error: { code: 'BAD_REQUEST', message: 'lat and lng are required.' } },
        { status: 400 },
      )
    }

    const network = await findNearbyNetwork({
      lat,
      lng,
      radiusMeters: Math.max(250, Math.min(radius, 10000)),
      limitPerRole: Math.max(1, Math.min(limit, 12)),
      excludeUserId,
    })

    return NextResponse.json(network, { status: 200 })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to load nearby network'
    return NextResponse.json({ error: { code: 'REQUEST_FAILED', message } }, { status: 400 })
  }
}
