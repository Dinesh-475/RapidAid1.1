import { mkdir } from 'node:fs/promises'
import path from 'node:path'
import mongoose from 'mongoose'

declare global {
  // eslint-disable-next-line no-var
  var __mongoose_conn__: Promise<typeof mongoose> | undefined
  // eslint-disable-next-line no-var
  var __rapidaid_local_mongo_uri__: Promise<string> | undefined
  // eslint-disable-next-line no-var
  var __rapidaid_db_mode__: 'remote' | 'local' | undefined
  // eslint-disable-next-line no-var
  var __rapidaid_db_warned__: boolean | undefined
}

const DEFAULT_DB_NAME = 'rapidaid'

function canUseLocalFallback() {
  return process.env.NODE_ENV !== 'production' || process.env.ALLOW_LOCAL_DB_FALLBACK === 'true'
}

function isRecoverableMongoError(error: unknown) {
  const message = error instanceof Error ? error.message : String(error || '')
  return /missing mongodb_uri|authentication failed|bad auth|econnrefused|enotfound|timed out|topology|socket|server selection/i.test(
    message,
  )
}

async function connectWithUri(uri: string) {
  return mongoose.connect(uri, {
    dbName: process.env.MONGODB_DB || DEFAULT_DB_NAME,
  })
}

async function getLocalMongoUri() {
  if (!global.__rapidaid_local_mongo_uri__) {
    global.__rapidaid_local_mongo_uri__ = (async () => {
      const { MongoMemoryServer } = await import('mongodb-memory-server')
      const dbPath = path.join(process.cwd(), '.data', 'mongodb')
      await mkdir(dbPath, { recursive: true })
      const server = await MongoMemoryServer.create({
        instance: {
          dbName: process.env.MONGODB_DB || DEFAULT_DB_NAME,
          dbPath,
          storageEngine: 'wiredTiger',
        },
      })
      return server.getUri()
    })()
  }
  return global.__rapidaid_local_mongo_uri__
}

function warnLocalFallback(reason: string) {
  if (global.__rapidaid_db_warned__) return
  global.__rapidaid_db_warned__ = true
  console.warn(`[RapidAid] Falling back to local MongoDB for development: ${reason}`)
}

export async function connectDb() {
  if (mongoose.connection.readyState === 1) {
    return mongoose
  }

  if (!global.__mongoose_conn__) {
    global.__mongoose_conn__ = (async () => {
      const mongodbUri = process.env.MONGODB_URI?.trim()

      if (mongodbUri) {
        try {
          const connection = await connectWithUri(mongodbUri)
          global.__rapidaid_db_mode__ = 'remote'
          return connection
        } catch (error) {
          if (!canUseLocalFallback() || !isRecoverableMongoError(error)) {
            throw error
          }
          warnLocalFallback(error instanceof Error ? error.message : 'remote connection failed')
          try {
            await mongoose.disconnect()
          } catch {
            // Ignore cleanup noise before local fallback.
          }
        }
      } else if (!canUseLocalFallback()) {
        throw new Error('Missing MONGODB_URI environment variable')
      } else {
        warnLocalFallback('MONGODB_URI is missing')
      }

      const localMongoUri = await getLocalMongoUri()
      const connection = await connectWithUri(localMongoUri)
      global.__rapidaid_db_mode__ = 'local'
      return connection
    })().catch((error) => {
      global.__mongoose_conn__ = undefined
      throw error
    })
  }

  return global.__mongoose_conn__
}
