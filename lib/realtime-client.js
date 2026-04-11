'use client'

import { io } from 'socket.io-client'
import { getAccessToken } from '@/lib/auth'

let sharedSocket = null
let sharedSocketKey = ''

function buildSocketKey(url, token) {
  return `${url}::${token}`
}

export function getRealtimeSocket() {
  if (typeof window === 'undefined') return null

  const token = getAccessToken()
  const baseUrl = String(process.env.NEXT_PUBLIC_REALTIME_URL || 'http://localhost:4001').trim()
  if (!token || !baseUrl) return null

  const socketKey = buildSocketKey(baseUrl, token)
  if (sharedSocket && sharedSocketKey === socketKey) {
    return sharedSocket
  }

  if (sharedSocket) {
    sharedSocket.disconnect()
  }

  sharedSocket = io(baseUrl, {
    transports: ['websocket'],
    reconnection: true,
    auth: {
      token,
    },
  })
  sharedSocketKey = socketKey
  return sharedSocket
}

export function subscribeToRealtime({
  sosId,
  userId,
  role,
  onStatusChange,
  onLocationChange,
  onNewSOS,
  onDriverAvailability,
}) {
  const socket = getRealtimeSocket()
  if (!socket) return () => {}

  const joinRooms = () => {
    if (userId) socket.emit('join:user', { userId })
    if (role) socket.emit('join:role', { role })
    if (role === 'admin') {
      socket.emit('join:role', { role: 'volunteer' })
      socket.emit('join:role', { role: 'driver' })
    }
    if (sosId) socket.emit('join:sos', { sosId })
  }

  const handleStatus = (payload) => {
    onStatusChange?.(payload || null)
  }

  const handleLocation = (payload) => {
    onLocationChange?.(payload || null)
  }

  const handleNewSOS = (payload) => {
    onNewSOS?.(payload || null)
  }

  const handleDriverAvailability = (payload) => {
    onDriverAvailability?.(payload || null)
  }

  socket.on('connect', joinRooms)
  socket.on('sos-status-updated', handleStatus)
  socket.on('sos_event:status_updated', handleStatus)
  socket.on('sos-accepted', handleStatus)
  socket.on('sos_event:accepted', handleStatus)
  socket.on('sos-responder-ignored', handleStatus)
  socket.on('location-update', handleLocation)
  socket.on('sos_event:new', handleNewSOS)
  socket.on('sos_event', handleNewSOS)
  socket.on('driver_available_update', handleDriverAvailability)

  if (socket.connected) {
    joinRooms()
  }

  return () => {
    socket.off('connect', joinRooms)
    socket.off('sos-status-updated', handleStatus)
    socket.off('sos_event:status_updated', handleStatus)
    socket.off('sos-accepted', handleStatus)
    socket.off('sos_event:accepted', handleStatus)
    socket.off('sos-responder-ignored', handleStatus)
    socket.off('location-update', handleLocation)
    socket.off('sos_event:new', handleNewSOS)
    socket.off('sos_event', handleNewSOS)
    socket.off('driver_available_update', handleDriverAvailability)
  }
}
