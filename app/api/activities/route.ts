import { NextRequest, NextResponse } from 'next/server'
import mongoose from 'mongoose'
import { connectDb } from '@/lib/server/db'
import { ActivityLog } from '@/lib/server/models/ActivityLog'
import { authenticateRequest, assertRole } from '@/lib/server/auth'

function badRequest(message: string) {
  return NextResponse.json({ error: { code: 'BAD_REQUEST', message } }, { status: 400 })
}

export async function GET(req: NextRequest) {
  try {
    const actor = authenticateRequest(req)
    assertRole(actor, ['admin'])
    await connectDb()

    const { searchParams } = new URL(req.url)
    const actorId = searchParams.get('actor_id')
    const actorType = searchParams.get('actor_type')
    const action = searchParams.get('action')
    const from = searchParams.get('from')
    const to = searchParams.get('to')
    const limit = Math.min(Number(searchParams.get('limit') || 50), 200)

    const query: Record<string, unknown> = {}

    if (actorId) {
      if (!mongoose.Types.ObjectId.isValid(actorId)) {
        return badRequest('Invalid actor_id')
      }
      query.actor_id = new mongoose.Types.ObjectId(actorId)
    }

    if (actorType) query.actor_type = actorType
    if (action) query.action = action

    if (from || to) {
      query.timestamp = {}
      if (from) (query.timestamp as Record<string, Date>).$gte = new Date(from)
      if (to) (query.timestamp as Record<string, Date>).$lte = new Date(to)
    }

    const items = await ActivityLog.find(query as any).sort({ timestamp: -1 }).limit(limit).lean()
    return NextResponse.json({ items }, { status: 200 })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unauthorized'
    const status = message === 'Forbidden' ? 403 : message.includes('token') ? 401 : 500
    return NextResponse.json(
      { error: { code: status === 500 ? 'INTERNAL_ERROR' : 'UNAUTHORIZED', message } },
      { status },
    )
  }
}
