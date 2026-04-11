import { NextRequest, NextResponse } from 'next/server'
import mongoose from 'mongoose'
import { connectDb } from '@/lib/server/db'
import { authenticateRequest, assertRole } from '@/lib/server/auth'
import { User } from '@/lib/server/models/User'
import { createActivityLog } from '@/lib/server/services/activity-log'
import { escapeRegex, getApprovalFlags, normalizeIndianPhone } from '@/lib/server/users'

export async function GET(req: NextRequest) {
  try {
    const actor = authenticateRequest(req)
    assertRole(actor, ['admin'])
    await connectDb()

    const { searchParams } = new URL(req.url)
    const search = String(searchParams.get('search') || '').trim()
    const role = String(searchParams.get('role') || 'all').trim().toLowerCase()
    const status = String(searchParams.get('status') || 'all').trim().toLowerCase()

    const query: Record<string, unknown> = {}
    if (role !== 'all') {
      const roleMap: Record<string, string> = {
        user: 'User',
        driver: 'Driver',
        volunteer: 'Volunteer',
        admin: 'Admin',
      }
      if (roleMap[role]) query.role = roleMap[role]
    }
    if (status !== 'all') {
      query.status = status
    }
    if (search) {
      const normalizedPhone = normalizeIndianPhone(search)
      const escapedSearch = escapeRegex(search)
      query.$or = [
        { name: { $regex: escapedSearch, $options: 'i' } },
        { email: { $regex: escapedSearch, $options: 'i' } },
        { userId: { $regex: escapedSearch, $options: 'i' } },
        { volunteerCode: { $regex: escapedSearch, $options: 'i' } },
        { phone: { $regex: normalizedPhone || escapedSearch, $options: 'i' } },
        { vehicleType: { $regex: escapedSearch, $options: 'i' } },
        { licenseNumber: { $regex: escapedSearch, $options: 'i' } },
        { emergencyContact: { $regex: normalizedPhone || escapedSearch, $options: 'i' } },
        { 'volunteerProfile.category': { $regex: escapedSearch, $options: 'i' } },
        { 'volunteerProfile.specialization': { $regex: escapedSearch, $options: 'i' } },
        { 'volunteerProfile.qualificationTitle': { $regex: escapedSearch, $options: 'i' } },
        { 'volunteerProfile.credentialNumber': { $regex: escapedSearch, $options: 'i' } },
        { 'volunteerProfile.idNumber': { $regex: escapedSearch, $options: 'i' } },
        { 'volunteerProfile.organizationName': { $regex: escapedSearch, $options: 'i' } },
        { 'volunteerProfile.city': { $regex: escapedSearch, $options: 'i' } },
        { 'volunteerProfile.state': { $regex: escapedSearch, $options: 'i' } },
        { 'volunteerProfile.occupation': { $regex: escapedSearch, $options: 'i' } },
        { 'volunteerProfile.bloodGroup': { $regex: escapedSearch, $options: 'i' } },
      ]
    }

    const users = await User.find(query).sort({ createdAt: -1 }).lean()
    return NextResponse.json(
      {
        items: users.map((user) => ({
          id: String(user._id),
          userId: user.userId,
          volunteerCode: user.volunteerCode || null,
          role: user.role.toLowerCase(),
          name: user.name,
          phone: user.phone,
          email: user.email,
          vehicleType: user.vehicleType || null,
          licenseNumber: user.licenseNumber || null,
          emergencyContact: user.emergencyContact || null,
          photos: user.photos || [],
          volunteerProfile: user.volunteerProfile
            ? {
                category: user.volunteerProfile.category || null,
                specialization: user.volunteerProfile.specialization || null,
                qualificationTitle: user.volunteerProfile.qualificationTitle || null,
                credentialNumber: user.volunteerProfile.credentialNumber || null,
                idNumber: user.volunteerProfile.idNumber || null,
                organizationName: user.volunteerProfile.organizationName || null,
                addressLine1: user.volunteerProfile.addressLine1 || null,
                addressLine2: user.volunteerProfile.addressLine2 || null,
                city: user.volunteerProfile.city || null,
                state: user.volunteerProfile.state || null,
                postalCode: user.volunteerProfile.postalCode || null,
                latitude: typeof user.volunteerProfile.latitude === 'number' ? user.volunteerProfile.latitude : null,
                longitude: typeof user.volunteerProfile.longitude === 'number' ? user.volunteerProfile.longitude : null,
                bloodGroup: user.volunteerProfile.bloodGroup || null,
                occupation: user.volunteerProfile.occupation || null,
                documentUrls: user.volunteerProfile.documentUrls || [],
                submittedAt: user.volunteerProfile.submittedAt || null,
              }
            : null,
          passwordStatus: 'Stored securely and not viewable',
          status: user.status || 'pending',
          approvedBy: user.approvedBy ? String(user.approvedBy) : null,
          approvedAt: user.approvedAt || null,
          createdAt: user.createdAt,
          lastSeen: user.lastSeen || null,
          loginHistory: user.loginHistory || [],
          currentLat: user.currentLat ?? null,
          currentLng: user.currentLng ?? null,
          available: user.available,
        })),
      },
      { status: 200 },
    )
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to load users'
    return NextResponse.json({ error: { code: 'REQUEST_FAILED', message } }, { status: 400 })
  }
}

/**
 * POST /api/admin/users
 * Admin creates user/volunteer/driver/admin and activity is logged.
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

    if (!email || !password || !['User', 'Admin', 'Volunteer', 'Driver'].includes(role)) {
      return NextResponse.json({ error: { code: 'BAD_REQUEST', message: 'Invalid request payload.' } }, { status: 400 })
    }

    const created = await User.create({ email, password, role, name })
    const actionByRole: Record<string, string> = {
      Volunteer: 'volunteer_created',
      Driver: 'driver_created',
      Admin: 'admin_created',
      User: 'user_created',
    }

    await createActivityLog({
      actor: { id: actor.id, actorType: actor.actorType },
      action: actionByRole[role] || 'user_created',
      targetId: String(created._id),
      targetModel: 'User',
    })

    return NextResponse.json({ item: created }, { status: 201 })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to create user'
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

    if (!id || !mongoose.Types.ObjectId.isValid(id) || !['approve', 'reject', 'block'].includes(action)) {
      return NextResponse.json({ error: { code: 'BAD_REQUEST', message: 'Valid id and action are required.' } }, { status: 400 })
    }

    const existing = await User.findById(id).select('role').lean()
    if (!existing) {
      return NextResponse.json({ error: { code: 'NOT_FOUND', message: 'User not found.' } }, { status: 404 })
    }

    const nextStatus = action === 'approve' ? 'approved' : action === 'reject' ? 'rejected' : 'blocked'
    const approvalFlags = getApprovalFlags(nextStatus)
    const $set: Record<string, unknown> = {
      status: nextStatus,
      approved: approvalFlags.approved,
      approvalStatus: approvalFlags.approvalStatus,
      available: false,
    }
    const $unset: Record<string, 1> = {}

    if (existing.role === 'Driver') {
      $set['driverProfile.availabilityStatus'] = 'Offline'
    }

    if (action === 'approve') {
      $set.approvedBy = new mongoose.Types.ObjectId(actor.id)
      $set.approvedAt = new Date()
    } else {
      $unset.approvedBy = 1
      $unset.approvedAt = 1
      $unset.currentLat = 1
      $unset.currentLng = 1
      $unset.currentLocation = 1
    }

    const updateDoc = Object.keys($unset).length > 0 ? { $set, $unset } : { $set }
    const updated = await User.findByIdAndUpdate(id, updateDoc, { new: true }).lean()
    if (!updated) {
      return NextResponse.json({ error: { code: 'NOT_FOUND', message: 'User not found.' } }, { status: 404 })
    }

    await createActivityLog({
      actor: { id: actor.id, actorType: actor.actorType },
      action: action === 'approve' ? 'user_approved' : action === 'reject' ? 'user_rejected' : 'user_blocked',
      targetId: String(updated._id),
      targetModel: 'User',
    })

    return NextResponse.json(
      {
        item: {
          id: String(updated._id),
          userId: updated.userId,
          status: updated.status,
          approvalStatus: updated.approvalStatus,
          approved: updated.approved,
          available: updated.available,
          approvedBy: updated.approvedBy ? String(updated.approvedBy) : null,
          approvedAt: updated.approvedAt || null,
          currentLat: updated.available ? updated.currentLat ?? null : null,
          currentLng: updated.available ? updated.currentLng ?? null : null,
        },
      },
      { status: 200 },
    )
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to update user'
    return NextResponse.json({ error: { code: 'REQUEST_FAILED', message } }, { status: 400 })
  }
}

/**
 * DELETE /api/admin/users?id=<userId>
 * Admin deletes user/volunteer/driver/admin and activity is logged.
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

    const actionByRole: Record<string, string> = {
      Volunteer: 'volunteer_deleted',
      Driver: 'driver_deleted',
      Admin: 'admin_deleted',
      User: 'user_deleted',
    }

    await createActivityLog({
      actor: { id: actor.id, actorType: actor.actorType },
      action: actionByRole[String(deleted.role)] || 'user_deleted',
      targetId: String(deleted._id),
      targetModel: 'User',
    })

    return new NextResponse(null, { status: 204 })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to delete user'
    return NextResponse.json({ error: { code: 'REQUEST_FAILED', message } }, { status: 400 })
  }
}
