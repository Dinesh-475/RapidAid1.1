import mongoose from 'mongoose'
import { connectDb } from '@/lib/server/db'
import { ActivityLog } from '@/lib/server/models/ActivityLog'
import type { ActorType } from '@/lib/server/auth'

type CreateActivityInput = {
  actor: {
    id: string
    actorType: ActorType
  }
  action: string
  targetId?: string
  targetModel?: string
  sosOwnerId?: string
  lat?: number
  lng?: number
}

/**
 * Centralized activity logger used by API route handlers.
 */
export async function createActivityLog({
  actor,
  action,
  targetId,
  targetModel,
  sosOwnerId,
  lat,
  lng,
}: CreateActivityInput) {
  await connectDb()

  const doc = await ActivityLog.create({
    actor_id: new mongoose.Types.ObjectId(actor.id),
    actor_type: actor.actorType,
    action,
    target_id: targetId ? new mongoose.Types.ObjectId(targetId) : undefined,
    target_model: targetModel,
    sos_owner_id: sosOwnerId ? new mongoose.Types.ObjectId(sosOwnerId) : undefined,
    lat,
    lng,
  } as any)

  return doc
}
