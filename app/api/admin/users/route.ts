import { NextRequest, NextResponse } from 'next/server'
import mongoose from 'mongoose'
import { connectDb } from '@/lib/server/db'
import { authenticateRequest, assertRole } from '@/lib/server/auth'
import { User } from '@/lib/server/models/User'
import { createActivityLog } from '@/lib/server/services/activity-log'

/**
 * POST /api/admin/users
 * Admin creates user/volunteer/admin and activity is logged.
 */
export async function POST(req: NextRequest) {
  try {
    const actor = authenticateRequest(req)
    assertRole(actor, ['admin'])
    await connectDb()

    const body = await req.json()
    const email = String(body?.email || '').trim().toLowerCase()
    const password = String(body?.password || '')
    const role = String(body?.role || '')
    const name = String(body?.name || '')

    if (!email || !password || !['User', 'Admin', 'Volunteer'].includes(role)) {
      return NextResponse.json({ error: { code: 'BAD_REQUEST', message: 'Invalid request payload.' } }, { status: 400 })
    }

    const created = await User.create({ email, password, role, name })

    await createActivityLog({
      actor: { id: actor.id, actorType: actor.actorType },
      action: role === 'Volunteer' ? 'volunteer_created' : 'user_created',
      targetId: String(created._id),
      targetModel: 'User',
    })

    return NextResponse.json({ item: created }, { status: 201 })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to create user'
    return NextResponse.json({ error: { code: 'REQUEST_FAILED', message } }, { status: 400 })
  }
}

/**
 * DELETE /api/admin/users?id=<userId>
 * Admin deletes user/volunteer/admin and activity is logged.
 */
export async function DELETE(req: NextRequest) {
  try {
    const actor = authenticateRequest(req)
    assertRole(actor, ['admin'])
    await connectDb()

    const { searchParams } = new URL(req.url)
    const id = searchParams.get('id')
    if (!id || !mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json({ error: { code: 'BAD_REQUEST', message: 'Valid id is required.' } }, { status: 400 })
    }

    const deleted = await User.findByIdAndDelete(id)
    if (!deleted) {
      return NextResponse.json({ error: { code: 'NOT_FOUND', message: 'User not found.' } }, { status: 404 })
    }

    await createActivityLog({
      actor: { id: actor.id, actorType: actor.actorType },
      action: deleted.role === 'Volunteer' ? 'volunteer_deleted' : 'user_deleted',
      targetId: String(deleted._id),
      targetModel: 'User',
    })

    return new NextResponse(null, { status: 204 })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to delete user'
    return NextResponse.json({ error: { code: 'REQUEST_FAILED', message } }, { status: 400 })
  }
}

