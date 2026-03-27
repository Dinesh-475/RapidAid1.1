import http from 'http'
import express from 'express'
import cors from 'cors'
import dotenv from 'dotenv'
import mongoose from 'mongoose'
import { Server as SocketIOServer } from 'socket.io'

type RealtimePayload = Record<string, unknown> & {
  sosId?: string
  rideId?: string
  userId?: string
  driverId?: string
}

dotenv.config({ path: __dirname + '/../../backend/.env' })

const app = express()
app.use(cors())
app.use(express.json())

app.post('/emit', (req, res) => {
  const expectedSecret = process.env.REALTIME_SERVER_SECRET
  const incomingSecret = req.headers.authorization?.replace(/^Bearer\s+/i, '') || ''
  if (expectedSecret && incomingSecret !== expectedSecret) {
    res.status(401).json({ ok: false, error: 'Unauthorized' })
    return
  }

  const event = String(req.body?.event || '').trim()
  const payload = req.body?.payload || {}
  const userIds = Array.isArray(req.body?.userIds) ? req.body.userIds : []
  const roles = Array.isArray(req.body?.roles) ? req.body.roles : []
  const sosId = typeof req.body?.sosId === 'string' ? req.body.sosId : null

  if (!event) {
    res.status(400).json({ ok: false, error: 'event is required' })
    return
  }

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
  res.json({ ok: true, service: 'rapidaid-realtime' })
})

const httpServer = http.createServer(app)
const io = new SocketIOServer(httpServer, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST'],
  },
})

io.on('connection', (socket: any) => {
  socket.on('join:user', (userId: string) => {
    if (userId) socket.join(`role:user:${userId}`)
  })

  socket.on('join:role', (role: string) => {
    if (role) socket.join(`role:${String(role).toLowerCase()}`)
  })

  socket.on('join:sos', (sosId: string) => {
    if (sosId) socket.join(`sos:${sosId}`)
  })

  socket.on('ride:location_update', (payload: RealtimePayload) => {
    if (!payload?.sosId) return
    io.to(`sos:${payload.sosId}`).emit('ride:location_update', payload)
    io.to(`sos:${payload.sosId}`).emit('location-update', { ...payload, rideId: payload.sosId })
  })

  socket.on('location-update', (payload: RealtimePayload) => {
    const rideId = payload?.rideId || payload?.sosId
    if (!rideId) return
    io.to(`sos:${rideId}`).emit('ride:location_update', { ...payload, sosId: rideId })
    io.to(`sos:${rideId}`).emit('location-update', { ...payload, rideId })
  })

  socket.on('sos_event:new', (payload: RealtimePayload) => {
    io.to('role:volunteer').emit('sos_event:new', payload)
    io.to('role:driver').emit('sos_event:new', payload)
    io.to('role:volunteer').emit('sos_event', payload)
    io.to('role:driver').emit('sos_event', payload)
  })

  socket.on('sos_event:accepted', (payload: RealtimePayload) => {
    if (payload?.sosId) {
      io.to(`sos:${payload.sosId}`).emit('sos_event:accepted', payload)
      io.to(`sos:${payload.sosId}`).emit('sos-accepted', payload)
    }
    if (payload?.userId) {
      io.to(`role:user:${payload.userId}`).emit('sos_event:accepted', payload)
      io.to(`role:user:${payload.userId}`).emit('sos-accepted', payload)
    }
  })

  socket.on('sos-accepted', (payload: RealtimePayload) => {
    if (!payload?.sosId) return
    io.to(`sos:${payload.sosId}`).emit('sos_event:accepted', payload)
    io.to(`sos:${payload.sosId}`).emit('sos-accepted', payload)
    if (payload?.userId) {
      io.to(`role:user:${payload.userId}`).emit('sos_event:accepted', payload)
      io.to(`role:user:${payload.userId}`).emit('sos-accepted', payload)
    }
  })

  socket.on('sos_event:status_updated', (payload: RealtimePayload) => {
    if (!payload?.sosId) return
    io.to(`sos:${payload.sosId}`).emit('sos_event:status_updated', payload)
    io.to(`sos:${payload.sosId}`).emit('sos-status-updated', payload)
    if (payload?.userId) {
      io.to(`role:user:${payload.userId}`).emit('sos_event:status_updated', payload)
      io.to(`role:user:${payload.userId}`).emit('sos-status-updated', payload)
    }
  })

  socket.on('sos-status-updated', (payload: RealtimePayload) => {
    if (!payload?.sosId) return
    io.to(`sos:${payload.sosId}`).emit('sos_event:status_updated', payload)
    io.to(`sos:${payload.sosId}`).emit('sos-status-updated', payload)
    if (payload?.userId) {
      io.to(`role:user:${payload.userId}`).emit('sos_event:status_updated', payload)
      io.to(`role:user:${payload.userId}`).emit('sos-status-updated', payload)
    }
  })

  socket.on('driver_available_update', (payload: RealtimePayload) => {
    io.to('role:admin').emit('driver_available_update', payload)
    if (payload?.driverId) {
      io.to(`role:user:${payload.driverId}`).emit('driver_available_update', payload)
    }
  })
})

const mongoUri = process.env.MONGODB_URI
if (mongoUri) {
  mongoose
    .connect(mongoUri)
    .then(() => console.log('MongoDB connected for realtime service'))
    .catch((error) => console.error('MongoDB connection error', error))
}

const port = Number(process.env.PORT || 4001)
httpServer.listen(port, () => {
  console.log(`Realtime service listening on http://localhost:${port}`)
})
