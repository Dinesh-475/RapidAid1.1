import mongoose, { Schema, type InferSchemaType } from 'mongoose'
import { SOS_STATUS_VALUES } from '@/lib/sos'

const sosRequestSchema = new Schema(
  {
    user_id: { type: Schema.Types.ObjectId, required: true, index: true, ref: 'User' },
    user_phone: { type: String, required: false },
    volunteer_id: { type: Schema.Types.ObjectId, required: false, index: true, ref: 'User' },
    assigned_volunteer_id: { type: Schema.Types.ObjectId, required: false, index: true, ref: 'User' },
    assigned_driver_id: { type: Schema.Types.ObjectId, required: false, index: true, ref: 'User' },
    rejected_responder_ids: [{ type: Schema.Types.ObjectId, required: false, ref: 'User' }],
    responder_type: { type: String, required: false, enum: ['volunteer', 'driver'] },
    responder_name: { type: String, required: false, trim: true },
    volunteer_phone: { type: String, required: false },
    volunteer_vehicle_type: { type: String, required: false },
    volunteer_vehicle_number: { type: String, required: false },
    status: { type: String, required: true, enum: SOS_STATUS_VALUES, default: 'pending' },
    lat: { type: Number, required: false },
    lng: { type: Number, required: false },
    notes: { type: String, required: false },
    triage: {
      helpingSomeoneElse: { type: Boolean, required: false, default: false },
      gender: { type: String, required: false, trim: true },
      approximateAge: { type: Number, required: false },
      injuryType: { type: String, required: false, trim: true },
      bleedingLevel: { type: String, required: false, trim: true },
      consciousness: { type: String, required: false, trim: true },
      breathingStatus: { type: String, required: false, trim: true },
      timeSinceIncident: { type: String, required: false, trim: true },
      notes: { type: String, required: false, trim: true },
      derivedSeverity: { type: String, required: false, trim: true },
      timestamp: { type: Date, required: false },
      location: {
        lat: { type: Number, required: false },
        lng: { type: Number, required: false },
        address: { type: String, required: false, trim: true },
      },
      selectedHospital: {
        placeId: { type: String, required: false, trim: true },
        name: { type: String, required: false, trim: true },
        address: { type: String, required: false, trim: true },
        phone: { type: String, required: false, trim: true },
        lat: { type: Number, required: false },
        lng: { type: Number, required: false },
      },
    },
    assigned_at: { type: Date, required: false },
    pickup_arrived_at: { type: Date, required: false },
    pickup_confirmed_at: { type: Date, required: false },
    ride_start_at: { type: Date, required: false },
    ride_end_at: { type: Date, required: false },
    hospital_place_id: { type: String, required: false, trim: true },
    hospital_name: { type: String, required: false, trim: true },
    hospital_address: { type: String, required: false, trim: true },
    hospital_lat: { type: Number, required: false },
    hospital_lng: { type: Number, required: false },
    cancelled_at: { type: Date, required: false },
    cancellation_reason: { type: String, required: false, trim: true },
  },
  { timestamps: true, versionKey: false },
)

sosRequestSchema.index({ user_id: 1, createdAt: -1 })
sosRequestSchema.index({ volunteer_id: 1, createdAt: -1 })
sosRequestSchema.index({ status: 1, createdAt: -1 })
sosRequestSchema.index({ status: 1, rejected_responder_ids: 1, createdAt: -1 })

export type SOSRequestDocument = InferSchemaType<typeof sosRequestSchema> & {
  _id: mongoose.Types.ObjectId
}

export const SOSRequest =
  (mongoose.models.SOSRequest as mongoose.Model<SOSRequestDocument>) ||
  mongoose.model<SOSRequestDocument>('SOSRequest', sosRequestSchema)
