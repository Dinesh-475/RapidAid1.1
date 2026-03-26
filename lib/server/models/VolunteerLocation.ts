import mongoose, { Schema, type InferSchemaType } from 'mongoose'

const volunteerLocationSchema = new Schema(
  {
    sos_id: { type: Schema.Types.ObjectId, required: true, index: true, ref: 'SOSRequest' },
    volunteer_id: { type: Schema.Types.ObjectId, required: true, index: true, ref: 'User' },
    lat: { type: Number, required: true },
    lng: { type: Number, required: true },
  },
  { timestamps: { createdAt: false, updatedAt: 'updated_at' }, versionKey: false },
)

volunteerLocationSchema.index({ sos_id: 1, volunteer_id: 1 }, { unique: true })

export type VolunteerLocationDocument = InferSchemaType<typeof volunteerLocationSchema> & {
  _id: mongoose.Types.ObjectId
}

export const VolunteerLocation =
  (mongoose.models.VolunteerLocation as mongoose.Model<VolunteerLocationDocument>) ||
  mongoose.model<VolunteerLocationDocument>('VolunteerLocation', volunteerLocationSchema)

