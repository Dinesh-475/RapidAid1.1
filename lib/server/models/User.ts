import mongoose, { Schema, type InferSchemaType } from 'mongoose'
import bcrypt from 'bcrypt'

const userSchema = new Schema(
  {
    email: { type: String, required: true, unique: true, index: true, lowercase: true, trim: true },
    phone: { type: String, required: false, trim: true, index: true },
    password: { type: String, required: true },
    role: { type: String, required: true, enum: ['User', 'Admin', 'Volunteer'], index: true },
    name: { type: String, required: false, trim: true },
    vehicleType: { type: String, required: false, trim: true },
    vehicleNumber: { type: String, required: false, trim: true },
  },
  { timestamps: true, versionKey: false },
)

userSchema.pre('save', async function hashPassword(next) {
  if (!this.isModified('password')) return next()
  this.password = await bcrypt.hash(this.password, 12)
  next()
})

export type UserDocument = InferSchemaType<typeof userSchema> & {
  _id: mongoose.Types.ObjectId
}

export const User =
  (mongoose.models.User as mongoose.Model<UserDocument>) ||
  mongoose.model<UserDocument>('User', userSchema)

