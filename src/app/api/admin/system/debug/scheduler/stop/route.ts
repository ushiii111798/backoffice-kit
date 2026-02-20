import { NextRequest } from 'next/server'
import { withAuth } from '@/lib/api-logger-middleware'
import { UserRole } from '@prisma/client'
import { apiSuccess, withErrorHandler } from '@/lib/api-response'
import { shutdownApplication } from '@/lib/startup'
import { distributedScheduler } from '@/lib/scheduler'

const stopSchedulerHandler = withErrorHandler(async (_request: NextRequest) => {
  const status = distributedScheduler.getStatus()

  if (!status.isInitialized) {
    return apiSuccess({
      message: 'Scheduler is already stopped',
      wasInitialized: false,
      schedulerStatus: status,
    })
  }

  // Shutdown the application (which stops the scheduler)
  await shutdownApplication()

  return apiSuccess({
    message: 'Scheduler stopped successfully',
    wasInitialized: true,
    schedulerStatus: distributedScheduler.getStatus(),
  })
})

export const POST = withAuth(stopSchedulerHandler, {
  requiredRoles: [UserRole.SYSTEM_ADMIN],
})
