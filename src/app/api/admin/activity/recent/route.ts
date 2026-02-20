import { NextRequest } from 'next/server'
import { db } from '@/lib/database'
import { UserRole } from '@prisma/client'
import { withAuth } from '@/lib/api-logger-middleware'
import { apiSuccess, apiError, withErrorHandler } from '@/lib/api-response'
import { ERROR_CODE } from '@/lib/errors'
import { AuthUser } from '@/lib/auth'

const getRecentActivitiesHandler = withErrorHandler(
  async (request: NextRequest, user: AuthUser) => {
    if (user.role !== UserRole.ADMIN && user.role !== UserRole.SYSTEM_ADMIN) {
      return apiError(ERROR_CODE.INSUFFICIENT_PERMISSIONS, 'Unauthorized access')
    }

    const tenantId = new URL(request.url).searchParams.get('tenantId')
    const scopedTenantId = user.role === UserRole.ADMIN ? user.tenantId : tenantId || undefined

    // Get recent activity logs
    const recentActivities = await db.activityLog.findMany({
      where: {
        tenantId: scopedTenantId,
      },
      include: {
        user: {
          select: {
            email: true,
            firstName: true,
            lastName: true,
          },
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
      take: 5,
    })

    return apiSuccess(recentActivities)
  }
)

export const GET = withAuth(getRecentActivitiesHandler, {
  requiredRoles: [UserRole.ADMIN, UserRole.SYSTEM_ADMIN],
})
