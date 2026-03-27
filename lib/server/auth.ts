import jwt, { JsonWebTokenError, TokenExpiredError } from 'jsonwebtoken'
import { NextRequest } from 'next/server'

export type ActorType = 'User' | 'Volunteer' | 'Driver' | 'Admin'

export type AuthActor = {
  id: string
  actorType: ActorType
  role: string
}

type JwtPayload = {
  sub?: string
  role?: string
}

const ROLE_TO_ACTOR_TYPE: Record<string, ActorType> = {
  user: 'User',
  volunteer: 'Volunteer',
  driver: 'Driver',
  admin: 'Admin',
}

export function getBearerToken(req: NextRequest) {
  const authHeader = req.headers.get('authorization')
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null
  return authHeader.slice('Bearer '.length).trim()
}

export function authenticateRequest(req: NextRequest): AuthActor {
  const secret = process.env.JWT_ACCESS_SECRET
  if (!secret) {
    throw new Error('Missing JWT_ACCESS_SECRET environment variable')
  }

  const token = getBearerToken(req)
  if (!token) throw new Error('Missing bearer token')

  let payload: JwtPayload
  try {
    payload = jwt.verify(token, secret) as JwtPayload
  } catch (error) {
    if (error instanceof TokenExpiredError) {
      throw new Error('Session expired. Please sign in again.')
    }
    if (error instanceof JsonWebTokenError) {
      throw new Error('Invalid session. Please sign in again.')
    }
    throw error
  }
  const userId = payload.sub
  const role = (payload.role || '').toLowerCase()
  const actorType = ROLE_TO_ACTOR_TYPE[role]

  if (!userId || !actorType) {
    throw new Error('Invalid token payload')
  }

  return { id: userId, actorType, role }
}

export function assertRole(actor: AuthActor, allowed: string[]) {
  const normalized = allowed.map((r) => r.toLowerCase())
  if (!normalized.includes(actor.role.toLowerCase())) {
    throw new Error('Forbidden')
  }
}
