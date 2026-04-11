import mongoose, { Schema, type InferSchemaType } from 'mongoose'
import bcrypt from 'bcrypt'

const locationPointSchema = new Schema(
  {
    type: { type: String, enum: ['Point'], default: 'Point' },
    coordinates: {
      type: [Number],
      required: false,
      validate: {
        validator: (value: number[] | undefined) => !value || value.length === 2,
        message: 'coordinates must include longitude and latitude',
      },
    },
  },
  { _id: false },
)

const volunteerProfileSchema = new Schema(
  {
    category: { type: String, required: false, trim: true, lowercase: true, index: true },
    specialization: { type: String, required: false, trim: true },
    qualificationTitle: { type: String, required: false, trim: true },
    credentialNumber: { type: String, required: false, trim: true },
    idNumber: { type: String, required: false, trim: true },
    organizationName: { type: String, required: false, trim: true },
    addressLine1: { type: String, required: false, trim: true },
    addressLine2: { type: String, required: false, trim: true },
    city: { type: String, required: false, trim: true },
    state: { type: String, required: false, trim: true },
    postalCode: { type: String, required: false, trim: true },
    latitude: { type: Number, required: false },
    longitude: { type: Number, required: false },
    bloodGroup: { type: String, required: false, trim: true },
    occupation: { type: String, required: false, trim: true },
    documentUrls: [{ type: String, required: false }],
    submittedAt: { type: Date, required: false },
  },
  { _id: false },
)

const driverProfileSchema = new Schema(
  {
    vehicleCategory: { type: String, required: false, trim: true, lowercase: true },
    vehicleNumber: { type: String, required: false, trim: true, uppercase: true },
    rating: { type: Number, required: true, default: 5, min: 0, max: 5 },
    totalRides: { type: Number, required: true, default: 0, min: 0 },
    earnings: { type: Number, required: true, default: 0, min: 0 },
    availabilityStatus: {
      type: String,
      required: true,
      enum: ['Available', 'Busy', 'Offline'],
      index: true,
      default: 'Offline',
    },
    alertPreferences: {
      browser: { type: Boolean, required: true, default: true },
      beep: { type: Boolean, required: true, default: true },
    },
    lastAlertedAt: { type: Date, required: false },
  },
  { _id: false },
)

const userSchema = new Schema(
  {
    email: { type: String, required: true, unique: true, index: true, lowercase: true, trim: true },
    phone: { type: String, required: false, trim: true, index: true, unique: true, sparse: true },
    password: { type: String, required: true },
    role: { type: String, required: true, enum: ['User', 'Admin', 'Volunteer', 'Driver'], index: true },
    userId: { type: String, required: false, trim: true, unique: true, sparse: true, index: true },
    volunteerCode: {
      type: String,
      required: false,
      trim: true,
      unique: true,
      sparse: true,
      index: true,
      match: /^\d{6}$/,
    },
    name: { type: String, required: false, trim: true },
    vehicleType: { type: String, required: false, trim: true },
    vehicleNumber: { type: String, required: false, trim: true },
    licenseNumber: { type: String, required: false, trim: true },
    emergencyContact: { type: String, required: false, trim: true },
    licensePhotoDataUrl: { type: String, required: false },
    photos: [{ type: String, required: false }],
    volunteerProfile: { type: volunteerProfileSchema, required: false },
    driverProfile: { type: driverProfileSchema, required: false },
    status: {
      type: String,
      required: true,
      enum: ['pending', 'approved', 'rejected', 'blocked'],
      index: true,
      default: function defaultStatus(this: { role?: string }) {
        return this.role === 'Admin' ? 'approved' : 'pending'
      },
    },
    approved: {
      type: Boolean,
      required: true,
      index: true,
      default: function defaultApproved(this: { role?: string }) {
        return this.role === 'Admin'
      },
    },
    approvalStatus: {
      type: String,
      required: true,
      enum: ['pending', 'approved', 'rejected'],
      index: true,
      default: function defaultApprovalStatus(this: { role?: string }) {
        return this.role === 'Admin' ? 'approved' : 'pending'
      },
    },
    available: {
      type: Boolean,
      required: true,
      default: function defaultAvailable(this: { role?: string }) {
        return this.role === 'Admin' ? true : false
      },
      index: true,
    },
    currentLat: { type: Number, required: false },
    currentLng: { type: Number, required: false },
    currentLocation: { type: locationPointSchema, required: false },
    approvedBy: { type: Schema.Types.ObjectId, required: false, ref: 'User' },
    approvedAt: { type: Date, required: false },
    lastSeen: { type: Date, required: false, index: true },
    loginHistory: [
      new Schema(
        {
          loggedInAt: { type: Date, required: true },
          ip: { type: String, required: false, trim: true },
          userAgent: { type: String, required: false, trim: true },
        },
        { _id: false },
      ),
    ],
  },
  { timestamps: true, versionKey: false },
)

userSchema.pre('save', async function hashPassword() {
  if (!this.isModified('password')) return
  this.password = await bcrypt.hash(this.password, 12)
})

userSchema.pre('save', function syncResponderState() {
  if (Number.isFinite(this.currentLat) && Number.isFinite(this.currentLng)) {
    const currentLat = Number(this.currentLat)
    const currentLng = Number(this.currentLng)
    this.currentLocation = {
      type: 'Point',
      coordinates: [currentLng, currentLat],
    }
  } else if (!Array.isArray(this.currentLocation?.coordinates) || this.currentLocation.coordinates.length !== 2) {
    this.currentLocation = undefined
  }

  if (this.role === 'Driver') {
    if (!this.driverProfile) {
      this.driverProfile = {
        vehicleCategory: this.vehicleType || undefined,
        vehicleNumber: this.vehicleNumber || undefined,
        rating: 5,
        totalRides: 0,
        earnings: 0,
        availabilityStatus: this.available ? 'Available' : 'Offline',
        alertPreferences: { browser: true, beep: true },
      }
    } else {
      this.driverProfile.vehicleCategory = this.vehicleType || this.driverProfile.vehicleCategory
      this.driverProfile.vehicleNumber = this.vehicleNumber || this.driverProfile.vehicleNumber
      if (!this.driverProfile.availabilityStatus) {
        this.driverProfile.availabilityStatus = this.available ? 'Available' : 'Offline'
      }
    }
  }
})

// ✅ PHASE 2 – Rich responder indexes for fast availability and live map lookups.
userSchema.index({ currentLocation: '2dsphere' }, { sparse: true })
userSchema.index({ role: 1, approved: 1, approvalStatus: 1, available: 1, lastSeen: -1 })
userSchema.index({ role: 1, 'driverProfile.availabilityStatus': 1, lastSeen: -1 })
userSchema.index({ role: 1, 'volunteerProfile.category': 1, available: 1 })
userSchema.index({ role: 1, volunteerCode: 1 }, { unique: true, sparse: true })

export type UserDocument = InferSchemaType<typeof userSchema> & {
  _id: mongoose.Types.ObjectId
}

export const User =
  (mongoose.models.User as mongoose.Model<UserDocument>) ||
  mongoose.model<UserDocument>('User', userSchema)
