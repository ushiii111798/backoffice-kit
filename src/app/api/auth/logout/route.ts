import { NextRequest } from 'next/server'
import { revokeToken } from '@/lib/auth'
import { requireAuth } from '@/lib/middleware'
import { activityLogger, ACTIONS } from '@/lib/activity-logger'
import { withApiLogging } from '@/lib/api-logger-middleware'
import { apiSuccess, withErrorHandler } from '@/lib/api-response'

const logoutHandler = withErrorHandler(async (request: NextRequest) => {
  // Get user info before logout for logging
  let user = null
  try {
    user = await requireAuth(request)
  } catch {
    // User might not be authenticated, that's okay
  }

  const token =
    request.headers.get('authorization')?.replace('Bearer ', '') ||
    request.cookies.get('auth-token')?.value

  if (token) {
    await revokeToken(token)
  }

  // Log logout if user was authenticated
  if (user) {
    await activityLogger.logAuth(
      user.tenantId,
      user.id,
      ACTIONS.LOGOUT,
      `User ${user.email} logged out`,
      {
        email: user.email,
        timestamp: new Date().toISOString(),
      },
      request
    )
  }

  const response = apiSuccess({ message: 'Logged out successfully' })
  response.cookies.delete('auth-token')

  return response
})

export const POST = withApiLogging(logoutHandler, { skipAuth: true })
