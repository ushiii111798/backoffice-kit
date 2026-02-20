import { NextRequest } from 'next/server'
import { db } from '@/lib/database'
import { UserRole } from '@prisma/client'
import { withAuth } from '@/lib/api-logger-middleware'
import { apiSuccess, apiError, withErrorHandler } from '@/lib/api-response'
import { ERROR_CODE } from '@/lib/errors'
import { AuthUser } from '@/lib/auth'

interface AdminStats {
  tenants?: number
  users: number
  activeSessions: number
  reports: number
}

const getStatsHandler = withErrorHandler(async (request: NextRequest, user: AuthUser) => {
  if (user.role !== UserRole.ADMIN && user.role !== UserRole.SYSTEM_ADMIN) {
    return apiError(ERROR_CODE.FORBIDDEN, 'Unauthorized')
  }

  let stats: AdminStats = {
    users: 0,
    activeSessions: 0,
    reports: 0,
  }

  if (user.role === UserRole.SYSTEM_ADMIN) {
    // System admin sees all stats
    const tenantCount = await db.tenant.count({
      where: {
        isActive: true,
      },
    })

    const userCount = await db.user.count({
      where: {
        isActive: true,
      },
    })

    const sessionCount = await db.userSession.count({
      where: {
        expiresAt: {
          gt: new Date(),
        },
      },
    })

    const reportCount = await db.scheduledReport.count({
      where: {
        isActive: true,
      },
    })

    stats = {
      tenants: tenantCount,
      users: userCount,
      activeSessions: sessionCount,
      reports: reportCount,
    }
  } else {
    // Tenant admin sees only their tenant stats
    const userCount = await db.user.count({
      where: {
        tenantId: user.tenantId,
        isActive: true,
      },
    })

    const sessionCount = await db.userSession.count({
      where: {
        user: {
          tenantId: user.tenantId,
        },
        expiresAt: {
          gt: new Date(),
        },
      },
    })

    const reportCount = await db.scheduledReport.count({
      where: {
        tenantId: user.tenantId,
        isActive: true,
      },
    })

    stats = {
      tenants: 1, // Only their own tenant
      users: userCount,
      activeSessions: sessionCount,
      reports: reportCount,
    }
  }

  return apiSuccess(stats)
})

export const GET = withAuth(getStatsHandler, {
  requiredRoles: [UserRole.ADMIN, UserRole.SYSTEM_ADMIN],
})
