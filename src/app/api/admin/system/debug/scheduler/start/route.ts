import { NextRequest } from 'next/server'
import { withAuth } from '@/lib/api-logger-middleware'
import { UserRole } from '@prisma/client'
import { apiSuccess, withErrorHandler } from '@/lib/api-response'
import { initializeApplication } from '@/lib/startup'
import { distributedScheduler } from '@/lib/scheduler'

const startSchedulerHandler = withErrorHandler(async (_request: NextRequest) => {
  const status = distributedScheduler.getStatus()

  if (status.isInitialized) {
    return apiSuccess({
      message: 'Scheduler is already running',
      wasAlreadyInitialized: true,
      schedulerStatus: status,
    })
  }

  // Initialize the application (which starts the scheduler)
  await initializeApplication()

  return apiSuccess({
    message: 'Scheduler started successfully',
    wasAlreadyInitialized: false,
    schedulerStatus: distributedScheduler.getStatus(),
  })
})

export const POST = withAuth(startSchedulerHandler, {
  requiredRoles: [UserRole.SYSTEM_ADMIN],
})
