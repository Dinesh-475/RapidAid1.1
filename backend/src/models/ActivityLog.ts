import { Schema, model, type Types } from 'mongoose'

export type ActorType = 'User' | 'Volunteer' | 'Admin'
export type ActionType =
  | 'sos_sent'
  | 'sos_accepted'
  | 'sos_arrived'
  | 'sos_completed'
  | 'user_created'
  | 'user_deleted'
  | 'volunteer_created'
  | 'volunteer_deleted'

export interface IActivityLog {
  actor_id: Types.ObjectId
  actor_type: ActorType
  action: ActionType
  target_id?: Types.ObjectId
  lat?: number
  lng?: number
  timestamp: Date
}

const ActivityLogSchema = new Schema<IActivityLog>({
  actor_id: { type: Schema.Types.ObjectId as any, required: true },
  actor_type: { type: String, enum: ['User', 'Volunteer', 'Admin'], required: true },
  action: { type: String, required: true },
  target_id: { type: Schema.Types.ObjectId as any },
  lat: { type: Number },
  lng: { type: Number },
  timestamp: { type: Date, default: Date.now },
})

// ✅ PHASE 1 – Audit log indexes for admin timelines and filtering
ActivityLogSchema.index({ actor_id: 1, timestamp: -1 })
ActivityLogSchema.index({ actor_type: 1, action: 1, timestamp: -1 })
ActivityLogSchema.index({ target_id: 1, timestamp: -1 })

export default model<IActivityLog>('ActivityLog', ActivityLogSchema)
