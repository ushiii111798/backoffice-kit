import { NextRequest } from 'next/server'
import { revokeUserSession } from '@/lib/auth'
import { apiSuccess, apiError } from '@/lib/api-response'
import { ERROR_CODE } from '@/lib/errors'
import { withAuth, AuthUser } from '@/lib/api-logger-middleware'
import { activityLogger, ACTIONS } from '@/lib/activity-logger'

const revokeSessionHandler = async (
  request: NextRequest,
  user: AuthUser,
  { params }: { params: Promise<{ sessionId: string }> }
) => {
  const { sessionId } = await params

  if (!sessionId) {
    return apiError(ERROR_CODE.VALIDATION_ERROR, 'Session ID is required')
  }

  const success = await revokeUserSession(user.id, sessionId)

  if (!success) {
    return apiError(ERROR_CODE.NOT_FOUND, 'Session not found or already revoked')
  }

  // Log the session revocation
  await activityLogger.logAuth(
    user.tenantId,
    user.id,
    ACTIONS.DELETE,
    `User ${user.email} revoked a session`,
    {
      sessionId,
      timestamp: new Date().toISOString(),
    },
    request
  )

  return apiSuccess({ message: 'Session revoked successfully' })
}

export const DELETE = withAuth<{ sessionId: string }>(revokeSessionHandler)
