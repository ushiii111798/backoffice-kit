import { NextRequest } from 'next/server'
import { withAuth } from '@/lib/api-logger-middleware'
import { UserRole } from '@prisma/client'
import { apiSuccess, handleApiError } from '@/lib/api-response'
import { jobQueue } from '@/lib/scheduler'
import { AuthUser } from '@/lib/auth'

async function cancelJobHandler(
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

    // Cancel the job in the queue
    const success = await jobQueue.cancelJob(jobId)

    if (!success) {
      throw new Error(`Failed to cancel job: ${jobId}`)
    }

    return apiSuccess({
      message: `Job ${jobId} cancelled successfully`,
      jobId,
      cancelledAt: new Date().toISOString(),
    })
  } catch (error) {
    return handleApiError(error)
  }
}

export const POST = withAuth(cancelJobHandler, {
  requiredRoles: [UserRole.SYSTEM_ADMIN],
})
