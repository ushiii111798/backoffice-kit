import { NextRequest } from 'next/server'
import { requireAuth } from '@/lib/middleware'
import { revokeAllUserSessions } from '@/lib/auth'
import { apiSuccess, withErrorHandler } from '@/lib/api-response'
import { withApiLogging } from '@/lib/api-logger-middleware'
import { activityLogger, ACTIONS } from '@/lib/activity-logger'

const revokeAllSessionsHandler = withErrorHandler(async (request: NextRequest) => {
  const user = await requireAuth(request)

  // Get current token to exclude it from revocation
  const currentToken =
    request.headers.get('authorization')?.replace('Bearer ', '') ||
    request.cookies.get('auth-token')?.value

  await revokeAllUserSessions(user.id, currentToken)

  // Log the action
  await activityLogger.logAuth(
    user.tenantId,
    user.id,
    ACTIONS.DELETE,
    `User ${user.email} revoked all other sessions`,
    {
      action: 'revoke_all_sessions',
      timestamp: new Date().toISOString(),
    },
    request
  )

  return apiSuccess({ message: 'All other sessions revoked successfully' })
})

export const POST = withApiLogging(revokeAllSessionsHandler)
