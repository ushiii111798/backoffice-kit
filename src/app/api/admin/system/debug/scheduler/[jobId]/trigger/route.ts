import { NextRequest } from 'next/server'
import { withAuth } from '@/lib/api-logger-middleware'
import { UserRole } from '@prisma/client'
import { apiSuccess, handleApiError } from '@/lib/api-response'
import { distributedScheduler } from '@/lib/scheduler'
import { AuthUser } from '@/lib/auth'

async function triggerJobHandler(
  request: NextRequest,
  user: AuthUser,
  context?: { params: Promise<Record<string, string>> }
) {
  try {
    if (!context?.params) {
      throw new Error('Missing job ID')
    }
    const params = await context.params
    const { jobId } = params

    if (!jobId) {
      throw new Error('Job ID not found in request')
    }

    // Trigger the scheduled task
    const success = await distributedScheduler.triggerTask(jobId)

    if (!success) {
      throw new Error(`Failed to trigger job: ${jobId}`)
    }

    return apiSuccess({
      message: `Job ${jobId} triggered successfully`,
      jobId,
      triggeredAt: new Date().toISOString(),
    })
  } catch (error) {
    return handleApiError(error)
  }
}

export const POST = withAuth(triggerJobHandler, {
  requiredRoles: [UserRole.SYSTEM_ADMIN],
})
