import mongoose, { Schema, type InferSchemaType } from 'mongoose'

const actorTypeEnum = ['User', 'Volunteer', 'Driver', 'Admin'] as const

const activityLogSchema = new Schema(
  {
    actor_id: { type: Schema.Types.ObjectId, required: true, index: true, ref: 'User' },
    actor_type: { type: String, required: true, enum: actorTypeEnum, index: true },
    action: { type: String, required: true, index: true },
    target_id: { type: Schema.Types.ObjectId, required: false, index: true, refPath: 'target_model' },
    target_model: { type: String, required: false },
    sos_owner_id: { type: Schema.Types.ObjectId, required: false, index: true, ref: 'User' },
    lat: { type: Number, required: false },
    lng: { type: Number, required: false },
  },
  {
    timestamps: { createdAt: 'timestamp', updatedAt: false },
    versionKey: false,
  },
)

activityLogSchema.index({ timestamp: -1 })
activityLogSchema.index({ action: 1, timestamp: -1 })
activityLogSchema.index({ actor_id: 1, timestamp: -1 })
activityLogSchema.index({ sos_owner_id: 1, timestamp: -1 })

export type ActivityLogDocument = InferSchemaType<typeof activityLogSchema> & {
  _id: mongoose.Types.ObjectId
}

export const ActivityLog =
  (mongoose.models.ActivityLog as mongoose.Model<ActivityLogDocument>) ||
  mongoose.model<ActivityLogDocument>('ActivityLog', activityLogSchema)
