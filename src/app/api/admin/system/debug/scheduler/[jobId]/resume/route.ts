import { NextRequest } from 'next/server'
import { withAuth } from '@/lib/api-logger-middleware'
import { UserRole } from '@prisma/client'
import { apiSuccess, handleApiError } from '@/lib/api-response'
import { distributedScheduler } from '@/lib/scheduler'
import { AuthUser } from '@/lib/auth'

async function resumeJobHandler(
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

    // Resume the scheduled task
    const success = distributedScheduler.resumeTask(jobId)

    if (!success) {
      throw new Error(`Failed to resume job: ${jobId}`)
    }

    return apiSuccess({
      message: `Job ${jobId} resumed successfully`,
      jobId,
      resumedAt: new Date().toISOString(),
    })
  } catch (error) {
    return handleApiError(error)
  }
}

export const POST = withAuth(resumeJobHandler, {
  requiredRoles: [UserRole.SYSTEM_ADMIN],
})
