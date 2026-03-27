import { type Request, type Response, type NextFunction } from 'express'
import jwt from 'jsonwebtoken'

// ✅ PHASE 1 – Backend auth middleware aligned with frontend JWT shape
type JwtPayload = {
  sub?: string
  id?: string
  role?: string
}

export interface AuthRequest extends Request {
  user?: { id: string; role: string }
}

export default function authenticate(req: AuthRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ message: 'Missing or invalid Authorization header' })
    return
  }

  const token = authHeader.split(' ')[1]
  const secret = process.env.JWT_ACCESS_SECRET || process.env.JWT_SECRET
  if (!secret) {
    res.status(500).json({ message: 'Missing JWT secret configuration' })
    return
  }

  try {
    const payload = jwt.verify(token, secret) as JwtPayload
    const id = String(payload.sub || payload.id || '').trim()
    const role = String(payload.role || '').trim().toLowerCase()
    if (!id || !role) {
      res.status(401).json({ message: 'Invalid token payload' })
      return
    }

    req.user = { id, role }
    next()
  } catch {
    res.status(401).json({ message: 'Invalid token' })
  }
}
