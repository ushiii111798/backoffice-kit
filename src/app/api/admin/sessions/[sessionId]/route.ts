import { NextRequest } from 'next/server'
import { db } from '@/lib/database'
import { UserRole } from '@prisma/client'
import { apiSuccess, apiError, withErrorHandler } from '@/lib/api-response'
import { ERROR_CODE } from '@/lib/errors'
import { activityLogger, ACTIONS, RESOURCES } from '@/lib/activity-logger'
import { withAuth } from '@/lib/api-logger-middleware'
import { AuthUser } from '@/lib/auth'

const revokeSessionHandler = withErrorHandler(
  async (
    request: NextRequest,
    user: AuthUser,
    context?: { params: Promise<Record<string, string>> }
  ) => {
    if (!context?.params) {
      throw new Error('Missing session ID')
    }
    const params = await context.params
    // Check permissions - must be admin or system_admin
    if (user.role !== UserRole.ADMIN && user.role !== UserRole.SYSTEM_ADMIN) {
      return apiError(ERROR_CODE.FORBIDDEN, 'Insufficient permissions to revoke sessions')
    }

    const { sessionId } = params

    if (!sessionId) {
      return apiError(ERROR_CODE.MISSING_REQUIRED_FIELD, 'Session ID is required')
    }

    // Find the session to check permissions
    const session = await db.userSession.findUnique({
      where: { id: sessionId },
      include: {
        user: {
          select: {
            tenantId: true,
            email: true,
          },
        },
      },
    })

    if (!session) {
      return apiError(ERROR_CODE.NOT_FOUND, 'Session not found')
    }

    // Tenant admins can only revoke sessions from their tenant
    if (user.role === UserRole.ADMIN && session.user.tenantId !== user.tenantId) {
      return apiError(ERROR_CODE.FORBIDDEN, 'Cannot revoke sessions from other tenants')
    }

    // Don't allow revoking your own current session
    const currentToken =
      request.cookies.get('auth-token')?.value ||
      request.headers.get('authorization')?.replace('Bearer ', '')

    const currentSession = await db.userSession.findFirst({
      where: {
        token: currentToken,
        isActive: true,
      },
    })

    if (currentSession?.id === sessionId) {
      return apiError(ERROR_CODE.OPERATION_NOT_ALLOWED, 'Cannot revoke your own current session')
    }

    // Revoke the session
    await db.userSession.update({
      where: { id: sessionId },
      data: { isActive: false },
    })

    // Log the action
    await activityLogger.logUserAction(
      user.tenantId,
      user.id,
      ACTIONS.UPDATE,
      RESOURCES.USER_SESSION,
      sessionId,
      `${user.role} ${user.email} revoked session for user ${session.user.email}`,
      { revokedSessionId: sessionId, targetUserEmail: session.user.email },
      request
    )

    return apiSuccess({ message: 'Session revoked successfully' })
  }
)

export const DELETE = withAuth(revokeSessionHandler)
