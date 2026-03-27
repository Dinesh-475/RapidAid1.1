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

export default model<IVolunteerLocation>('VolunteerLocation', VolunteerLocationSchema)
