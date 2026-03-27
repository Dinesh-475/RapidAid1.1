import http from 'http'
import express from 'express'
import cors from 'cors'
import dotenv from 'dotenv'
import jwt from 'jsonwebtoken'
import mongoose from 'mongoose'
import { Server as SocketIOServer, type Socket } from 'socket.io'
import { z } from 'zod'

// ✅ PHASE 1 – Realtime backend hardening, validation, and throttled live events
dotenv.config()
dotenv.config({ path: `${__dirname}/../.env` })

type SocketActor = {
  id: string
  role: 'user' | 'volunteer' | 'driver' | 'admin'
}

type RealtimePayload = Record<string, unknown> & {
  sosId?: string
  rideId?: string
  userId?: string
  driverId?: string
  lat?: number
  lng?: number
}

type AuthenticatedSocket = Socket & {
  data: Socket['data'] & {
    actor?: SocketActor
    lastLocationEmitAt?: number
  }
}

const emitRequestSchema = z.object({
  event: z.string().trim().min(1).max(120),
  payload: z.record(z.string(), z.unknown()).default({}),
  userIds: z.array(z.string().trim().min(1).max(120)).max(100).default([]),
  roles: z.array(z.string().trim().min(1).max(40)).max(20).default([]),
  sosId: z.string().trim().min(1).max(120).nullable().optional().default(null),
})

const joinValueSchema = z.union([
  z.string().trim().min(1).max(120),
  z.object({
    roomId: z.string().trim().min(1).max(120).optional(),
    sosId: z.string().trim().min(1).max(120).optional(),
    role: z.string().trim().min(1).max(40).optional(),
    userId: z.string().trim().min(1).max(120).optional(),
  }),
])

const locationPayloadSchema = z
  .object({
    sosId: z.string().trim().min(1).max(120).optional(),
    rideId: z.string().trim().min(1).max(120).optional(),
    userId: z.string().trim().min(1).max(120).optional(),
    driverId: z.string().trim().min(1).max(120).optional(),
    lat: z.number().finite(),
    lng: z.number().finite(),
    heading: z.number().finite().optional(),
    speed: z.number().finite().optional(),
    timestamp: z.union([z.string(), z.number()]).optional(),
  })
  .catchall(z.unknown())
  .refine((payload) => Boolean(payload.sosId || payload.rideId), {
    message: 'sosId or rideId is required',
  })

const genericPayloadSchema = z.object({}).catchall(z.unknown())
const MIN_LOCATION_EMIT_MS = 5000

function getAllowedOrigins() {
  const configured = String(process.env.CORS_ORIGIN || process.env.FRONTEND_URL || '*')
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean)

  return configured.length > 0 ? configured : ['*']
}

function getJwtSecret() {
  return process.env.JWT_ACCESS_SECRET || process.env.JWT_SECRET || ''
}

function normalizeRole(value: unknown): SocketActor['role'] | null {
  const role = String(value || '')
    .trim()
    .toLowerCase()
  if (role === 'user' || role === 'volunteer' || role === 'driver' || role === 'admin') {
    return role
  }
  return null
}

function extractBearerToken(rawValue: unknown) {
  const value = String(rawValue || '').trim()
  if (!value) return ''
  return value.replace(/^Bearer\s+/i, '').trim()
}

function extractJoinValue(raw: unknown, key: 'sosId' | 'role' | 'userId') {
  const parsed = joinValueSchema.safeParse(raw)
  if (!parsed.success) return null

  if (typeof parsed.data === 'string') return parsed.data
  return parsed.data[key] || parsed.data.roomId || null
}

function verifyActorFromToken(token: string): SocketActor | null {
  const secret = getJwtSecret()
  if (!secret || !token) return null

  try {
    const payload = jwt.verify(token, secret) as {
      sub?: string
      id?: string
      role?: string
    }
    const id = String(payload.sub || payload.id || '').trim()
    const role = normalizeRole(payload.role)
    if (!id || !role) return null
    return { id, role }
  } catch {
    return null
  }
}

function canEmitLocation(socket: AuthenticatedSocket) {
  const now = Date.now()
  const lastEmit = socket.data.lastLocationEmitAt || 0
  if (now - lastEmit < MIN_LOCATION_EMIT_MS) {
    return false
  }
  socket.data.lastLocationEmitAt = now
  return true
}

function broadcastStatusUpdate(io: SocketIOServer, payload: RealtimePayload, eventA: string, eventB: string) {
  if (!payload.sosId) return
  io.to(`sos:${payload.sosId}`).emit(eventA, payload)
  io.to(`sos:${payload.sosId}`).emit(eventB, payload)
  if (payload.userId) {
    io.to(`role:user:${payload.userId}`).emit(eventA, payload)
    io.to(`role:user:${payload.userId}`).emit(eventB, payload)
  }
}

const app = express()
app.use(
  cors({
    origin: getAllowedOrigins(),
    credentials: true,
  }),
)
app.use(express.json({ limit: '1mb' }))

const httpServer = http.createServer(app)
const io = new SocketIOServer(httpServer, {
  cors: {
    origin: getAllowedOrigins(),
    methods: ['GET', 'POST'],
    credentials: true,
  },
})

io.use((socket, next) => {
  const token =
    extractBearerToken(socket.handshake.auth?.token) ||
    extractBearerToken(socket.handshake.headers.authorization) ||
    extractBearerToken(socket.handshake.query.token)

  const actor = verifyActorFromToken(token)
  if (!actor) {
    next(new Error('Authentication required'))
    return
  }

  ;(socket as AuthenticatedSocket).data.actor = actor
  next()
})

app.post('/emit', (req, res) => {
  const expectedSecret = process.env.REALTIME_SERVER_SECRET
  const incomingSecret = extractBearerToken(req.headers.authorization)
  if (expectedSecret && incomingSecret !== expectedSecret) {
    res.status(401).json({ ok: false, error: 'Unauthorized' })
    return
  }

  const parsed = emitRequestSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: parsed.error.flatten() })
    return
  }

  const { event, payload, userIds, roles, sosId } = parsed.data
  if (sosId) {
    io.to(`sos:${sosId}`).emit(event, payload)
  }
  for (const role of roles) {
    io.to(`role:${String(role).toLowerCase()}`).emit(event, payload)
  }
  for (const userId of userIds) {
    io.to(`role:user:${String(userId)}`).emit(event, payload)
  }

  res.json({ ok: true })
})

app.get('/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'rapidaid-realtime',
    sockets: io.engine.clientsCount,
    mongoConnected: mongoose.connection.readyState === 1,
  })
})

io.on('connection', (rawSocket) => {
  const socket = rawSocket as AuthenticatedSocket
  const actor = socket.data.actor
  if (!actor) {
    socket.disconnect(true)
    return
  }

  socket.join(`role:${actor.role}`)
  socket.join(`role:user:${actor.id}`)

  socket.on('join:user', (rawUserId: unknown) => {
    const userId = extractJoinValue(rawUserId, 'userId')
    if (!userId) return
    if (actor.role === 'admin' || userId === actor.id) {
      socket.join(`role:user:${userId}`)
    }
  })

  socket.on('join:role', (rawRole: unknown) => {
    const requestedRole = normalizeRole(extractJoinValue(rawRole, 'role'))
    if (!requestedRole) return
    if (actor.role === 'admin' || actor.role === requestedRole) {
      socket.join(`role:${requestedRole}`)
    }
  })

  socket.on('join:sos', (rawSosId: unknown) => {
    const sosId = extractJoinValue(rawSosId, 'sosId')
    if (!sosId) return
    socket.join(`sos:${sosId}`)
  })

  socket.on('ride:location_update', (rawPayload: unknown) => {
    const parsed = locationPayloadSchema.safeParse(rawPayload)
    if (!parsed.success || !canEmitLocation(socket)) return

    const payload: RealtimePayload = {
      ...parsed.data,
      sosId: parsed.data.sosId || parsed.data.rideId,
      rideId: parsed.data.rideId || parsed.data.sosId,
      userId: parsed.data.userId || (actor.role === 'user' ? actor.id : undefined),
      driverId: parsed.data.driverId || (actor.role === 'driver' ? actor.id : undefined),
      actorRole: actor.role,
    }

    if (!payload.sosId) return
    io.to(`sos:${payload.sosId}`).emit('ride:location_update', payload)
    io.to(`sos:${payload.sosId}`).emit('location-update', payload)
  })

  socket.on('location-update', (rawPayload: unknown) => {
    const parsed = locationPayloadSchema.safeParse(rawPayload)
    if (!parsed.success || !canEmitLocation(socket)) return

    const rideId = parsed.data.rideId || parsed.data.sosId
    if (!rideId) return

    const payload: RealtimePayload = {
      ...parsed.data,
      sosId: parsed.data.sosId || rideId,
      rideId,
      userId: parsed.data.userId || (actor.role === 'user' ? actor.id : undefined),
      driverId: parsed.data.driverId || (actor.role === 'driver' ? actor.id : undefined),
      actorRole: actor.role,
    }

    io.to(`sos:${rideId}`).emit('ride:location_update', payload)
    io.to(`sos:${rideId}`).emit('location-update', payload)
  })

  socket.on('sos_event:new', (rawPayload: unknown) => {
    const parsed = genericPayloadSchema.safeParse(rawPayload)
    if (!parsed.success) return
    const payload: RealtimePayload = { ...parsed.data, actorRole: actor.role }
    io.to('role:volunteer').emit('sos_event:new', payload)
    io.to('role:driver').emit('sos_event:new', payload)
    io.to('role:volunteer').emit('sos_event', payload)
    io.to('role:driver').emit('sos_event', payload)
  })

  socket.on('sos_event:accepted', (rawPayload: unknown) => {
    const parsed = genericPayloadSchema.safeParse(rawPayload)
    if (!parsed.success) return
    broadcastStatusUpdate(io, { ...parsed.data, actorRole: actor.role } as RealtimePayload, 'sos_event:accepted', 'sos-accepted')
  })

  socket.on('sos-accepted', (rawPayload: unknown) => {
    const parsed = genericPayloadSchema.safeParse(rawPayload)
    if (!parsed.success) return
    broadcastStatusUpdate(io, { ...parsed.data, actorRole: actor.role } as RealtimePayload, 'sos_event:accepted', 'sos-accepted')
  })

  socket.on('sos_event:status_updated', (rawPayload: unknown) => {
    const parsed = genericPayloadSchema.safeParse(rawPayload)
    if (!parsed.success) return
    broadcastStatusUpdate(
      io,
      { ...parsed.data, actorRole: actor.role } as RealtimePayload,
      'sos_event:status_updated',
      'sos-status-updated',
    )
  })

  socket.on('sos-status-updated', (rawPayload: unknown) => {
    const parsed = genericPayloadSchema.safeParse(rawPayload)
    if (!parsed.success) return
    broadcastStatusUpdate(
      io,
      { ...parsed.data, actorRole: actor.role } as RealtimePayload,
      'sos_event:status_updated',
      'sos-status-updated',
    )
  })

  socket.on('driver_available_update', (rawPayload: unknown) => {
    const parsed = genericPayloadSchema.safeParse(rawPayload)
    if (!parsed.success) return
    const payload: RealtimePayload = { ...parsed.data, actorRole: actor.role }
    io.to('role:admin').emit('driver_available_update', payload)
    if (payload.driverId) {
      io.to(`role:user:${payload.driverId}`).emit('driver_available_update', payload)
    }
  })
})

const mongoUri = process.env.MONGODB_URI
if (mongoUri) {
  void mongoose
    .connect(mongoUri, {
      dbName: process.env.MONGODB_DB || 'rapidaid',
      serverSelectionTimeoutMS: 5000,
    })
    .then(() => {
      console.log('Realtime backend connected to MongoDB')
    })
    .catch((error) => {
      const message = error instanceof Error ? error.message : String(error || 'unknown MongoDB error')
      console.warn(`Realtime backend MongoDB connection skipped: ${message}`)
    })
}

const port = Number(process.env.PORT || 4001)
httpServer.listen(port, () => {
  console.log(`Realtime service listening on http://localhost:${port}`)
})
