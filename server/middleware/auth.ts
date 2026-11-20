import { Request, Response, NextFunction } from 'express'
import jwt from 'jsonwebtoken'
import { getMemoryStore } from '../lib/store'

export const JWT_SECRET = process.env.JWT_SECRET || 'meatigo-farmer-super-secret-jwt-key-2026'

export interface AuthUserPayload {
  userId: string
  email: string
  role: 'FARMER' | 'ADMIN' | 'CUSTOMER'
  shopId?: string
}

export interface AuthenticatedRequest extends Request {
  user?: AuthUserPayload
  shopId?: string
}

export function signToken(payload: AuthUserPayload): string {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: '7d' })
}

export function verifyToken(token: string): AuthUserPayload | null {
  try {
    return jwt.verify(token, JWT_SECRET) as AuthUserPayload
  } catch {
    return null
  }
}

export function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({
      success: false,
      error: 'Authentication required. No token provided.',
    })
    return
  }

  const token = authHeader.split(' ')[1]
  const decoded = verifyToken(token)

  if (!decoded) {
    res.status(401).json({
      success: false,
      error: 'Invalid or expired token. Please log in again.',
    })
    return
  }

  // Ensure shopId is resolved
  if (!decoded.shopId) {
    const store = getMemoryStore()
    const shop = Array.from(store.shops.values()).find((s) => s.userId === decoded.userId)
    if (shop) {
      decoded.shopId = shop.id
    }
  }

  req.user = decoded
  req.shopId = decoded.shopId
  next()
}

export function requireFarmer(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  requireAuth(req, res, () => {
    if (!req.user || req.user.role !== 'FARMER') {
      res.status(403).json({
        success: false,
        error: 'Access denied. Only registered farmers can access this portal.',
      })
      return
    }
    next()
  })
}
