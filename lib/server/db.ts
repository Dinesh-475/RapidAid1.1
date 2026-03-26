import mongoose from 'mongoose'

const MONGODB_URI = process.env.MONGODB_URI

if (!MONGODB_URI) {
  throw new Error('Missing MONGODB_URI environment variable')
}

declare global {
  // eslint-disable-next-line no-var
  var __mongoose_conn__: Promise<typeof mongoose> | undefined
}

export async function connectDb() {
  if (!global.__mongoose_conn__) {
    global.__mongoose_conn__ = mongoose.connect(MONGODB_URI, {
      dbName: process.env.MONGODB_DB || 'rapidaid',
    })
  }
  return global.__mongoose_conn__
}

