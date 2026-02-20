import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { db } from './database'
import { UserRole, UserPermission } from '@prisma/client'
import { authLogger } from './logger'

const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key-change-this'
const JWT_EXPIRES_IN = '24h'

export interface AuthUser {
  id: string
  email: string
  firstName: string | null
  lastName: string | null
  role: UserRole
  timezone: string
  tenantId: string
  tenant: {
    id: string
    name: string
    domain: string | null
  }
  permissions: UserPermission[]
  phoneNumber: string | null
  phoneVerified: boolean
  phoneVerifiedAt: Date | null
  totpEnabled: boolean
}

export async function hashPassword(password: string): Promise<string> {
  const saltRounds = 12
  return bcrypt.hash(password, saltRounds)
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash)
}

export async function generateToken(
  userId: string,
  ipAddress?: string,
  userAgent?: string
): Promise<string> {
  const token = jwt.sign({ userId }, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN })

  // Store token in database with session metadata
  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000) // 24 hours
  await db.userSession.create({
    data: {
      userId,
      token,
      expiresAt,
      ipAddress,
      userAgent,
      deviceName: parseDeviceName(userAgent),
    },
  })

  return token
}

function parseDeviceName(userAgent?: string): string | null {
  if (!userAgent) return null

  // Simple device detection - can be enhanced with a proper user-agent parser
  if (userAgent.includes('Chrome')) return 'Chrome Browser'
  if (userAgent.includes('Firefox')) return 'Firefox Browser'
  if (userAgent.includes('Safari') && !userAgent.includes('Chrome')) return 'Safari Browser'
  if (userAgent.includes('Edge')) return 'Edge Browser'
  if (userAgent.includes('Mobile')) return 'Mobile Device'
  if (userAgent.includes('Tablet')) return 'Tablet Device'

  return 'Unknown Device'
}

export function signToken(user: AuthUser): string {
  return jwt.sign(
    {
      userId: user.id,
      email: user.email,
      role: user.role,
      tenantId: user.tenantId,
    },
    JWT_SECRET,
    { expiresIn: JWT_EXPIRES_IN }
  )
}

export async function verifyToken(token: string): Promise<AuthUser | null> {
  try {
    const decoded = jwt.verify(token, JWT_SECRET) as { userId: string }

    // Check if token exists in database and is not expired
    const session = await db.userSession.findFirst({
      where: {
        token,
        userId: decoded.userId,
        isActive: true,
        expiresAt: {
          gt: new Date(),
        },
      },
    })

    if (!session) {
      return null
    }

    // Update last used timestamp
    await db.userSession.update({
      where: { id: session.id },
      data: { lastUsedAt: new Date() },
    })

    // Get user with tenant info and permissions
    const userWithTenant = await db.user.findFirst({
      where: {
        id: decoded.userId,
        isActive: true,
      },
      include: {
        tenant: {
          select: {
            id: true,
            name: true,
            domain: true,
          },
        },
        permissions: {
          select: {
            permission: true,
          },
        },
      },
    })

    if (!userWithTenant) {
      return null
    }

    return {
      id: userWithTenant.id,
      email: userWithTenant.email,
      firstName: userWithTenant.firstName,
      lastName: userWithTenant.lastName,
      role: userWithTenant.role,
      timezone: userWithTenant.timezone || 'UTC',
      tenantId: userWithTenant.tenantId,
      tenant: userWithTenant.tenant,
      permissions: userWithTenant.permissions.map((p) => p.permission),
      phoneNumber: userWithTenant.phoneNumber,
      phoneVerified: userWithTenant.phoneVerified,
      phoneVerifiedAt: userWithTenant.phoneVerifiedAt,
      totpEnabled: userWithTenant.totpEnabled,
    }
  } catch (error) {
    authLogger.error('Token verification error', error)
    return null
  }
}

export async function authenticateUser(email: string, password: string): Promise<AuthUser | null> {
  const user = await db.user.findFirst({
    where: {
      email,
      isActive: true,
    },
    include: {
      tenant: {
        select: {
          id: true,
          name: true,
          domain: true,
        },
      },
      permissions: {
        select: {
          permission: true,
        },
      },
    },
  })

  if (!user) {
    return null
  }

  const isValid = await verifyPassword(password, user.passwordHash)
  if (!isValid) {
    return null
  }

  return {
    id: user.id,
    email: user.email,
    firstName: user.firstName,
    lastName: user.lastName,
    role: user.role,
    timezone: user.timezone || 'UTC',
    tenantId: user.tenantId,
    tenant: user.tenant,
    permissions: user.permissions.map((p) => p.permission),
    phoneNumber: user.phoneNumber,
    phoneVerified: user.phoneVerified,
    phoneVerifiedAt: user.phoneVerifiedAt,
    totpEnabled: user.totpEnabled,
  }
}

export async function revokeToken(token: string): Promise<void> {
  await db.userSession.updateMany({
    where: {
      token,
    },
    data: {
      isActive: false,
    },
  })
}

export async function cleanupExpiredSessions(): Promise<void> {
  await db.userSession.deleteMany({
    where: {
      expiresAt: {
        lt: new Date(),
      },
    },
  })
}

export async function getUserSessions(userId: string) {
  return db.userSession.findMany({
    where: {
      userId,
      isActive: true,
    },
    orderBy: {
      lastUsedAt: 'desc',
    },
  })
}

export async function revokeUserSession(userId: string, sessionId: string): Promise<boolean> {
  const result = await db.userSession.updateMany({
    where: {
      id: sessionId,
      userId,
    },
    data: {
      isActive: false,
    },
  })

  return result.count > 0
}

export async function revokeAllUserSessions(userId: string, exceptToken?: string): Promise<void> {
  const whereClause = exceptToken
    ? {
        userId,
        NOT: { token: exceptToken },
      }
    : {
        userId,
      }

  await db.userSession.updateMany({
    where: whereClause,
    data: {
      isActive: false,
    },
  })
}
