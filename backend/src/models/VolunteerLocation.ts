import { Schema, model, type Types } from 'mongoose'

export interface IVolunteerLocation {
  volunteerId: Types.ObjectId
  lat: number
  lng: number
  timestamp: Date
}

const VolunteerLocationSchema = new Schema<IVolunteerLocation>({
  volunteerId: { type: Schema.Types.ObjectId as any, ref: 'User', required: true },
  lat: { type: Number, required: true },
  lng: { type: Number, required: true },
  timestamp: { type: Date, default: Date.now },
})

// ✅ PHASE 1 – Query indexes for responder location lookups
VolunteerLocationSchema.index({ volunteerId: 1, timestamp: -1 })
VolunteerLocationSchema.index({ timestamp: -1 })
VolunteerLocationSchema.index({ lat: 1, lng: 1 })

export default model<IVolunteerLocation>('VolunteerLocation', VolunteerLocationSchema)
