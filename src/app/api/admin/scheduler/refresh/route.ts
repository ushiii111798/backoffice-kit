import { NextRequest } from 'next/server'
import { reportScheduler } from '@/lib/scheduler'
import { UserRole } from '@prisma/client'
import { withAuth } from '@/lib/api-logger-middleware'
import { apiSuccess, handleApiError } from '@/lib/api-response'
import { AuthUser } from '@/lib/auth'

const postSchedulerHandler = async (_request: NextRequest, _user: AuthUser) => {
  try {
    await reportScheduler.refreshSchedule()
    const stats = await reportScheduler.getSchedulerStats()

    return apiSuccess({
      message: 'Scheduler refreshed successfully',
      ...stats,
    })
  } catch (error) {
    return handleApiError(error)
  }
}

const getSchedulerHandler = async (_request: NextRequest, _user: AuthUser) => {
  try {
    const stats = await reportScheduler.getSchedulerStats()

    return apiSuccess(stats)
  } catch (error) {
    return handleApiError(error)
  }
}

export const POST = withAuth(postSchedulerHandler, {
  requiredRoles: [UserRole.ADMIN, UserRole.SYSTEM_ADMIN],
})
export const GET = withAuth(getSchedulerHandler, {
  requiredRoles: [UserRole.ADMIN, UserRole.SYSTEM_ADMIN],
})
