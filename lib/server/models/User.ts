import mongoose, { Schema, type InferSchemaType } from 'mongoose'
import bcrypt from 'bcrypt'

const userSchema = new Schema(
  {
    email: { type: String, required: true, unique: true, index: true, lowercase: true, trim: true },
    phone: { type: String, required: false, trim: true, index: true, unique: true, sparse: true },
    password: { type: String, required: true },
    role: { type: String, required: true, enum: ['User', 'Admin', 'Volunteer', 'Driver'], index: true },
    userId: { type: String, required: false, trim: true, unique: true, sparse: true, index: true },
    name: { type: String, required: false, trim: true },
    vehicleType: { type: String, required: false, trim: true },
    vehicleNumber: { type: String, required: false, trim: true },
    licenseNumber: { type: String, required: false, trim: true },
    emergencyContact: { type: String, required: false, trim: true },
    licensePhotoDataUrl: { type: String, required: false },
    photos: [{ type: String, required: false }],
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

export type UserDocument = InferSchemaType<typeof userSchema> & {
  _id: mongoose.Types.ObjectId
}

export const User =
  (mongoose.models.User as mongoose.Model<UserDocument>) ||
  mongoose.model<UserDocument>('User', userSchema)
