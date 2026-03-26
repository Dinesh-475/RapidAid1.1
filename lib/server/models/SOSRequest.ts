import mongoose, { Schema, type InferSchemaType } from 'mongoose'

const sosRequestSchema = new Schema(
  {
    user_id: { type: Schema.Types.ObjectId, required: true, index: true, ref: 'User' },
    user_phone: { type: String, required: false },
    volunteer_id: { type: Schema.Types.ObjectId, required: false, index: true, ref: 'User' },
    volunteer_phone: { type: String, required: false },
    volunteer_vehicle_type: { type: String, required: false },
    volunteer_vehicle_number: { type: String, required: false },
    status: { type: String, required: true, enum: ['open', 'accepted', 'arrived', 'completed'], default: 'open' },
    lat: { type: Number, required: true },
    lng: { type: Number, required: true },
    notes: { type: String, required: false },
  },
  { timestamps: true, versionKey: false },
)

sosRequestSchema.index({ user_id: 1, createdAt: -1 })
sosRequestSchema.index({ volunteer_id: 1, createdAt: -1 })
sosRequestSchema.index({ status: 1, createdAt: -1 })

export type SOSRequestDocument = InferSchemaType<typeof sosRequestSchema> & {
  _id: mongoose.Types.ObjectId
}

export const SOSRequest =
  (mongoose.models.SOSRequest as mongoose.Model<SOSRequestDocument>) ||
  mongoose.model<SOSRequestDocument>('SOSRequest', sosRequestSchema)

