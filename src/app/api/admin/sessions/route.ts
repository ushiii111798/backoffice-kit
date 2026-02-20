import { NextRequest } from 'next/server'
import { db } from '@/lib/database'
import { UserRole, Prisma } from '@prisma/client'
import { apiSuccess, apiError, withErrorHandler } from '@/lib/api-response'
import { ERROR_CODE } from '@/lib/errors'
import { activityLogger, ACTIONS, RESOURCES } from '@/lib/activity-logger'
import { withAuth } from '@/lib/api-logger-middleware'
import { AuthUser } from '@/lib/auth'

const getAdminSessionsHandler = withErrorHandler(async (request: NextRequest, user: AuthUser) => {
  // Check permissions - must be admin or system_admin
  if (user.role !== UserRole.ADMIN && user.role !== UserRole.SYSTEM_ADMIN) {
    return apiError(ERROR_CODE.FORBIDDEN, 'Insufficient permissions to view sessions')
  }

  const url = new URL(request.url)
  const userId = url.searchParams.get('userId')
  const isActive = url.searchParams.get('active')

  const whereClause: Prisma.UserSessionWhereInput = {}

  // If specific user is requested
  if (userId) {
    whereClause.userId = userId
  }

  // Filter by active status if provided
  if (isActive !== null) {
    whereClause.isActive = isActive === 'true'
  }

  // For tenant admins, only show sessions from their tenant
  if (user.role === UserRole.ADMIN) {
    whereClause.user = {
      tenantId: user.tenantId,
    }
  }

  const sessions = await db.userSession.findMany({
    where: whereClause,
    include: {
      user: {
        select: {
          id: true,
          email: true,
          firstName: true,
          lastName: true,
          role: true,
          tenant: {
            select: {
              id: true,
              name: true,
            },
          },
        },
      },
    },
    orderBy: {
      lastUsedAt: 'desc',
    },
  })

  // Log the action
  await activityLogger.logUserAction(
    user.tenantId,
    user.id,
    ACTIONS.VIEW,
    RESOURCES.USER_SESSION,
    undefined,
    `${user.role} ${user.email} viewed user sessions`,
    { sessionCount: sessions.length, userId },
    request
  )

  // Format the response to include pagination info
  const response = {
    sessions,
    total: sessions.length,
    page: 1,
    totalPages: 1,
  }

  return apiSuccess(response)
})

export const GET = withAuth(getAdminSessionsHandler)
