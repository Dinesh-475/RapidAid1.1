import { Schema, model, type Types } from 'mongoose'

export type DriverAvailability = 'Available' | 'Busy' | 'Offline'
export type DriverVehicleType = 'Car' | 'Bike' | 'Ambulance'

export interface IDriver {
  userId?: Types.ObjectId
  fullName: string
  phone: string
  email: string
  photo?: string
  vehicleType: DriverVehicleType
  vehicleNumber: string
  licenseNumber: string
  rating: number
  availability: DriverAvailability
  currentLocation?: {
    type: 'Point'
    coordinates: [number, number]
  }
  totalRides: number
  earnings: number
  lastSeen?: Date
  createdAt: Date
  updatedAt: Date
}

const DriverSchema = new Schema<IDriver>(
  {
    userId: { type: Schema.Types.ObjectId as any, ref: 'User', required: false, index: true },
    fullName: { type: String, required: true, trim: true },
    phone: { type: String, required: true, trim: true, unique: true, index: true },
    email: { type: String, required: true, trim: true, lowercase: true, unique: true, index: true },
    photo: { type: String, required: false },
    vehicleType: { type: String, required: true, enum: ['Car', 'Bike', 'Ambulance'] },
    vehicleNumber: { type: String, required: true, trim: true, uppercase: true },
    licenseNumber: { type: String, required: true, trim: true, uppercase: true },
    rating: { type: Number, required: true, default: 5, min: 0, max: 5 },
    availability: { type: String, required: true, enum: ['Available', 'Busy', 'Offline'], default: 'Offline' },
    currentLocation: {
      type: {
        type: String,
        enum: ['Point'],
        default: 'Point',
      },
      coordinates: {
        type: [Number],
        required: false,
      },
    },
    totalRides: { type: Number, required: true, default: 0, min: 0 },
    earnings: { type: Number, required: true, default: 0, min: 0 },
    lastSeen: { type: Date, required: false, index: true },
  },
  { timestamps: true, versionKey: false },
)

// ✅ PHASE 2 – Dedicated driver collection for future realtime/admin expansion.
DriverSchema.index({ currentLocation: '2dsphere' }, { sparse: true })
DriverSchema.index({ availability: 1, lastSeen: -1 })
DriverSchema.index({ vehicleType: 1, availability: 1, rating: -1 })

export default model<IDriver>('Driver', DriverSchema)
