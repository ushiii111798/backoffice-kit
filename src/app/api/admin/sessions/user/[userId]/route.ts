import { NextRequest } from 'next/server'
import { db } from '@/lib/database'
import { UserRole, Prisma } from '@prisma/client'
import { apiSuccess, apiError, withErrorHandler } from '@/lib/api-response'
import { ERROR_CODE } from '@/lib/errors'
import { activityLogger, ACTIONS, RESOURCES } from '@/lib/activity-logger'
import { withAuth } from '@/lib/api-logger-middleware'
import { AuthUser } from '@/lib/auth'

const revokeAllUserSessionsHandler = withErrorHandler(
  async (
    request: NextRequest,
    user: AuthUser,
    context?: { params: Promise<Record<string, string>> }
  ) => {
    if (!context?.params) {
      throw new Error('Missing user ID')
    }
    const params = await context.params
    // Check permissions - must be admin or system_admin
    if (user.role !== UserRole.ADMIN && user.role !== UserRole.SYSTEM_ADMIN) {
      return apiError(ERROR_CODE.FORBIDDEN, 'Insufficient permissions to revoke sessions')
    }

    const { userId } = params

    if (!userId) {
      return apiError(ERROR_CODE.MISSING_REQUIRED_FIELD, 'User ID is required')
    }

    // Check if the target user belongs to the admin's tenant
    const targetUser = await db.user.findUnique({
      where: { id: userId },
      select: {
        tenantId: true,
        email: true,
      },
    })

    if (!targetUser) {
      return apiError(ERROR_CODE.NOT_FOUND, 'User not found')
    }

    // Tenant admins can only revoke sessions from their tenant
    if (user.role === UserRole.ADMIN && targetUser.tenantId !== user.tenantId) {
      return apiError(ERROR_CODE.FORBIDDEN, 'Cannot revoke sessions from other tenants')
    }

    const whereClause: Prisma.UserSessionWhereInput = {
      userId,
      isActive: true,
    }

    // Don't revoke the admin's own current session
    const currentToken =
      request.cookies.get('auth-token')?.value ||
      request.headers.get('authorization')?.replace('Bearer ', '')

    const currentSession = await db.userSession.findFirst({
      where: {
        token: currentToken,
        isActive: true,
      },
    })

    if (currentSession && currentSession.userId === userId) {
      whereClause.id = { not: currentSession.id }
    }

    // Revoke all matching sessions
    const result = await db.userSession.updateMany({
      where: whereClause,
      data: { isActive: false },
    })

    // Log the action
    await activityLogger.logUserAction(
      user.tenantId,
      user.id,
      ACTIONS.UPDATE,
      RESOURCES.USER_SESSION,
      undefined,
      `${user.role} ${user.email} revoked ${result.count} sessions for user ${targetUser.email}`,
      {
        revokedCount: result.count,
        targetUserId: userId,
        targetUserEmail: targetUser.email,
      },
      request
    )

    return apiSuccess({
      message: `Successfully revoked ${result.count} sessions`,
      count: result.count,
    })
  }
)

export const DELETE = withAuth(revokeAllUserSessionsHandler)
