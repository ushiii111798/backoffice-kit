import { NextRequest } from 'next/server'
import { requireAuth } from '@/lib/middleware'
import { getUserSessions } from '@/lib/auth'
import { apiSuccess, withErrorHandler } from '@/lib/api-response'
import { withApiLogging } from '@/lib/api-logger-middleware'

const getSessionsHandler = withErrorHandler(async (request: NextRequest) => {
  const user = await requireAuth(request)

  const sessions = await getUserSessions(user.id)

  // Format sessions for response
  const formattedSessions = sessions.map((session) => ({
    id: session.id,
    deviceName: session.deviceName || 'Unknown Device',
    ipAddress: session.ipAddress || 'Unknown',
    lastUsedAt: session.lastUsedAt,
    createdAt: session.createdAt,
    expiresAt: session.expiresAt,
    isCurrentSession:
      session.token ===
      (request.headers.get('authorization')?.replace('Bearer ', '') ||
        request.cookies.get('auth-token')?.value),
  }))

  return apiSuccess({ sessions: formattedSessions })
})

export const GET = withApiLogging(getSessionsHandler)
